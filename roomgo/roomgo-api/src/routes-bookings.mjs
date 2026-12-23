import { requireUser } from './auth-tokens.mjs';
import {
  assertUpcoming, cancelBooking, checkIn, checkOut, createBooking, reviewBooking, updateBooking,
} from './booking-lifecycle.mjs';
import {
  assertNoConflict, bookingView, filterAndSortBookings, findBookingFor, isParticipant, validateBookingInput,
} from './booking-rules.mjs';
import { db, saveDb } from './data-store.mjs';
import { fail, ok, paginate, readJson } from './http-kit.mjs';

const IDEMPOTENCY_KEEP = 500;
const ROLES_IN_BOOKING = ['organizer', 'attendee'];

function visibleBookings(user, url) {
  const scope = url.searchParams.get('scope') ?? 'mine';
  const role = url.searchParams.get('role');
  if (!['mine', 'all'].includes(scope)) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { scope: 'scope chỉ nhận: mine, all' });
  if (role && !ROLES_IN_BOOKING.includes(role)) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { role: 'role chỉ nhận: organizer, attendee' });
  if (scope === 'all' && user.role !== 'room_admin') fail(403, 'FORBIDDEN', 'Chỉ Hành chính mới xem được mọi lịch đặt phòng');
  return db.bookings.filter((b) => {
    if (scope === 'all') return true;
    if (role === 'organizer') return b.organizerId === user.id;
    if (role === 'attendee') return b.attendeeIds.includes(user.id);
    return isParticipant(user, b);
  });
}

export function registerBookingRoutes(router) {
  router.add('GET', '/api/v1/bookings', ({ req, url }) => {
    const user = requireUser(req);
    const page = paginate(filterAndSortBookings(visibleBookings(user, url), url), url);
    return ok({ ...page, items: page.items.map((b) => bookingView(b, user)) });
  });

  router.add('POST', '/api/v1/bookings', async ({ req }) => {
    const user = requireUser(req);
    const input = validateBookingInput({ ...(await readJson(req)), organizerId: user.id });
    const key = req.headers['idempotency-key'];
    const seen = key && db.idempotency.find((x) => x.key === key && x.userId === user.id);
    if (seen) return ok(bookingView(db.bookings.find((b) => b.id === seen.bookingId), user, { withHistory: true }));
    assertNoConflict(input.room.id, input.startMs, input.endMs);
    const booking = createBooking(user, input);
    if (key) db.idempotency = [...db.idempotency, { key, userId: user.id, bookingId: booking.id }].slice(-IDEMPOTENCY_KEEP);
    saveDb();
    return ok(bookingView(booking, user, { withHistory: true }), 201);
  });

  router.add('GET', '/api/v1/bookings/:id', ({ req, params }) => {
    const user = requireUser(req);
    return ok(bookingView(findBookingFor(user, params.id), user, { withHistory: true }));
  });

  router.add('PATCH', '/api/v1/bookings/:id', async ({ req, params }) => {
    const user = requireUser(req);
    const booking = findBookingFor(user, params.id);
    const body = await readJson(req);
    const current = {
      roomId: booking.roomId, title: booking.title, note: booking.note,
      startAt: booking.startAt, endAt: booking.endAt, attendeeIds: booking.attendeeIds,
    };
    if (booking.organizerId !== user.id) fail(403, 'FORBIDDEN', 'Chỉ người đặt phòng mới được sửa');
    assertUpcoming(booking, 'sửa');
    const input = validateBookingInput({ ...current, ...body, organizerId: booking.organizerId });
    updateBooking(booking, user, input);
    saveDb();
    return ok(bookingView(booking, user, { withHistory: true }));
  });

  const action = (path, handler, ...roles) =>
    router.add('POST', `/api/v1/bookings/:id/${path}`, async ({ req, params }) => {
      const user = requireUser(req, ...roles);
      const booking = findBookingFor(user, params.id);
      handler(booking, user, await readJson(req));
      saveDb();
      return ok(bookingView(booking, user, { withHistory: true }));
    });

  action('cancel', cancelBooking);
  action('check-in', checkIn);
  action('check-out', checkOut);
  action('approve', (b, admin, body) => reviewBooking(b, admin, true, body), 'room_admin');
  action('reject', (b, admin, body) => reviewBooking(b, admin, false, body), 'room_admin');
}
