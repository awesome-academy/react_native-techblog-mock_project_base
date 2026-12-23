import { publicUser } from './auth-tokens.mjs';
import { db } from './data-store.mjs';
import { fail, foldText } from './http-kit.mjs';

export const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
export const STATUSES = ['new', 'assigned', 'in_progress', 'resolved', 'closed', 'rejected', 'cancelled'];
export const OPEN_STATUSES = ['new', 'assigned', 'in_progress', 'resolved'];
const SLA_STATUSES = ['new', 'assigned', 'in_progress'];
const PRIORITY_RANK = { urgent: 0, high: 1, medium: 2, low: 3 };
const LIMIT = { titleMin: 5, titleMax: 120, descMin: 10, descMax: 2000, photosMax: 3 };

export const ticketCode = (id) => `SC-${String(id).padStart(4, '0')}`;
export const canView = (user, t) => user.role === 'admin' || t.reporterId === user.id || t.assigneeId === user.id;
export const isOverdue = (t) => SLA_STATUSES.includes(t.status) && Date.parse(t.dueAt) < Date.now();

export function findTicketFor(user, id) {
  const ticket = db.tickets.find((t) => t.id === Number(id));
  if (!ticket || !canView(user, ticket)) fail(404, 'NOT_FOUND', 'Không tìm thấy phiếu sự cố');
  return ticket;
}

const toUploadPath = (p) => (typeof p === 'string' ? p.replace(/^https?:\/\/[^/]+/i, '') : p);

export function validateTicketInput(body, { partial = false } = {}) {
  const fields = {};
  const out = {};
  const wants = (key) => !partial || body[key] !== undefined;
  const text = (key, min, max, label) => {
    if (!wants(key)) return;
    const v = String(body[key] ?? '').trim();
    if (v.length < min || v.length > max) fields[key] = `${label} phải dài ${min}–${max} ký tự`;
    else out[key] = v;
  };
  const ref = (key, list, label) => {
    if (!wants(key)) return;
    const id = Number(body[key]);
    if (!list.some((x) => x.id === id)) fields[key] = `${label} không tồn tại`;
    else out[key] = id;
  };
  text('title', LIMIT.titleMin, LIMIT.titleMax, 'Tiêu đề');
  text('description', LIMIT.descMin, LIMIT.descMax, 'Mô tả');
  ref('categoryId', db.categories, 'Danh mục');
  ref('locationId', db.locations, 'Vị trí');
  if (wants('priority')) {
    const v = body.priority ?? 'medium';
    if (!PRIORITIES.includes(v)) fields.priority = `priority chỉ nhận: ${PRIORITIES.join(', ')}`;
    else out.priority = v;
  }
  if (wants('photos')) {
    const v = (body.photos ?? []).map?.(toUploadPath);
    const valid = Array.isArray(v) && v.length <= LIMIT.photosMax && v.every((p) => typeof p === 'string' && /^\/uploads\/[\w.-]+$/.test(p));
    if (!valid) fields.photos = `photos là mảng tối đa ${LIMIT.photosMax} đường dẫn ảnh lấy từ POST /uploads`;
    else out.photos = v;
  }
  if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
  return out;
}

export function ticketView(t, base, { withHistory = false } = {}) {
  const category = db.categories.find((c) => c.id === t.categoryId);
  const location = db.locations.find((l) => l.id === t.locationId);
  const userById = (id) => publicUser(db.users.find((u) => u.id === id), base);
  const view = {
    ...t,
    photos: t.photos.map((p) => base + p),
    category: category && { id: category.id, name: category.name },
    location,
    reporter: userById(t.reporterId),
    assignee: t.assigneeId ? userById(t.assigneeId) : null,
    isOverdue: isOverdue(t),
    commentCount: db.comments.filter((c) => c.ticketId === t.id).length,
  };
  delete view.history;
  if (withHistory) view.history = t.history.map((h) => ({ ...h, actor: userById(h.actorId) }));
  return view;
}

export function filterAndSortTickets(list, url) {
  const q = url.searchParams;
  const statuses = q.get('status')?.split(',').filter(Boolean);
  const numberParam = (name) => (q.get(name) ? Number(q.get(name)) : null);
  const categoryId = numberParam('categoryId');
  const locationId = numberParam('locationId');
  const assigneeId = numberParam('assigneeId');
  const priority = q.get('priority');
  const text = q.get('q') ? q.get('q').trim() : '';
  let out = list.filter(
    (t) =>
      (!statuses?.length || statuses.includes(t.status)) &&
      (categoryId === null || t.categoryId === categoryId) &&
      (locationId === null || t.locationId === locationId) &&
      (assigneeId === null || t.assigneeId === assigneeId) &&
      (!priority || t.priority === priority) &&
      (q.get('overdue') !== 'true' || isOverdue(t)),
  );
  if (text) {
    const needle = foldText(text);
    out = out.filter((t) => [t.code, t.title, t.description].some((s) => foldText(s).includes(needle)));
  }
  const sorters = {
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
    priority: (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || b.createdAt.localeCompare(a.createdAt),
    due: (a, b) => a.dueAt.localeCompare(b.dueAt),
  };
  return out.sort(sorters[q.get('sort')] ?? sorters.newest);
}
