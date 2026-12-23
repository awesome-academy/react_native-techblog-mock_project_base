import { RULES } from './config.mjs';
import { addDays, DAY, localDate, localToMs, MINUTE } from './office-clock.mjs';

const SLOT = RULES.slotMinutes * MINUTE;
const iso = (ms) => new Date(ms).toISOString();
const bookingCode = (id) => `BK-${String(id).padStart(4, '0')}`;

function resolveStart(at, anchor, today) {
  if (at.minutes !== undefined) return anchor + at.minutes * MINUTE;
  return localToMs(addDays(today, at.day), at.time);
}

function seedHistory(b, room, createdMs, adminId) {
  const startMs = Date.parse(b.startAt);
  const endMs = Date.parse(b.endAt);
  const entry = (ms, actorId, action, fromStatus, toStatus, note = null) => ({ at: iso(ms), actorId, action, fromStatus, toStatus, note });
  const first = room.requiresApproval ? 'pending' : 'confirmed';
  const history = [entry(createdMs, b.organizerId, 'created', null, first)];
  const approved = room.requiresApproval && !['pending', 'rejected', 'expired'].includes(b.status);
  if (approved) history.push(entry(createdMs + 3600e3, adminId, 'approved', 'pending', 'confirmed'));
  const checkInMs = startMs + 3 * MINUTE;
  switch (b.status) {
    case 'rejected':
      history.push(entry(createdMs + 3600e3, adminId, 'rejected', 'pending', 'rejected', b.rejectReason));
      break;
    case 'cancelled':
      history.push(entry(Math.max(createdMs + 60e3, startMs - DAY), b.organizerId, 'cancelled', 'confirmed', 'cancelled', b.cancelReason));
      break;
    case 'no_show':
      history.push(entry(startMs + RULES.checkInClosesAfterMinutes * MINUTE, null, 'no_show', 'confirmed', 'no_show'));
      break;
    case 'checked_in':
    case 'completed':
      history.push(entry(checkInMs, b.organizerId, 'checked_in', 'confirmed', 'checked_in'));
      if (b.status === 'completed') history.push(entry(endMs, null, 'completed', 'checked_in', 'completed'));
      break;
    default:
  }
  return history;
}

function materializeBooking(s, ctx) {
  const room = ctx.rooms.find((r) => r.id === s.roomId);
  const startMs = resolveStart(s.at, ctx.anchor, ctx.today);
  const endMs = startMs + s.durationMin * MINUTE;
  const createdMs = Math.min(startMs - 2 * DAY, ctx.now - 3 * 3600e3);
  const b = {
    id: s.id, code: bookingCode(s.id), roomId: s.roomId, title: s.title, note: s.note ?? null,
    organizerId: s.organizerId, attendeeIds: s.attendeeIds ?? [], startAt: iso(startMs), endAt: iso(endMs),
    status: s.status, seriesId: s.seriesId ?? null,
    checkedInAt: null, checkedInBy: null, checkedOutAt: null,
    cancelReason: s.cancelReason ?? null, cancelledBy: null, rejectReason: s.rejectReason ?? null,
    remindedIds: endMs < ctx.now ? [s.organizerId, ...(s.attendeeIds ?? [])] : [],
    createdAt: iso(createdMs), updatedAt: iso(createdMs),
  };
  if (['checked_in', 'completed'].includes(b.status)) {
    b.checkedInAt = iso(startMs + 3 * MINUTE);
    b.checkedInBy = b.organizerId;
  }
  if (b.status === 'cancelled') b.cancelledBy = b.organizerId;
  b.history = seedHistory(b, room, createdMs, ctx.adminId);
  b.updatedAt = b.history.at(-1).at;
  return b;
}

export function materializeSeed(seed, now) {
  const ctx = {
    now,
    anchor: Math.floor(now / SLOT) * SLOT,
    today: localDate(now),
    rooms: seed.rooms,
    adminId: seed.users.find((u) => u.role === 'room_admin').id,
  };
  const bookings = seed.bookings.map((s) => materializeBooking(s, ctx));
  const maintenance = seed.maintenance.map((m) => {
    const startMs = resolveStart(m.at, ctx.anchor, ctx.today);
    return {
      id: m.id, roomId: m.roomId, startAt: iso(startMs), endAt: iso(startMs + m.durationMin * MINUTE),
      reason: m.reason, createdBy: ctx.adminId, createdAt: iso(now - DAY),
    };
  });
  const notifications = seed.notifications.map((n) => ({
    id: n.id, userId: n.userId, bookingId: n.bookingId, bookingCode: bookingCode(n.bookingId),
    type: n.type, message: n.message, read: n.read, createdAt: iso(now - n.minutesAgo * MINUTE),
  }));
  return {
    seededAt: iso(now),
    users: structuredClone(seed.users),
    rooms: structuredClone(seed.rooms),
    bookings,
    maintenance,
    notifications,
    refreshTokens: [],
    idempotency: [],
  };
}
