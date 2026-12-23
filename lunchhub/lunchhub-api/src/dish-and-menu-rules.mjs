import { db } from './data-store.mjs';
import { fail } from './http-kit.mjs';
import { cutoffIso, isBeforeCutoff } from './lunch-clock-and-cutoff.mjs';

export const TAGS = { chay: 'Món chay', cay: 'Cay', 'mon-nuoc': 'Món nước', 'it-dau-mo': 'Ít dầu mỡ' };
export const ALLERGENS = { 'dau-phong': 'Đậu phộng', 'hai-san': 'Hải sản', sua: 'Sữa', gluten: 'Gluten', trung: 'Trứng', 'dau-nanh': 'Đậu nành' };
const LIMIT = { nameMin: 3, nameMax: 80, descMax: 500, caloriesMax: 2000, itemsMax: 10, stockMax: 500 };

export const ACTIVE_ORDER = (o) => o.status !== 'cancelled';
export const toUploadPath = (p) => (typeof p === 'string' ? p.replace(/^https?:\/\/[^/]+/i, '') : p);
export const isUploadPath = (p) => typeof p === 'string' && /^\/uploads\/[\w.-]+$/.test(p);

export function dishRating(dishId) {
  const rated = db.orders.filter((o) => o.dishId === dishId && o.rating);
  const avg = rated.length ? Math.round((rated.reduce((a, o) => a + o.rating, 0) / rated.length) * 10) / 10 : null;
  return { avgRating: avg, ratingCount: rated.length };
}

export function dishView(dish, base) {
  const { color, photoPath, ...rest } = dish;
  return { ...rest, photoUrl: photoPath ? base + photoPath : null, ...dishRating(dish.id) };
}

export function validateDishInput(body, { partial = false } = {}) {
  const fields = {};
  const out = {};
  const wants = (key) => !partial || body[key] !== undefined;
  if (wants('name')) {
    const v = String(body.name ?? '').trim();
    if (v.length < LIMIT.nameMin || v.length > LIMIT.nameMax) fields.name = `Tên món dài ${LIMIT.nameMin}–${LIMIT.nameMax} ký tự`;
    else out.name = v;
  }
  if (wants('description')) {
    const v = String(body.description ?? '').trim();
    if (v.length > LIMIT.descMax) fields.description = `Mô tả tối đa ${LIMIT.descMax} ký tự`;
    else out.description = v;
  }
  const list = (key, allowed, label) => {
    if (!wants(key)) return;
    const v = body[key] ?? [];
    if (!Array.isArray(v) || !v.every((x) => Object.hasOwn(allowed, x))) fields[key] = `${label} chỉ nhận: ${Object.keys(allowed).join(', ')}`;
    else out[key] = [...new Set(v)];
  };
  list('tags', TAGS, 'tags');
  list('allergens', ALLERGENS, 'allergens');
  if (wants('calories')) {
    const v = body.calories ?? null;
    if (v !== null && !(Number.isInteger(v) && v >= 0 && v <= LIMIT.caloriesMax)) fields.calories = `calories là số nguyên 0–${LIMIT.caloriesMax}`;
    else out.calories = v;
  }
  if (body.photoUrl !== undefined) {
    const p = body.photoUrl === null ? null : toUploadPath(body.photoUrl);
    if (p !== null && !isUploadPath(p)) fields.photoUrl = 'photoUrl phải là ảnh lấy từ POST /uploads';
    else out.photoPath = p;
  }
  if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
  return out;
}

export const orderedCount = (date, dishId) => db.orders.filter((o) => o.date === date && o.dishId === dishId && ACTIVE_ORDER(o)).length;
export const findMenu = (date) => db.menus.find((m) => m.date === date);
export const isMenuOpen = (menu) => menu?.status === 'published' && isBeforeCutoff(menu.date);

export function menuView(menu, base, user) {
  const items = menu.items.map(({ dishId, stock }) => {
    const ordered = orderedCount(menu.date, dishId);
    const dish = db.dishes.find((d) => d.id === dishId);
    return { dishId, stock, ordered, remaining: Math.max(0, stock - ordered), soldOut: ordered >= stock, dish: dishView(dish, base) };
  });
  const view = { id: menu.id, date: menu.date, status: menu.status, publishedAt: menu.publishedAt, cutoffAt: cutoffIso(menu.date), isOrderOpen: isMenuOpen(menu), items };
  if (user.role === 'employee') {
    const mine = db.orders.find((o) => o.userId === user.id && o.date === menu.date && ACTIVE_ORDER(o));
    view.myOrder = mine ? { id: mine.id, code: mine.code, dishId: mine.dishId, status: mine.status } : null;
  }
  return view;
}

export function validateMenuItems(body, menu) {
  const items = body.items;
  const fail400 = (msg) => fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { items: msg });
  if (!Array.isArray(items) || items.length < 1 || items.length > LIMIT.itemsMax) fail400(`items là mảng 1–${LIMIT.itemsMax} món`);
  const seen = new Set();
  for (const item of items) {
    const dishId = Number(item?.dishId);
    if (!db.dishes.some((d) => d.id === dishId)) fail400(`Món ${item?.dishId} không tồn tại`);
    if (seen.has(dishId)) fail400(`Món ${dishId} bị lặp`);
    seen.add(dishId);
    if (!(Number.isInteger(item.stock) && item.stock >= 1 && item.stock <= LIMIT.stockMax)) fail400(`stock là số nguyên 1–${LIMIT.stockMax}`);
    if (menu && item.stock < orderedCount(menu.date, dishId)) fail400(`Món ${dishId} đã có ${orderedCount(menu.date, dishId)} suất đặt, stock không được nhỏ hơn`);
  }
  if (menu) {
    const dropped = menu.items.find((i) => !seen.has(i.dishId) && orderedCount(menu.date, i.dishId) > 0);
    if (dropped) fail400(`Món ${dropped.dishId} đã có người đặt, không bỏ khỏi thực đơn được`);
  }
  return items.map((i) => ({ dishId: Number(i.dishId), stock: i.stock }));
}
