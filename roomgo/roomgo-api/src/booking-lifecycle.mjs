import { db, nextId, saveDb } from './data-store.mjs';
import { fail } from './http-kit.mjs';
import { assertNoConflict, bookingCode, checkInWindow, isParticipant } from './booking-rules.mjs';
import { RULES } from './config.mjs';
import { localDate, localTime, MINUTE, nowIso, nowMs } from './office-clock.mjs';

const REASON = { min: 3, max: 200 };
const roomName = (b) => db.rooms.find((r) => r.id === b.roomId)?.name ?? '';
const adminIds = () => db.users.filter((u) => u.role === 'room_admin').map((u) => u.id);
const at = (b) => {
  const start = Date.parse(b.startAt);
  return `${localTime(start)} ngày ${localDate(start) === localDate(nowMs()) ? 'hôm nay' : localDate(start)}`;
};

export function notify(userIds, booking, type, message, exceptId) {
  for (const userId of new Set(userIds.filter((id) => id && id !== exceptId))) {
    db.notifications.push({
      id: nextId(db.notifications), userId, bookingId: booking.id, bookingCode: booking.code,
      type, message, read: false, createdAt: nowIso(),
    });
  }
}

export function record(booking, actorId, action, fromStatus, note = null) {
  booking.updatedAt = nowIso();
  booking.history.push({ at: booking.updatedAt, actorId, action, fromStatus, toStatus: booking.status, note: note || null });
}

export function readReason(body, required) {
  const reason = String(body.reason ?? '').trim();
  if ((required || reason) && (reason.length < REASON.min || reason.length > REASON.max))
    fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { reason: `Lý do dài ${REASON.min}–${REASON.max} ký tự` });
  return reason || null;
}

export function createBooking(user, input, seriesId = null) {
  const id = nextId(db.bookings);
  const createdAt = nowIso();
  const booking = {
    id, code: bookingCode(id), roomId: input.room.id, title: input.title, note: input.note,
    organizerId: user.id, attendeeIds: input.attendeeIds,
    startAt: new Date(input.startMs).toISOString(), endAt: new Date(input.endMs).toISOString(),
    status: input.room.requiresApproval ? 'pending' : 'confirmed', seriesId,
    checkedInAt: null, checkedInBy: null, checkedOutAt: null, cancelReason: null, cancelledBy: null, rejectReason: null,
    remindedIds: [], createdAt, updatedAt: createdAt,
    history: [],
  };
  record(booking, user.id, 'created', null);
  db.bookings.push(booking);
  if (booking.status === 'pending')
    notify(adminIds(), booking, 'booking_requested', `${user.name} đặt ${input.room.name}, chờ bạn duyệt: ${booking.title}`, user.id);
  notify(booking.attendeeIds, booking, 'invited', `${user.name} mời bạn họp "${booking.title}" ở ${input.room.name} lúc ${at(booking)}`);
  return booking;
}

export const assertUpcoming = (b, verb) => {
  if (!['pending', 'confirmed'].includes(b.status))
    fail(409, 'INVALID_TRANSITION', `Không thể ${verb} lịch đang ở trạng thái ${b.status}`);
  if (Date.parse(b.startAt) <= nowMs()) fail(409, 'INVALID_TRANSITION', `Cuộc họp đã bắt đầu, không ${verb} được nữa`);
};

export function updateBooking(b, user, input) {
  assertNoConflict(input.room.id, input.startMs, input.endMs, b.id);
  const startAt = new Date(input.startMs).toISOString();
  const endAt = new Date(input.endMs).toISOString();
  const moved = input.room.id !== b.roomId || startAt !== b.startAt || endAt !== b.endAt;
  const newcomers = input.attendeeIds.filter((id) => !b.attendeeIds.includes(id));
  const from = b.status;
  Object.assign(b, { roomId: input.room.id, title: input.title, note: input.note, attendeeIds: input.attendeeIds, startAt, endAt });
  if (!input.room.requiresApproval) b.status = 'confirmed';
  else if (moved) b.status = 'pending';
  if (moved) b.remindedIds = [];
  record(b, user.id, 'updated', from);
  if (b.status === 'pending' && from !== 'pending')
    notify(adminIds(), b, 'booking_requested', `${user.name} đặt ${input.room.name}, chờ bạn duyệt: ${b.title}`, user.id);
  if (moved) notify(b.attendeeIds.filter((id) => !newcomers.includes(id)), b, 'updated', `"${b.title}" đổi sang ${input.room.name} lúc ${at(b)}`);
  notify(newcomers, b, 'invited', `${user.name} mời bạn họp "${b.title}" ở ${input.room.name} lúc ${at(b)}`);
}

export function cancelBooking(b, user, body) {
  const isOrganizer = b.organizerId === user.id;
  if (!isOrganizer && user.role !== 'room_admin') fail(403, 'FORBIDDEN', 'Chỉ người đặt phòng hoặc Hành chính mới được hủy');
  assertUpcoming(b, 'hủy');
  const reason = readReason(body, !isOrganizer);
  const from = b.status;
  Object.assign(b, { status: 'cancelled', cancelReason: reason, cancelledBy: user.id });
  record(b, user.id, 'cancelled', from, reason);
  const who = isOrganizer ? user.name : `Hành chính (${user.name})`;
  notify([b.organizerId, ...b.attendeeIds], b, 'cancelled', `${who} đã hủy "${b.title}" lúc ${at(b)}${reason ? `: ${reason}` : ''}`, user.id);
}

export function reviewBooking(b, admin, approve, body) {
  if (b.status !== 'pending') fail(409, 'INVALID_TRANSITION', `Chỉ duyệt được lịch đang chờ duyệt (hiện là ${b.status})`);
  const reason = approve ? null : readReason(body, true);
  b.status = approve ? 'confirmed' : 'rejected';
  if (!approve) b.rejectReason = reason;
  record(b, admin.id, b.status === 'confirmed' ? 'approved' : 'rejected', 'pending', reason);
  const message = approve ? `Đặt phòng ${roomName(b)} lúc ${at(b)} đã được duyệt` : `Đặt phòng ${roomName(b)} bị từ chối: ${reason}`;
  notify([b.organizerId], b, approve ? 'approved' : 'rejected', message, admin.id);
}

export function checkIn(b, user, body) {
  if (!isParticipant(user, b)) fail(403, 'FORBIDDEN', 'Chỉ người đặt hoặc người tham dự mới check-in được');
  if (b.status === 'checked_in') return;
  if (b.status !== 'confirmed') fail(409, 'INVALID_TRANSITION', `Không check-in được lịch đang ở trạng thái ${b.status}`);
  const room = db.rooms.find((r) => r.id === b.roomId);
  const code = String(body.roomCode ?? '').trim().toUpperCase();
  if (code !== room.code) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { roomCode: `Mã QR không phải của phòng ${room.name}` });
  const { opensMs } = checkInWindow(b);
  if (nowMs() < opensMs) fail(409, 'CHECK_IN_NOT_OPEN', `Chưa tới giờ check-in, mở lúc ${localTime(opensMs)}`);
  Object.assign(b, { status: 'checked_in', checkedInAt: nowIso(), checkedInBy: user.id });
  record(b, user.id, 'checked_in', 'confirmed');
}

export function checkOut(b, user) {
  if (!isParticipant(user, b)) fail(403, 'FORBIDDEN', 'Chỉ người đặt hoặc người tham dự mới trả phòng được');
  if (b.status !== 'checked_in') fail(409, 'INVALID_TRANSITION', 'Chỉ trả phòng được khi cuộc họp đang diễn ra (đã check-in)');
  b.status = 'completed';
  b.checkedOutAt = nowIso();
  record(b, user.id, 'checked_out', 'checked_in');
}

function sweepOne(b, now) {
  const start = Date.parse(b.startAt);
  if (b.status === 'pending' && now >= start) {
    b.status = 'expired';
    record(b, null, 'expired', 'pending');
    notify([b.organizerId], b, 'expired', `"${b.title}" hết hạn vì Hành chính chưa duyệt trước giờ họp`);
    return true;
  }
  if (b.status === 'confirmed' && now > checkInWindow(b).closesMs) {
    b.status = 'no_show';
    record(b, null, 'no_show', 'confirmed');
    notify([b.organizerId], b, 'no_show', `Không ai check-in "${b.title}" sau ${RULES.checkInClosesAfterMinutes} phút, phòng ${roomName(b)} đã được trả`);
    return true;
  }
  if (b.status === 'checked_in' && now >= Date.parse(b.endAt)) {
    b.status = 'completed';
    record(b, null, 'completed', 'checked_in');
    return true;
  }
  if (b.status !== 'confirmed' || now >= start) return false;
  let changed = false;
  for (const id of [b.organizerId, ...b.attendeeIds]) {
    const user = db.users.find((u) => u.id === id);
    if (!user || b.remindedIds.includes(id) || !user.reminderMinutes || now < start - user.reminderMinutes * MINUTE) continue;
    b.remindedIds.push(id);
    notify([id], b, 'reminder', `Sắp họp "${b.title}" lúc ${localTime(start)} ở phòng ${roomName(b)}`);
    changed = true;
  }
  return changed;
}

export function sweepBookings() {
  const now = nowMs();
  let changed = false;
  for (const b of db.bookings) changed = sweepOne(b, now) || changed;
  if (changed) saveDb();
}
