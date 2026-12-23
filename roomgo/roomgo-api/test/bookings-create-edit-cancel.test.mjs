import assert from 'node:assert/strict';
import { test } from 'node:test';
import { at, startTestServer } from './test-server-harness.mjs';

const { as } = startTestServer();
const booking = (overrides = {}) => ({ roomId: 1, title: 'Họp nhóm dự án', startAt: at(4, '09:00'), endAt: at(4, '10:00'), ...overrides });
const post = (who, body, headers) => as(who)('/bookings', { method: 'POST', body, headers });
const unread = async (who, type, bookingId) =>
  (await as(who)('/notifications?unread=true&pageSize=50')).body.items.some((n) => n.type === type && n.bookingId === bookingId);

test('nhân viên chỉ thấy lịch mình đặt hoặc được mời; Hành chính xem tất cả, có phân trang', async () => {
  const mine = (await as('an')('/bookings?pageSize=50')).body;
  assert.deepEqual(mine.items.map((b) => b.id).sort((a, b) => a - b), [1, 3, 4, 6, 7, 9, 10, 11, 14, 15, 16]);
  assert.ok(mine.items.every((b, i, all) => i === 0 || all[i - 1].startAt <= b.startAt));
  assert.deepEqual((await as('an')('/bookings?role=attendee&pageSize=50')).body.items.map((b) => b.id).sort((a, b) => a - b), [7, 10, 14]);
  assert.equal((await as('an')('/bookings/12')).status, 404);
  assert.equal((await as('an')('/bookings?scope=all')).status, 403);
  const page2 = (await as('hoa')('/bookings?scope=all&pageSize=5&page=2')).body;
  assert.equal(page2.total, 16);
  assert.equal(page2.totalPages, 4);
  assert.equal(page2.items.length, 5);
  assert.deepEqual((await as('hoa')('/bookings?scope=all&status=pending')).body.items.map((b) => b.id), [9, 12]);
  assert.equal((await as('hoa')('/bookings?status=dang_hop')).status, 400);
});

test('đặt phòng sai dữ liệu trả lỗi theo từng trường', async () => {
  const empty = await post('an', {});
  assert.equal(empty.status, 400);
  assert.deepEqual(Object.keys(empty.body.error.fields).sort(), ['endAt', 'roomId', 'startAt', 'title']);
  const field = async (body) => Object.keys((await post('an', booking(body))).body.error.fields);
  assert.deepEqual(await field({ startAt: at(4, '09:10') }), ['startAt']);
  assert.deepEqual(await field({ startAt: at(-1, '09:00'), endAt: at(-1, '10:00') }), ['startAt']);
  assert.deepEqual(await field({ startAt: at(4, '06:00'), endAt: at(4, '07:00') }), ['startAt']);
  assert.deepEqual(await field({ endAt: at(4, '13:15') }), ['endAt']);
  assert.deepEqual(await field({ startAt: at(4, '19:30'), endAt: at(4, '20:15') }), ['endAt']);
  assert.deepEqual(await field({ startAt: at(70, '09:00'), endAt: at(70, '10:00') }), ['startAt']);
  assert.deepEqual(await field({ roomId: 5, attendeeIds: [2, 3] }), ['attendeeIds']);
  assert.deepEqual(await field({ attendeeIds: [99] }), ['attendeeIds']);
  assert.deepEqual(await field({ attendeeIds: [1] }), ['attendeeIds']);
  assert.deepEqual(await field({ title: 'ab', note: 'x'.repeat(501) }), ['title', 'note']);
});

test('trùng lịch phòng trả 409 BOOKING_CONFLICT, trùng bảo trì trả 409 ROOM_MAINTENANCE; sát giờ thì được', async () => {
  const taken = await post('an', booking({ startAt: at(2, '10:30'), endAt: at(2, '11:30') }));
  assert.equal(taken.status, 409);
  assert.equal(taken.body.error.code, 'BOOKING_CONFLICT');
  const fixing = await post('an', booking({ roomId: 4, startAt: at(2, '14:00'), endAt: at(2, '15:00') }));
  assert.equal(fixing.body.error.code, 'ROOM_MAINTENANCE');
  const after = await post('an', booking({ startAt: at(2, '11:00'), endAt: at(2, '12:00'), attendeeIds: [3] }));
  assert.equal(after.status, 201);
  assert.equal(after.body.status, 'confirmed');
  assert.equal(after.body.code, `BK-00${after.body.id}`);
  assert.ok(await unread('chi', 'invited', after.body.id));
});

test('phòng cần duyệt thì lịch ở trạng thái pending và Hành chính nhận thông báo', async () => {
  const res = await post('binh', booking({ roomId: 6, attendeeIds: [1] }));
  assert.equal(res.status, 201);
  assert.equal(res.body.status, 'pending');
  assert.ok(await unread('hoa', 'booking_requested', res.body.id));
  assert.ok(await unread('khanh', 'booking_requested', res.body.id));
  assert.ok(await unread('an', 'invited', res.body.id));
});

test('Idempotency-Key gửi lại không tạo lịch trùng', async () => {
  const key = `retry-${Date.now()}`;
  const first = await post('an', booking(), { 'Idempotency-Key': key });
  const again = await post('an', booking(), { 'Idempotency-Key': key });
  assert.equal(first.status, 201);
  assert.equal(again.status, 200);
  assert.equal(again.body.id, first.body.id);
  assert.equal((await as('hoa')('/bookings?scope=all')).body.total, 17);
  assert.equal((await post('an', booking())).status, 409);
});

test('người đặt sửa lịch trước giờ họp; người tham dự được báo; người khác không sửa được', async () => {
  const moved = await as('an')('/bookings/11', { method: 'PATCH', body: { startAt: at(1, '10:30'), endAt: at(1, '12:00') } });
  assert.equal(moved.status, 200);
  assert.equal(moved.body.startAt, at(1, '10:30'));
  assert.equal(moved.body.history.at(-1).action, 'updated');
  assert.ok(await unread('binh', 'updated', 11));
  assert.equal((await as('binh')('/bookings/11', { method: 'PATCH', body: { title: 'Đổi tên' } })).status, 403);
  assert.equal((await as('chi')('/bookings/11', { method: 'PATCH', body: { title: 'Đổi tên' } })).status, 404);
  const clash = await as('an')('/bookings/11', { method: 'PATCH', body: { roomId: 1, startAt: at(2, '10:00'), endAt: at(2, '11:00') } });
  assert.equal(clash.body.error.code, 'BOOKING_CONFLICT');
  assert.equal((await as('binh')('/bookings/7', { method: 'PATCH', body: { title: 'Đổi tên' } })).status, 409);
  const toHall = await as('an')('/bookings/11', { method: 'PATCH', body: { roomId: 6 } });
  assert.equal(toHall.body.status, 'pending');
});

test('hủy lịch: người đặt hủy trước giờ họp, Hành chính hủy phải ghi lý do, người tham dự không hủy được', async () => {
  const cancelled = await as('an')('/bookings/11/cancel', { method: 'POST', body: {} });
  assert.equal(cancelled.body.status, 'cancelled');
  assert.ok(await unread('binh', 'cancelled', 11));
  assert.equal((await as('an')('/bookings/11/cancel', { method: 'POST', body: {} })).body.error.code, 'INVALID_TRANSITION');
  assert.equal((await as('an')('/bookings/14/cancel', { method: 'POST', body: {} })).status, 403);
  const noReason = await as('hoa')('/bookings/14/cancel', { method: 'POST', body: {} });
  assert.equal(noReason.status, 400);
  assert.ok(noReason.body.error.fields.reason);
  const byAdmin = await as('hoa')('/bookings/14/cancel', { method: 'POST', body: { reason: 'Đón khách VIP' } });
  assert.equal(byAdmin.body.cancelReason, 'Đón khách VIP');
  assert.ok(await unread('chi', 'cancelled', 14));
  assert.equal((await as('binh')('/bookings/7/cancel', { method: 'POST', body: {} })).status, 409);
});
