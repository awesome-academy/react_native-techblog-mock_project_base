import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { requireUser } from './auth-tokens.mjs';
import { ALLOW_RESET } from './config.mjs';
import { db, nowIso, resetDb, UPLOAD_DIR } from './data-store.mjs';
import { fail, ok, readBuffer } from './http-kit.mjs';
import { isOverdue, STATUSES } from './ticket-validation-and-view.mjs';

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

export function registerCatalogRoutes(router) {
  router.add('GET', '/api/v1/health', () => ok({ ok: true, time: nowIso() }));

  router.add('GET', '/api/v1/categories', ({ req }) => {
    requireUser(req);
    return ok({ items: db.categories });
  });

  router.add('GET', '/api/v1/locations', ({ req }) => {
    requireUser(req);
    return ok({ items: db.locations });
  });

  router.add('GET', '/api/v1/locations/by-code/:code', ({ req, params }) => {
    requireUser(req);
    const location = db.locations.find((l) => l.code === decodeURIComponent(params.code));
    if (!location) fail(404, 'NOT_FOUND', 'Mã QR không thuộc vị trí nào');
    return ok(location);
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

  router.add('GET', '/api/v1/stats/summary', ({ req }) => {
    requireUser(req, 'admin');
    const byStatus = Object.fromEntries(STATUSES.map((s) => [s, db.tickets.filter((t) => t.status === s).length]));
    const byCategory = db.categories.map((c) => ({ categoryId: c.id, name: c.name, count: db.tickets.filter((t) => t.categoryId === c.id).length }));
    const done = db.tickets.filter((t) => t.resolvedAt);
    const hours = done.map((t) => (Date.parse(t.resolvedAt) - Date.parse(t.createdAt)) / 3600e3);
    const avg = hours.length ? Math.round((hours.reduce((a, b) => a + b, 0) / hours.length) * 10) / 10 : null;
    const rated = db.tickets.filter((t) => t.rating);
    return ok({
      total: db.tickets.length,
      byStatus,
      byCategory,
      overdue: db.tickets.filter(isOverdue).length,
      avgResolutionHours: avg,
      avgRating: rated.length ? Math.round((rated.reduce((a, t) => a + t.rating, 0) / rated.length) * 10) / 10 : null,
    });
  });

  router.add('POST', '/api/v1/__reset', () => {
    if (!ALLOW_RESET) fail(404, 'NOT_FOUND', 'Không có route này');
    resetDb();
    return { status: 204 };
  });
}
