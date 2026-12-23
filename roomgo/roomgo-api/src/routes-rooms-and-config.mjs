import { requireUser } from './auth-tokens.mjs';
import { BLOCKING_STATUSES, effectiveEnd, findConflict, findRoom, validateTimeRange } from './booking-rules.mjs';
import { EQUIPMENT, RULES } from './config.mjs';
import { db } from './data-store.mjs';
import { fail, foldText, ok } from './http-kit.mjs';
import { addDays, isLocalDate, localDate, localToMs, nowIso, nowMs } from './office-clock.mjs';

const SHOWN_IN_SCHEDULE = [...BLOCKING_STATUSES, 'completed'];
const userName = (id) => db.users.find((u) => u.id === id)?.name ?? null;

const blockSummary = (b) => ({
  type: 'booking', id: b.id, code: b.code, title: b.title, startAt: b.startAt, endAt: effectiveEnd(b),
  status: b.status, organizer: { id: b.organizerId, name: userName(b.organizerId) },
});
const maintenanceSummary = (m) => ({ type: 'maintenance', id: m.id, title: m.reason, startAt: m.startAt, endAt: m.endAt });

function currentStatus(room, now) {
  const inRange = (s, e) => Date.parse(s) <= now && now < Date.parse(e);
  if (db.maintenance.some((m) => m.roomId === room.id && inRange(m.startAt, m.endAt))) return 'maintenance';
  const busy = db.bookings.some((b) => b.roomId === room.id && ['confirmed', 'checked_in'].includes(b.status) && inRange(b.startAt, effectiveEnd(b)));
  return busy ? 'in_use' : 'free';
}

export const roomView = (room) => ({ ...room, currentStatus: currentStatus(room, nowMs()) });

function filterRooms(url) {
  const q = url.searchParams;
  const fields = {};
  const floor = q.get('floor') ? Number(q.get('floor')) : null;
  const capacity = q.get('capacity') ? Number(q.get('capacity')) : null;
  const equipment = q.get('equipment')?.split(',').filter(Boolean) ?? [];
  if (capacity !== null && !(Number.isInteger(capacity) && capacity > 0)) fields.capacity = 'capacity là số nguyên dương';
  if (equipment.some((e) => !EQUIPMENT.some((x) => x.code === e)))
    fields.equipment = `equipment chỉ nhận: ${EQUIPMENT.map((x) => x.code).join(', ')}`;
  if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
  const text = foldText(q.get('q') ?? '').trim();
  return db.rooms.filter(
    (r) => (floor === null || r.floor === floor)
      && (capacity === null || r.capacity >= capacity)
      && equipment.every((e) => r.equipment.includes(e))
      && (!text || [r.name, r.code].some((s) => foldText(s).includes(text))),
  );
}

export function registerRoomRoutes(router) {
  router.add('GET', '/api/v1/health', () => ok({ ok: true, time: nowIso() }));

  router.add('GET', '/api/v1/config', ({ req }) => {
    requireUser(req);
    return ok({ ...RULES, equipment: EQUIPMENT, floors: [...new Set(db.rooms.map((r) => r.floor))].sort(), serverTime: nowIso() });
  });

  router.add('GET', '/api/v1/rooms', ({ req, url }) => {
    requireUser(req);
    return ok({ items: filterRooms(url).map(roomView) });
  });

  router.add('GET', '/api/v1/rooms/available', ({ req, url }) => {
    requireUser(req);
    const fields = {};
    const range = validateTimeRange({ startAt: url.searchParams.get('startAt'), endAt: url.searchParams.get('endAt') }, fields);
    if (!range) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
    const items = filterRooms(url).filter((r) => !findConflict(r.id, range.startMs, range.endMs));
    return ok({ items: items.map(roomView) });
  });

  router.add('GET', '/api/v1/rooms/by-code/:code', ({ req, params }) => {
    requireUser(req);
    const code = decodeURIComponent(params.code).trim().toUpperCase();
    const room = db.rooms.find((r) => r.code === code);
    if (!room) fail(404, 'NOT_FOUND', 'Mã QR không thuộc phòng nào');
    const now = nowMs();
    const upcoming = db.bookings
      .filter((b) => b.roomId === room.id && BLOCKING_STATUSES.includes(b.status) && Date.parse(effectiveEnd(b)) > now)
      .sort((a, b) => a.startAt.localeCompare(b.startAt));
    const current = upcoming.find((b) => Date.parse(b.startAt) <= now) ?? null;
    const next = upcoming.find((b) => Date.parse(b.startAt) > now) ?? null;
    return ok({ ...roomView(room), current: current && blockSummary(current), next: next && blockSummary(next) });
  });

  router.add('GET', '/api/v1/rooms/:id', ({ req, params }) => {
    requireUser(req);
    return ok(roomView(findRoom(params.id)));
  });

  router.add('GET', '/api/v1/rooms/:id/schedule', ({ req, params, url }) => {
    requireUser(req);
    const room = findRoom(params.id);
    const date = url.searchParams.get('date') ?? localDate(nowMs());
    if (!isLocalDate(date)) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { date: 'date có dạng YYYY-MM-DD' });
    const dayStart = localToMs(date, '00:00');
    const dayEnd = localToMs(addDays(date, 1), '00:00');
    const inDay = (s, e) => Date.parse(s) < dayEnd && Date.parse(e) > dayStart;
    const items = [
      ...db.bookings.filter((b) => b.roomId === room.id && SHOWN_IN_SCHEDULE.includes(b.status) && inDay(b.startAt, effectiveEnd(b))).map(blockSummary),
      ...db.maintenance.filter((m) => m.roomId === room.id && inDay(m.startAt, m.endAt)).map(maintenanceSummary),
    ].sort((a, b) => a.startAt.localeCompare(b.startAt));
    return ok({ date, room: roomView(room), workingHours: RULES.workingHours, items });
  });
}
