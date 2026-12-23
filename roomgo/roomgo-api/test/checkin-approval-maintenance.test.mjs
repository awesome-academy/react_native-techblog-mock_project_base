import assert from 'node:assert/strict';
import { test } from 'node:test';
import { at, localDay, minutesFrom, startTestServer } from './test-server-harness.mjs';

const { as, setClock } = startTestServer();
const unread = async (who, type, bookingId) =>
  (await as(who)('/notifications?unread=true&pageSize=50')).body.items.some((n) => n.type === type && n.bookingId === bookingId);
const checkIn = (who, id, roomCode) => as(who)(`/bookings/${id}/check-in`, { method: 'POST', body: { roomCode } });

test('check-in chỉ mở từ 10 phút trước giờ họp, mã QR phải đúng phòng, gọi lại không lỗi; trả phòng sớm', async () => {
  const { startAt } = (await as('an')('/bookings/6')).body;
  await setClock(minutesFrom(startAt, -11));
  const early = await checkIn('an', 6, 'RG-5-HALONG');
  assert.equal(early.status, 409);
  assert.equal(early.body.error.code, 'CHECK_IN_NOT_OPEN');
  await setClock(minutesFrom(startAt, -10));
  assert.equal((await as('an')('/bookings/6')).body.canCheckIn, true);
  const wrongRoom = await checkIn('an', 6, 'RG-5-SAPA');
  assert.equal(wrongRoom.status, 400);
  assert.ok(wrongRoom.body.error.fields.roomCode);
  assert.equal((await checkIn('hoa', 6, 'RG-5-HALONG')).status, 403);
  const byAttendee = await checkIn('chi', 6, 'rg-5-halong');
  assert.equal(byAttendee.body.status, 'checked_in');
  assert.equal(byAttendee.body.checkedInBy, 3);
  assert.equal((await checkIn('an', 6, 'RG-5-HALONG')).status, 200);
  await setClock(minutesFrom(startAt, 20));
  const out = await as('an')('/bookings/6/check-out', { method: 'POST', body: {} });
  assert.equal(out.body.status, 'completed');
  assert.ok(Math.abs(Date.parse(out.body.checkedOutAt) - Date.parse(minutesFrom(startAt, 20))) < 60e3);
  assert.equal((await as('an')('/bookings/6/check-out', { method: 'POST', body: {} })).status, 409);
});

test('quá 15 phút không ai check-in thì tự trả phòng (no_show) và báo người đặt', async () => {
  assert.equal((await as('hoa')('/bookings/8')).body.status, 'no_show');
  assert.ok(await unread('chi', 'no_show', 8));
  const { startAt } = (await as('dung')('/bookings/10')).body;
  await setClock(minutesFrom(startAt, 14));
  assert.equal((await as('dung')('/bookings/10')).body.status, 'confirmed');
  await setClock(minutesFrom(startAt, 16));
  const released = (await as('dung')('/bookings/10')).body;
  assert.equal(released.status, 'no_show');
  assert.equal(released.history.at(-1).action, 'no_show');
  assert.equal(released.history.at(-1).actorId, null);
  assert.ok(await unread('dung', 'no_show', 10));
  assert.equal((await checkIn('dung', 10, 'RG-6-HOIAN')).body.error.code, 'INVALID_TRANSITION');
});

test('hết giờ họp thì lịch đã check-in thành completed; lịch chờ duyệt quá giờ thành expired', async () => {
  const nine = (await as('an')('/bookings/9')).body;
  await setClock(minutesFrom(nine.startAt, 1));
  assert.equal((await as('binh')('/bookings/7')).body.status, 'completed');
  assert.equal((await as('an')('/bookings/9')).body.status, 'expired');
  assert.ok(await unread('an', 'expired', 9));
});

test('nhắc trước giờ họp theo reminderMinutes của từng người', async () => {
  const { startAt } = (await as('an')('/bookings/14')).body;
  await setClock(minutesFrom(startAt, -12));
  assert.equal(await unread('chi', 'reminder', 14), false);
  await setClock(minutesFrom(startAt, -10));
  assert.ok(await unread('chi', 'reminder', 14));
  assert.equal(await unread('dung', 'reminder', 14), false);
});

test('Hành chính duyệt hoặc từ chối lịch chờ duyệt; nhân viên không được duyệt', async () => {
  assert.equal((await as('an')('/bookings/9/approve', { method: 'POST', body: {} })).status, 403);
  const approved = await as('hoa')('/bookings/9/approve', { method: 'POST', body: {} });
  assert.equal(approved.body.status, 'confirmed');
  assert.ok(await unread('an', 'approved', 9));
  assert.equal((await as('khanh')('/bookings/9/approve', { method: 'POST', body: {} })).body.error.code, 'INVALID_TRANSITION');
  const noReason = await as('hoa')('/bookings/12/reject', { method: 'POST', body: { reason: '' } });
  assert.ok(noReason.body.error.fields.reason);
  const rejected = await as('hoa')('/bookings/12/reject', { method: 'POST', body: { reason: 'Hội trường đang sửa âm thanh' } });
  assert.equal(rejected.body.rejectReason, 'Hội trường đang sửa âm thanh');
  assert.ok(await unread('binh', 'rejected', 12));
});

test('tạo lịch bảo trì hủy các lịch trùng giờ và chặn đặt mới; xóa lịch bảo trì thì đặt lại được', async () => {
  const body = { roomId: 1, startAt: at(2, '09:00'), endAt: at(2, '12:00'), reason: 'Sửa điều hòa' };
  assert.equal((await as('an')('/maintenance', { method: 'POST', body })).status, 403);
  assert.deepEqual(Object.keys((await as('hoa')('/maintenance', { method: 'POST', body: {} })).body.error.fields).sort(), ['endAt', 'reason', 'roomId', 'startAt']);
  const block = await as('hoa')('/maintenance', { method: 'POST', body });
  assert.equal(block.status, 201);
  assert.deepEqual(block.body.cancelledBookingIds, [14]);
  assert.equal((await as('chi')('/bookings/14')).body.status, 'cancelled');
  assert.ok(await unread('chi', 'cancelled', 14));
  assert.ok((await as('an')('/maintenance?roomId=1')).body.items.some((m) => m.id === block.body.id));
  const booking = { roomId: 1, title: 'Họp gấp', startAt: at(2, '09:00'), endAt: at(2, '09:30') };
  assert.equal((await as('an')('/bookings', { method: 'POST', body: booking })).body.error.code, 'ROOM_MAINTENANCE');
  assert.equal((await as('hoa')(`/maintenance/${block.body.id}`, { method: 'DELETE' })).status, 204);
  assert.equal((await as('an')('/bookings', { method: 'POST', body: booking })).status, 201);
});

test('đặt lặp hằng tuần bỏ qua buổi trùng, hủy được cả chuỗi', async () => {
  const series = (body) => as('an')('/bookings/recurring', { method: 'POST', body: { roomId: 3, title: 'Họp nhóm tuần', ...body } });
  const partial = await series({ startAt: at(7, '09:00'), endAt: at(7, '10:00'), weeks: 3 });
  assert.equal(partial.status, 201);
  assert.equal(partial.body.created.length, 1);
  assert.deepEqual(partial.body.skipped.map((s) => s.code), ['BOOKING_CONFLICT', 'BOOKING_CONFLICT']);
  assert.equal((await series({ startAt: at(7, '09:00'), endAt: at(7, '10:00'), weeks: 2 })).status, 409);
  assert.ok((await series({ startAt: at(3, '10:00'), endAt: at(3, '11:00'), weeks: 9 })).body.error.fields.weeks);
  const ok = (await series({ startAt: at(3, '10:00'), endAt: at(3, '11:00'), weeks: 2, attendeeIds: [2] })).body;
  assert.equal(ok.created.length, 2);
  assert.ok(ok.created.every((b) => b.seriesId === ok.seriesId));
  assert.equal((await as('binh')(`/booking-series/${ok.seriesId}/cancel`, { method: 'POST', body: {} })).status, 404);
  const cancelled = await as('an')(`/booking-series/${ok.seriesId}/cancel`, { method: 'POST', body: {} });
  assert.deepEqual(cancelled.body.cancelledBookingIds, ok.created.map((b) => b.id));
});

test('thống kê cho Hành chính: tỉ lệ no-show và mức dùng phòng; kiểm tra khoảng ngày', async () => {
  assert.equal((await as('an')('/stats/summary')).status, 403);
  const stats = (await as('hoa')('/stats/summary')).body;
  assert.equal(stats.to, localDay(0));
  assert.equal(stats.noShowRate, 0.4);
  assert.equal(stats.rooms.length, 7);
  assert.ok(stats.rooms.find((r) => r.roomId === 1).usedHours >= 1);
  assert.equal((await as('hoa')(`/stats/summary?from=${localDay(1)}&to=${localDay(0)}`)).status, 400);
  assert.ok((await as('hoa')('/stats/summary?from=hom-qua')).body.error.fields.from);
});

test('thông báo: lọc chưa đọc, lấy theo mốc since, đánh dấu đã đọc', async () => {
  const list = (await as('hoa')('/notifications')).body;
  assert.equal(list.unreadCount, 1);
  const since = list.items[0].createdAt;
  await as('an')('/bookings/9/cancel', { method: 'POST', body: {} });
  assert.equal((await as('hoa')(`/notifications?since=${since}`)).body.items.length, 0);
  await as('binh')('/bookings', { method: 'POST', body: { roomId: 7, title: 'Họp ban giám đốc', startAt: at(5, '09:00'), endAt: at(5, '10:00') } });
  const fresh = (await as('hoa')(`/notifications?since=${since}`)).body.items;
  assert.equal(fresh.length, 1);
  assert.equal((await as('hoa')(`/notifications/${fresh[0].id}/read`, { method: 'POST' })).body.read, true);
  assert.equal((await as('an')(`/notifications/${fresh[0].id}/read`, { method: 'POST' })).status, 404);
  assert.equal((await as('hoa')('/notifications/read-all', { method: 'POST' })).status, 204);
  assert.equal((await as('hoa')('/notifications')).body.unreadCount, 0);
});
