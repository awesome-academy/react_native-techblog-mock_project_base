import assert from 'node:assert/strict';
import { test } from 'node:test';
import { at, localDay, PASSWORD, signToken, startTestServer } from './test-server-harness.mjs';

const { api, as } = startTestServer();
const ids = (items) => items.map((x) => x.id).sort((a, b) => a - b);

test('đăng nhập sai mật khẩu trả 401 INVALID_CREDENTIALS, thiếu trường trả 400 theo trường', async () => {
  const wrong = await api('/auth/login', { method: 'POST', body: { email: 'an@roomgo.dev', password: 'sai' } });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.error.code, 'INVALID_CREDENTIALS');
  const empty = await api('/auth/login', { method: 'POST', body: {} });
  assert.equal(empty.status, 400);
  assert.deepEqual(Object.keys(empty.body.error.fields).sort(), ['email', 'password']);
});

test('token sai trả UNAUTHORIZED, token hết hạn trả TOKEN_EXPIRED; refresh cấp token mới; logout làm refresh hết hiệu lực', async () => {
  assert.equal((await api('/me', { token: 'abc.def.ghi' })).body.error.code, 'UNAUTHORIZED');
  assert.equal((await api('/me')).status, 401);
  const expired = signToken({ sub: 1, role: 'employee', name: 'An', exp: Math.floor(Date.now() / 1000) - 5 });
  const res = await api('/me', { token: expired });
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'TOKEN_EXPIRED');
  const session = (await api('/auth/login', { method: 'POST', body: { email: 'AN@roomgo.dev ', password: PASSWORD } })).body;
  const refreshed = await api('/auth/refresh', { method: 'POST', body: { refreshToken: session.refreshToken } });
  assert.equal(refreshed.status, 200);
  assert.equal((await api('/me', { token: refreshed.body.accessToken })).body.email, 'an@roomgo.dev');
  assert.equal((await api('/auth/logout', { method: 'POST', body: { refreshToken: session.refreshToken } })).status, 204);
  const again = await api('/auth/refresh', { method: 'POST', body: { refreshToken: session.refreshToken } });
  assert.equal(again.body.error.code, 'INVALID_REFRESH_TOKEN');
});

test('sửa hồ sơ: kiểm tra từng trường, lưu số phút nhắc trước', async () => {
  const bad = await as('an')('/me', { method: 'PATCH', body: { name: 'A', phone: '123', reminderMinutes: 7 } });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(bad.body.error.fields).sort(), ['name', 'phone', 'reminderMinutes']);
  assert.equal((await as('an')('/me')).body.name, 'Nguyễn Văn An');
  const good = await as('an')('/me', { method: 'PATCH', body: { phone: null, reminderMinutes: 30 } });
  assert.equal(good.body.reminderMinutes, 30);
  assert.equal(good.body.phone, null);
});

test('tìm đồng nghiệp theo tên hoặc email, không phân biệt dấu', async () => {
  const res = await as('an')('/users?q=chi');
  assert.deepEqual(res.body.items.map((u) => u.email), ['chi@roomgo.dev']);
  assert.equal((await as('an')('/users?q=dung')).body.items[0].name, 'Phạm Quốc Dũng');
  assert.equal((await as('an')('/users')).body.items.length, 6);
});

test('lọc phòng theo sức chứa và thiết bị; thiết bị lạ trả 400', async () => {
  assert.deepEqual(ids((await as('an')('/rooms?capacity=8&equipment=projector')).body.items), [3, 4, 6]);
  assert.deepEqual(ids((await as('an')('/rooms?floor=6')).body.items), [4, 5, 6]);
  assert.equal((await as('an')('/rooms/5')).body.currentStatus, 'maintenance');
  const bad = await as('an')('/rooms?equipment=karaoke');
  assert.equal(bad.status, 400);
  assert.ok(bad.body.error.fields.equipment);
  assert.equal((await as('an')('/rooms/99')).status, 404);
});

test('tìm phòng trống theo khung giờ bỏ phòng đã có lịch; giờ lẻ trả 400', async () => {
  const range = `startAt=${at(2, '10:00')}&endAt=${at(2, '11:00')}`;
  assert.deepEqual(ids((await as('an')(`/rooms/available?${range}&capacity=6`)).body.items), [3, 4, 6, 7]);
  assert.deepEqual(ids((await as('an')(`/rooms/available?${range}&capacity=6&equipment=projector`)).body.items), [3, 4, 6]);
  const afternoon = `startAt=${at(2, '14:00')}&endAt=${at(2, '15:00')}`;
  assert.ok(!ids((await as('an')(`/rooms/available?${afternoon}`)).body.items).includes(4));
  const odd = await as('an')(`/rooms/available?startAt=${at(2, '10:10')}&endAt=${at(2, '11:00')}`);
  assert.equal(odd.status, 400);
  assert.ok(odd.body.error.fields.startAt);
});

test('quét mã QR phòng trả phòng kèm lịch sắp tới; mã lạ trả 404', async () => {
  const room = (await as('binh')('/rooms/by-code/rg-5-halong')).body;
  assert.equal(room.id, 1);
  assert.equal(room.next.id, 6);
  assert.equal((await as('binh')('/rooms/by-code/RG-9-XYZ')).status, 404);
});

test('lịch trong ngày của phòng gồm đặt phòng và bảo trì', async () => {
  const date = localDay(2);
  const room1 = (await as('an')(`/rooms/1/schedule?date=${date}`)).body;
  assert.deepEqual(room1.items.map((x) => [x.type, x.id]), [['booking', 14]]);
  const room4 = (await as('an')(`/rooms/4/schedule?date=${date}`)).body;
  assert.deepEqual(room4.items.map((x) => x.type), ['maintenance']);
  assert.equal((await as('an')('/rooms/1/schedule?date=22-12-2026')).status, 400);
});

test('cấu hình nghiệp vụ, health, route lạ và method sai', async () => {
  const config = (await as('an')('/config')).body;
  assert.equal(config.checkInOpensBeforeMinutes, 10);
  assert.equal(config.checkInClosesAfterMinutes, 15);
  assert.equal(config.equipment.length, 5);
  assert.equal((await api('/health')).body.ok, true);
  assert.equal((await api('/khong-co')).status, 404);
  assert.equal((await as('an')('/rooms', { method: 'DELETE' })).status, 405);
});
