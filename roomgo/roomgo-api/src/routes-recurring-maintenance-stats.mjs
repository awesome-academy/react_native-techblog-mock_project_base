import { requireUser } from './auth-tokens.mjs';
import { createBooking, notify, record } from './booking-lifecycle.mjs';
import { BOOKING_STATUSES, bookingView, findConflict, validateBookingInput } from './booking-rules.mjs';
import { ALLOW_RESET, RULES } from './config.mjs';
import { db, nextId, resetDb, saveDb } from './data-store.mjs';
import { fail, ok, readJson } from './http-kit.mjs';
import {
  addDays, clockOffsetMinutes, DAY, isLocalDate, localDate, localTime, nowIso, nowMs, parseIso, setClock, toMinutes,
} from './office-clock.mjs';

const STATS_MAX_DAYS = 92;
const USED = ['checked_in', 'completed'];

function createSeries(user, body) {
  const input = validateBookingInput({ ...body, organizerId: user.id });
  const { min, max } = RULES.recurringWeeks;
  if (!Number.isInteger(body.weeks) || body.weeks < min || body.weeks > max)
    fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { weeks: `weeks là số tuần lặp, từ ${min} đến ${max}` });
  const seriesId = db.bookings.reduce((m, b) => Math.max(m, b.seriesId ?? 0), 0) + 1;
  const created = [];
  const skipped = [];
  for (let k = 0; k < body.weeks; k += 1) {
    const startMs = input.startMs + k * 7 * DAY;
    const endMs = input.endMs + k * 7 * DAY;
    const conflict = startMs > nowMs() + RULES.maxDaysAhead * DAY
      ? { code: 'TOO_FAR_AHEAD', message: `Quá ${RULES.maxDaysAhead} ngày tính từ hôm nay` }
      : findConflict(input.room.id, startMs, endMs);
    if (conflict) skipped.push({ startAt: new Date(startMs).toISOString(), endAt: new Date(endMs).toISOString(), ...conflict });
    else created.push(createBooking(user, { ...input, startMs, endMs }, seriesId));
  }
  if (!created.length) fail(409, 'BOOKING_CONFLICT', 'Không buổi nào trong chuỗi đặt được: phòng đã có lịch hoặc đang bảo trì');
  saveDb();
  return { seriesId, created: created.map((b) => bookingView(b, user)), skipped };
}

function validateMaintenance(body) {
  const fields = {};
  const room = db.rooms.find((r) => r.id === Number(body.roomId));
  if (!room) fields.roomId = 'Phòng không tồn tại';
  const startMs = parseIso(body.startAt);
  const endMs = parseIso(body.endAt);
  if (startMs === null) fields.startAt = 'startAt phải là thời gian ISO 8601';
  if (endMs === null) fields.endAt = 'endAt phải là thời gian ISO 8601';
  else if (startMs !== null && endMs <= startMs) fields.endAt = 'endAt phải sau startAt';
  else if (endMs <= nowMs()) fields.endAt = 'Lịch bảo trì phải kết thúc sau thời điểm hiện tại';
  const reason = String(body.reason ?? '').trim();
  if (reason.length < 3 || reason.length > 200) fields.reason = 'Lý do dài 3–200 ký tự';
  if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
  return { room, startMs, endMs, reason };
}

function createMaintenance(admin, input) {
  const block = {
    id: nextId(db.maintenance), roomId: input.room.id, startAt: new Date(input.startMs).toISOString(),
    endAt: new Date(input.endMs).toISOString(), reason: input.reason, createdBy: admin.id, createdAt: nowIso(),
  };
  db.maintenance.push(block);
  const hit = db.bookings.filter(
    (b) => b.roomId === block.roomId && ['pending', 'confirmed'].includes(b.status)
      && Date.parse(b.startAt) > nowMs() && Date.parse(b.startAt) < input.endMs && Date.parse(b.endAt) > input.startMs,
  );
  for (const b of hit) {
    const from = b.status;
    Object.assign(b, { status: 'cancelled', cancelReason: `Phòng bảo trì: ${input.reason}`, cancelledBy: admin.id });
    record(b, admin.id, 'cancelled', from, b.cancelReason);
    notify([b.organizerId, ...b.attendeeIds], b, 'cancelled',
      `"${b.title}" lúc ${localTime(Date.parse(b.startAt))} ngày ${localDate(Date.parse(b.startAt))} bị hủy vì ${input.room.name} bảo trì: ${input.reason}`, admin.id);
  }
  saveDb();
  return { ...block, cancelledBookingIds: hit.map((b) => b.id) };
}

function summarize(url) {
  const today = localDate(nowMs());
  const to = url.searchParams.get('to') ?? today;
  const from = url.searchParams.get('from') ?? addDays(to, -6);
  const fields = {};
  if (!isLocalDate(from)) fields.from = 'from có dạng YYYY-MM-DD';
  if (!isLocalDate(to)) fields.to = 'to có dạng YYYY-MM-DD';
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  if (!fields.from && !fields.to && (days < 1 || days > STATS_MAX_DAYS)) fields.to = `Khoảng thống kê từ 1 đến ${STATS_MAX_DAYS} ngày, from không sau to`;
  if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
  const inRange = db.bookings.filter((b) => {
    const day = localDate(Date.parse(b.startAt));
    return day >= from && day <= to;
  });
  const count = (statuses) => inRange.filter((b) => statuses.includes(b.status)).length;
  const attended = count(USED) + count(['no_show']);
  const hours = (b) => (Math.min(Date.parse(b.checkedOutAt ?? b.endAt), Math.max(nowMs(), Date.parse(b.startAt))) - Date.parse(b.startAt)) / 3600e3;
  const openHours = ((toMinutes(RULES.workingHours.end) - toMinutes(RULES.workingHours.start)) / 60) * days;
  const round2 = (n) => Math.round(n * 100) / 100;
  return {
    from, to, totalBookings: inRange.length,
    byStatus: Object.fromEntries(BOOKING_STATUSES.map((s) => [s, count([s])])),
    noShowRate: attended ? round2(count(['no_show']) / attended) : null,
    rooms: db.rooms.map((r) => {
      const used = inRange.filter((b) => b.roomId === r.id && USED.includes(b.status));
      const bookedHours = round2(used.reduce((sum, b) => sum + hours(b), 0));
      return {
        roomId: r.id, code: r.code, name: r.name, bookings: inRange.filter((b) => b.roomId === r.id).length,
        noShows: inRange.filter((b) => b.roomId === r.id && b.status === 'no_show').length,
        usedHours: bookedHours, utilization: round2(bookedHours / openHours),
      };
    }),
  };
}

export function registerExtraRoutes(router) {
  router.add('POST', '/api/v1/bookings/recurring', async ({ req }) => ok(createSeries(requireUser(req), await readJson(req)), 201));

  router.add('POST', '/api/v1/booking-series/:id/cancel', async ({ req, params }) => {
    const user = requireUser(req);
    const series = db.bookings.filter((b) => b.seriesId === Number(params.id) && b.organizerId === user.id);
    if (!series.length) fail(404, 'NOT_FOUND', 'Không tìm thấy chuỗi lịch của bạn');
    const reason = String((await readJson(req)).reason ?? '').trim() || null;
    const upcoming = series.filter((b) => ['pending', 'confirmed'].includes(b.status) && Date.parse(b.startAt) > nowMs());
    for (const b of upcoming) {
      const from = b.status;
      Object.assign(b, { status: 'cancelled', cancelReason: reason, cancelledBy: user.id });
      record(b, user.id, 'cancelled', from, reason);
      notify(b.attendeeIds, b, 'cancelled', `${user.name} đã hủy "${b.title}" ngày ${localDate(Date.parse(b.startAt))}`);
    }
    saveDb();
    return ok({ seriesId: Number(params.id), cancelledBookingIds: upcoming.map((b) => b.id) });
  });

  router.add('GET', '/api/v1/maintenance', ({ req, url }) => {
    requireUser(req);
    const roomId = url.searchParams.get('roomId') ? Number(url.searchParams.get('roomId')) : null;
    const current = url.searchParams.get('includePast') === 'true' ? db.maintenance : db.maintenance.filter((m) => Date.parse(m.endAt) > nowMs());
    const items = current.filter((m) => roomId === null || m.roomId === roomId).sort((a, b) => a.startAt.localeCompare(b.startAt));
    return ok({ items });
  });

  router.add('POST', '/api/v1/maintenance', async ({ req }) => {
    const admin = requireUser(req, 'room_admin');
    return ok(createMaintenance(admin, validateMaintenance(await readJson(req))), 201);
  });

  router.add('DELETE', '/api/v1/maintenance/:id', ({ req, params }) => {
    requireUser(req, 'room_admin');
    const index = db.maintenance.findIndex((m) => m.id === Number(params.id));
    if (index === -1) fail(404, 'NOT_FOUND', 'Không tìm thấy lịch bảo trì');
    db.maintenance.splice(index, 1);
    saveDb();
    return { status: 204 };
  });

  router.add('GET', '/api/v1/stats/summary', ({ req, url }) => {
    requireUser(req, 'room_admin');
    return ok(summarize(url));
  });

  router.add('POST', '/api/v1/__reset', () => {
    if (!ALLOW_RESET) fail(404, 'NOT_FOUND', 'Không có route này');
    setClock(null);
    resetDb();
    return { status: 204 };
  });

  router.add('POST', '/api/v1/__clock', async ({ req }) => {
    if (!ALLOW_RESET) fail(404, 'NOT_FOUND', 'Không có route này');
    const { now } = await readJson(req);
    if (now !== null && parseIso(now) === null) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { now: 'now là thời gian ISO 8601 hoặc null' });
    setClock(now);
    return ok({ now: nowIso(), offsetMinutes: clockOffsetMinutes() });
  });
}
