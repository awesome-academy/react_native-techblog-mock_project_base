import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { requireUser } from './auth-tokens.mjs';
import { ALLOW_RESET, MONTHLY_QUOTA, ORDER_CUTOFF, REMINDER_MINUTES, UTC_OFFSET } from './config.mjs';
import { db, nowIso, resetDb, UPLOAD_DIR } from './data-store.mjs';
import { ALLERGENS, dishRating, TAGS } from './dish-and-menu-rules.mjs';
import { fail, ok, readBuffer } from './http-kit.mjs';
import { currentMonth, MONTH_RE, today } from './lunch-clock-and-cutoff.mjs';
import { isMissed, ORDER_STATUSES, quotaLimit, quotaUsed } from './order-rules-and-view.mjs';
const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic' };
const EXT_TYPES = Object.fromEntries(Object.entries(IMAGE_TYPES).map(([type, ext]) => [ext, type]));

export function extractFirstFile(buffer, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  if (!m) fail(400, 'BAD_UPLOAD', 'Thiếu boundary của multipart/form-data');
  const boundary = Buffer.from(`--${m[1] ?? m[2]}`);
  let start = buffer.indexOf(boundary);
  while (start !== -1) {
    const next = buffer.indexOf(boundary, start + boundary.length);
    if (next === -1) break;
    const part = buffer.subarray(start + boundary.length + 2, next - 2);
    const split = part.indexOf('\r\n\r\n');
    const head = split === -1 ? '' : part.subarray(0, split).toString('utf8');
    if (/filename=/i.test(head)) {
      const type = /content-type:\s*([^\r\n;]+)/i.exec(head)?.[1]?.trim().toLowerCase() ?? '';
      return { type, data: part.subarray(split + 4) };
    }
    start = next;
  }
  fail(400, 'BAD_UPLOAD', 'Không tìm thấy file trong form (field "file")');
}

const labelled = (map) => Object.entries(map).map(([id, label]) => ({ id, label }));
const round1 = (x) => Math.round(x * 10) / 10;

function monthlyStats(month) {
  const orders = db.orders.filter((o) => o.date.startsWith(month));
  const active = orders.filter((o) => o.status !== 'cancelled');
  const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, orders.filter((o) => o.status === s).length]));
  const byDish = db.dishes
    .map((d) => ({ dishId: d.id, name: d.name, count: active.filter((o) => o.dishId === d.id).length, ...dishRating(d.id) }))
    .filter((d) => d.count > 0)
    .sort((a, b) => b.count - a.count);
  const dates = [...new Set(active.map((o) => o.date))].sort();
  const byDate = dates.map((date) => ({ date, count: active.filter((o) => o.date === date).length }));
  const rated = orders.filter((o) => o.rating);
  const employees = db.users.filter((u) => u.role === 'employee');
  const used = employees.reduce((sum, u) => sum + quotaUsed(u.id, month), 0);
  return {
    month,
    totalOrders: active.length,
    byStatus,
    missed: orders.filter(isMissed).length,
    byDish,
    byDate,
    avgRating: rated.length ? round1(rated.reduce((a, o) => a + o.rating, 0) / rated.length) : null,
    ratingCount: rated.length,
    quota: {
      employees: employees.length,
      totalLimit: employees.reduce((sum, u) => sum + quotaLimit(u), 0),
      used,
      avgUsedPerEmployee: employees.length ? round1(used / employees.length) : 0,
    },
  };
}

export function registerSettingsUploadsStatsRoutes(router) {
  router.add('GET', '/api/v1/health', () => ok({ ok: true, time: nowIso() }));

  router.add('GET', '/api/v1/settings', ({ req }) => {
    requireUser(req);
    return ok({
      today: today(), orderCutoff: ORDER_CUTOFF, utcOffset: UTC_OFFSET, reminderMinutesBefore: REMINDER_MINUTES,
      defaultMonthlyQuota: MONTHLY_QUOTA, tags: labelled(TAGS), allergens: labelled(ALLERGENS), orderStatuses: ORDER_STATUSES,
    });
  });

  router.add('POST', '/api/v1/uploads', async ({ req, base }) => {
    requireUser(req);
    const contentType = String(req.headers['content-type'] ?? '').toLowerCase();
    const raw = await readBuffer(req);
    const file = contentType.startsWith('multipart/form-data') ? extractFirstFile(raw, contentType) : { type: contentType.split(';')[0].trim(), data: raw };
    const ext = IMAGE_TYPES[file.type];
    if (!ext) fail(415, 'UNSUPPORTED_MEDIA_TYPE', 'Chỉ nhận ảnh JPEG, PNG, WebP hoặc HEIC');
    if (!file.data.length) fail(400, 'BAD_UPLOAD', 'File rỗng');
    const name = `${randomUUID()}.${ext}`;
    writeFileSync(join(UPLOAD_DIR, name), file.data);
    const path = `/uploads/${name}`;
    return ok({ path, url: base + path, size: file.data.length, contentType: file.type }, 201);
  });

  router.add('GET', '/uploads/:name', ({ params }) => {
    const ext = params.name.split('.').pop();
    if (!/^[\w-]+\.\w+$/.test(params.name) || !EXT_TYPES[ext]) fail(404, 'NOT_FOUND', 'Không tìm thấy ảnh');
    let data;
    try {
      data = readFileSync(join(UPLOAD_DIR, params.name));
    } catch {
      fail(404, 'NOT_FOUND', 'Không tìm thấy ảnh');
    }
    return { status: 200, raw: data, headers: { 'Content-Type': EXT_TYPES[ext], 'Cache-Control': 'public, max-age=86400' } };
  });

  router.add('GET', '/api/v1/stats/summary', ({ req, url }) => {
    requireUser(req, 'admin');
    const month = url.searchParams.get('month') ?? currentMonth();
    if (!MONTH_RE.test(month)) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { month: 'month có dạng YYYY-MM' });
    return ok(monthlyStats(month));
  });

  router.add('POST', '/api/v1/__reset', () => {
    if (!ALLOW_RESET) fail(404, 'NOT_FOUND', 'Không có route này');
    resetDb();
    return { status: 204 };
  });
}
