import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { requireUser } from './auth-tokens.mjs';
import { ALLOW_RESET } from './config.mjs';
import { db, nowIso, resetDb, UPLOAD_DIR } from './data-store.mjs';
import { addDays, todayStr } from './date-utils.mjs';
import { fail, ok, readBuffer } from './http-kit.mjs';
import { availabilityOf, durationDays, isOverdue, LOAN_STATUSES } from './loan-status.mjs';
import { sweepReminders } from './notifications-and-reminders.mjs';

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

function statsSummary() {
  const today = todayStr();
  const devices = db.devices.filter((d) => d.status !== 'retired');
  const countBy = (list, key, values) => Object.fromEntries(values.map((v) => [v, list.filter((x) => key(x) === v).length]));
  const done = db.loans.filter((l) => ['borrowed', 'returned'].includes(l.status));
  const mostBorrowed = db.devices
    .map((d) => ({ deviceId: d.id, assetCode: d.assetCode, name: d.name, count: done.filter((l) => l.deviceId === d.id).length }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count || a.assetCode.localeCompare(b.assetCode))
    .slice(0, 5);
  const returned = db.loans.filter((l) => l.status === 'returned');
  return {
    devices: {
      total: devices.length,
      byAvailability: countBy(db.devices, availabilityOf, ['available', 'on_loan', 'maintenance', 'retired']),
      byCategory: db.categories.map((c) => {
        const inCat = devices.filter((d) => d.categoryId === c.id);
        return { categoryId: c.id, name: c.name, total: inCat.length, onLoan: inCat.filter((d) => availabilityOf(d) === 'on_loan').length };
      }),
    },
    loans: { total: db.loans.length, byStatus: countBy(db.loans, (l) => l.status, LOAN_STATUSES) },
    overdue: db.loans.filter((l) => isOverdue(l, today)).length,
    dueToday: db.loans.filter((l) => l.status === 'borrowed' && l.endDate === today).length,
    pickupToday: db.loans.filter((l) => l.status === 'approved' && l.startDate <= today).length,
    upcomingWeek: db.loans.filter((l) => l.status === 'approved' && l.startDate > today && l.startDate <= addDays(today, 7)).length,
    mostBorrowed,
    avgLoanDays: done.length ? Math.round((done.reduce((s, l) => s + durationDays(l), 0) / done.length) * 10) / 10 : null,
    returnedLate: returned.filter((l) => l.returnedAt.slice(0, 10) > l.endDate).length,
  };
}

export function registerSystemRoutes(router) {
  router.add('GET', '/api/v1/health', () => ok({ ok: true, time: nowIso(), today: todayStr() }));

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
    requireUser(req, 'it_staff');
    return ok(statsSummary());
  });

  router.add('POST', '/api/v1/__reset', () => {
    if (!ALLOW_RESET) fail(404, 'NOT_FOUND', 'Không có route này');
    resetDb();
    sweepReminders();
    return { status: 204 };
  });
}
