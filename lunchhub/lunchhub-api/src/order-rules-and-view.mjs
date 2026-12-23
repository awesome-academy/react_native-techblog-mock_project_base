import { publicUser } from './auth-tokens.mjs';
import { MONTHLY_QUOTA, ORDER_CUTOFF } from './config.mjs';
import { db } from './data-store.mjs';
import { ACTIVE_ORDER, dishView, findMenu, orderedCount } from './dish-and-menu-rules.mjs';
import { fail, foldText } from './http-kit.mjs';
import { cutoffIso, isBeforeCutoff, isValidDate, today } from './lunch-clock-and-cutoff.mjs';

export const ORDER_STATUSES = ['placed', 'ready', 'picked_up', 'cancelled'];
const NOTE_MAX = 200;
const COMMENT_MAX = 300;

export const canViewOrder = (user, o) => user.role !== 'employee' || o.userId === user.id;
export const quotaLimit = (user) => user.monthlyQuota ?? MONTHLY_QUOTA;
export const quotaUsed = (userId, month) => db.orders.filter((o) => o.userId === userId && o.date.startsWith(month) && ACTIVE_ORDER(o)).length;
export const isMissed = (o) => ['placed', 'ready'].includes(o.status) && o.date < today();

export function quotaView(user, month) {
  const limit = quotaLimit(user);
  const used = quotaUsed(user.id, month);
  return { month, limit, used, remaining: Math.max(0, limit - used) };
}

export function findOrderFor(user, id) {
  const order = db.orders.find((o) => o.id === Number(id));
  if (!order || !canViewOrder(user, order)) fail(404, 'NOT_FOUND', 'Không tìm thấy suất đặt');
  return order;
}

export function orderView(o, base, viewer) {
  const { pickupCode, ...rest } = o;
  const dish = db.dishes.find((d) => d.id === o.dishId);
  return {
    ...rest,
    ...(viewer.id === o.userId ? { pickupCode } : {}),
    user: publicUser(db.users.find((u) => u.id === o.userId), base),
    dish: dish && { id: dish.id, name: dish.name, photoUrl: dishView(dish, base).photoUrl, tags: dish.tags, allergens: dish.allergens },
    cutoffAt: cutoffIso(o.date),
    canModify: o.status === 'placed' && isBeforeCutoff(o.date),
    isMissed: isMissed(o),
  };
}

export function readNote(body, fields) {
  if (body.note === undefined || body.note === null) return null;
  const note = String(body.note).trim();
  if (note.length > NOTE_MAX) fields.note = `Ghi chú tối đa ${NOTE_MAX} ký tự`;
  return note || null;
}

export function validateOrderInput(body) {
  const fields = {};
  if (!isValidDate(body.date)) fields.date = 'date có dạng YYYY-MM-DD';
  if (!Number.isInteger(body.dishId)) fields.dishId = 'Chọn một món';
  const note = readNote(body, fields);
  if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
  return { date: body.date, dishId: body.dishId, note };
}

export function assertOrderWindowOpen(date) {
  const menu = findMenu(date);
  if (menu?.status !== 'published') fail(409, 'MENU_NOT_PUBLISHED', 'Thực đơn ngày này chưa được công bố');
  if (!isBeforeCutoff(date)) fail(409, 'ORDER_CLOSED', `Đã quá giờ chốt đặt món (${ORDER_CUTOFF} ngày ${date})`);
  return menu;
}

export function assertDishAvailable(menu, dishId) {
  const item = menu.items.find((i) => i.dishId === dishId);
  if (!item) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { dishId: 'Món này không có trong thực đơn ngày đã chọn' });
  if (orderedCount(menu.date, dishId) >= item.stock) fail(409, 'SOLD_OUT', 'Món này đã hết suất, chọn món khác');
}

export function assertQuotaLeft(user, date) {
  const q = quotaView(user, date.slice(0, 7));
  if (q.remaining <= 0) fail(409, 'QUOTA_EXCEEDED', `Bạn đã dùng hết ${q.limit} suất công ty trả trong tháng ${q.month}`);
}

export function assertOwnerCanModify(user, order) {
  if (order.userId !== user.id) fail(403, 'FORBIDDEN', 'Chỉ người đặt mới được sửa hoặc hủy suất này');
  if (order.status !== 'placed') fail(409, 'INVALID_TRANSITION', `Không thể sửa suất đang ở trạng thái ${order.status}`);
  if (!isBeforeCutoff(order.date)) fail(409, 'ORDER_CLOSED', `Đã quá giờ chốt (${ORDER_CUTOFF}), không sửa hoặc hủy được nữa`);
}

export function validateRating(body) {
  const fields = {};
  if (!(Number.isInteger(body.stars) && body.stars >= 1 && body.stars <= 5)) fields.stars = 'stars là số nguyên từ 1 đến 5';
  const comment = body.comment === undefined || body.comment === null ? null : String(body.comment).trim() || null;
  if (comment && comment.length > COMMENT_MAX) fields.comment = `Nhận xét tối đa ${COMMENT_MAX} ký tự`;
  if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
  return { stars: body.stars, comment };
}

export function filterAndSortOrders(list, url) {
  const q = url.searchParams;
  const statuses = q.get('status')?.split(',').filter(Boolean);
  const num = (name) => (q.get(name) ? Number(q.get(name)) : null);
  const dishId = num('dishId');
  const userId = num('userId');
  const [date, from, to] = ['date', 'from', 'to'].map((k) => q.get(k));
  const text = foldText(q.get('q')?.trim() ?? '');
  const out = list.filter((o) => {
    if (statuses?.length && !statuses.includes(o.status)) return false;
    if ((dishId !== null && o.dishId !== dishId) || (userId !== null && o.userId !== userId)) return false;
    if ((date && o.date !== date) || (from && o.date < from) || (to && o.date > to)) return false;
    if (q.get('missed') === 'true' && !isMissed(o)) return false;
    if (!text) return true;
    const user = db.users.find((u) => u.id === o.userId);
    const dish = db.dishes.find((d) => d.id === o.dishId);
    return [o.code, user?.name, dish?.name].some((s) => foldText(s).includes(text));
  });
  const newest = (a, b) => b.date.localeCompare(a.date) || b.id - a.id;
  return out.sort(q.get('sort') === 'oldest' ? (a, b) => -newest(a, b) : newest);
}
