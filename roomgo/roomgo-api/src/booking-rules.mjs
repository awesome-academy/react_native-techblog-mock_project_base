import { RULES } from './config.mjs';
import { db } from './data-store.mjs';
import { fail } from './http-kit.mjs';
import { DAY, localDate, localMinutes, localTime, MINUTE, nowMs, parseIso, toMinutes } from './office-clock.mjs';

export const BOOKING_STATUSES = ['pending', 'confirmed', 'checked_in', 'completed', 'cancelled', 'rejected', 'no_show', 'expired'];
export const BLOCKING_STATUSES = ['pending', 'confirmed', 'checked_in'];
const LIMIT = { titleMin: 3, titleMax: 100, noteMax: 500 };

export const bookingCode = (id) => `BK-${String(id).padStart(4, '0')}`;
export const isParticipant = (user, b) => b.organizerId === user.id || b.attendeeIds.includes(user.id);
export const canView = (user, b) => user.role === 'room_admin' || isParticipant(user, b);
export const effectiveEnd = (b) => b.checkedOutAt ?? b.endAt;
export const checkInWindow = (b) => {
  const start = Date.parse(b.startAt);
  return {
    opensMs: start - RULES.checkInOpensBeforeMinutes * MINUTE,
    closesMs: start + RULES.checkInClosesAfterMinutes * MINUTE,
  };
};

export function findBookingFor(user, id) {
  const booking = db.bookings.find((b) => b.id === Number(id));
  if (!booking || !canView(user, booking)) fail(404, 'NOT_FOUND', 'Không tìm thấy lịch đặt phòng');
  return booking;
}

export function findRoom(id) {
  const room = db.rooms.find((r) => r.id === Number(id));
  if (!room) fail(404, 'NOT_FOUND', 'Không tìm thấy phòng');
  return room;
}

const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;

export function findConflict(roomId, startMs, endMs, ignoreBookingId) {
  const block = db.maintenance.find(
    (m) => m.roomId === roomId && overlaps(startMs, endMs, Date.parse(m.startAt), Date.parse(m.endAt)),
  );
  if (block)
    return { code: 'ROOM_MAINTENANCE', message: `Phòng bảo trì ${localTime(Date.parse(block.startAt))}–${localTime(Date.parse(block.endAt))}: ${block.reason}` };
  const taken = db.bookings.find(
    (b) => b.id !== ignoreBookingId && b.roomId === roomId && BLOCKING_STATUSES.includes(b.status)
      && overlaps(startMs, endMs, Date.parse(b.startAt), Date.parse(effectiveEnd(b))),
  );
  if (taken)
    return { code: 'BOOKING_CONFLICT', message: `Phòng đã có lịch ${localTime(Date.parse(taken.startAt))}–${localTime(Date.parse(taken.endAt))} ngày ${localDate(Date.parse(taken.startAt))}` };
  return null;
}

export function assertNoConflict(roomId, startMs, endMs, ignoreBookingId) {
  const conflict = findConflict(roomId, startMs, endMs, ignoreBookingId);
  if (conflict) fail(409, conflict.code, conflict.message);
}

export function validateTimeRange(body, fields) {
  const startMs = parseIso(body.startAt);
  const endMs = parseIso(body.endAt);
  if (startMs === null) fields.startAt = 'startAt phải là thời gian ISO 8601';
  if (endMs === null) fields.endAt = 'endAt phải là thời gian ISO 8601';
  if (startMs === null || endMs === null) return null;
  const slot = RULES.slotMinutes * MINUTE;
  const minutes = (endMs - startMs) / MINUTE;
  const { start, end } = RULES.workingHours;
  if (startMs % slot || endMs % slot) fields.startAt = `Giờ bắt đầu và kết thúc phải tròn ${RULES.slotMinutes} phút (ví dụ 09:00, 09:15)`;
  else if (startMs <= nowMs()) fields.startAt = 'Giờ bắt đầu phải sau thời điểm hiện tại';
  else if (startMs > nowMs() + RULES.maxDaysAhead * DAY) fields.startAt = `Chỉ đặt trước tối đa ${RULES.maxDaysAhead} ngày`;
  else if (localMinutes(startMs) < toMinutes(start)) fields.startAt = `Giờ làm việc bắt đầu từ ${start}`;
  if (minutes < RULES.minDurationMinutes || minutes > RULES.maxDurationMinutes)
    fields.endAt = `Thời lượng họp từ ${RULES.minDurationMinutes} đến ${RULES.maxDurationMinutes} phút`;
  else if (localDate(startMs) !== localDate(endMs - 1) || localMinutes(endMs - 1) >= toMinutes(end))
    fields.endAt = `Cuộc họp phải kết thúc trong ngày, trước ${end}`;
  return fields.startAt || fields.endAt ? null : { startMs, endMs };
}

export function validateBookingInput(body) {
  const fields = {};
  const room = db.rooms.find((r) => r.id === Number(body.roomId));
  if (!room) fields.roomId = 'Phòng không tồn tại';
  const title = String(body.title ?? '').trim();
  if (title.length < LIMIT.titleMin || title.length > LIMIT.titleMax)
    fields.title = `Tiêu đề phải dài ${LIMIT.titleMin}–${LIMIT.titleMax} ký tự`;
  const note = body.note === null || body.note === undefined ? null : String(body.note).trim() || null;
  if (note && note.length > LIMIT.noteMax) fields.note = `Ghi chú tối đa ${LIMIT.noteMax} ký tự`;
  const range = validateTimeRange(body, fields);
  const raw = body.attendeeIds ?? [];
  const ids = Array.isArray(raw) ? [...new Set(raw.map(Number))] : null;
  if (!ids || ids.some((id) => !db.users.some((u) => u.id === id)))
    fields.attendeeIds = 'attendeeIds là mảng id người dùng có trong GET /users';
  else if (ids.includes(Number(body.organizerId)))
    fields.attendeeIds = 'Không cần thêm chính bạn vào danh sách người tham dự';
  else if (room && ids.length + 1 > room.capacity)
    fields.attendeeIds = `Phòng ${room.name} chỉ chứa ${room.capacity} người (tính cả bạn)`;
  if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
  return { room, title, note, attendeeIds: ids, ...range };
}

const summaryUser = (id) => {
  const u = db.users.find((x) => x.id === id);
  return u ? { id: u.id, name: u.name, department: u.department } : null;
};

export const roomSummary = (room) => room && { id: room.id, code: room.code, name: room.name, floor: room.floor, capacity: room.capacity };

export function bookingView(b, viewer, { withHistory = false } = {}) {
  const { opensMs, closesMs } = checkInWindow(b);
  const now = nowMs();
  const view = {
    ...b,
    room: roomSummary(db.rooms.find((r) => r.id === b.roomId)),
    organizer: summaryUser(b.organizerId),
    attendees: b.attendeeIds.map(summaryUser),
    checkInOpensAt: new Date(opensMs).toISOString(),
    checkInClosesAt: new Date(closesMs).toISOString(),
    canCheckIn: b.status === 'confirmed' && isParticipant(viewer, b) && now >= opensMs && now <= closesMs,
  };
  delete view.history;
  delete view.remindedIds;
  if (withHistory) view.history = b.history.map((h) => ({ ...h, actor: h.actorId ? summaryUser(h.actorId) : null }));
  return view;
}

export function filterAndSortBookings(list, url) {
  const q = url.searchParams;
  const statuses = q.get('status')?.split(',').filter(Boolean);
  const roomId = q.get('roomId') ? Number(q.get('roomId')) : null;
  const from = q.get('from');
  const to = q.get('to');
  const fields = {};
  if (statuses?.some((s) => !BOOKING_STATUSES.includes(s))) fields.status = `status chỉ nhận: ${BOOKING_STATUSES.join(', ')}`;
  for (const [key, value] of [['from', from], ['to', to]])
    if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) fields[key] = `${key} có dạng YYYY-MM-DD`;
  if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
  const out = list.filter((b) => {
    const day = localDate(Date.parse(b.startAt));
    return (!statuses?.length || statuses.includes(b.status))
      && (roomId === null || b.roomId === roomId)
      && (!from || day >= from)
      && (!to || day <= to);
  });
  const latest = q.get('sort') === 'latest';
  return out.sort((a, b) => (latest ? b.startAt.localeCompare(a.startAt) : a.startAt.localeCompare(b.startAt)) || a.id - b.id);
}
