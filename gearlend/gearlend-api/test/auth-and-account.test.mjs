import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PASSWORD, useTestServer } from './helpers/test-server-and-api-client.mjs';

const t = useTestServer();

test('đăng nhập sai mật khẩu trả 401 INVALID_CREDENTIALS, thiếu trường trả 400 theo trường', async () => {
  const wrong = await t.api('/api/v1/auth/login', { method: 'POST', body: { email: 'an@gearlend.dev', password: 'sai' } });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.error.code, 'INVALID_CREDENTIALS');
  const empty = await t.api('/api/v1/auth/login', { method: 'POST', body: {} });
  assert.equal(empty.status, 400);
  assert.equal(empty.body.error.code, 'VALIDATION');
  assert.deepEqual(Object.keys(empty.body.error.fields).sort(), ['email', 'password']);
});

test('token sai trả 401; refresh cấp access token mới; logout thì refresh hết hiệu lực', async () => {
  const bad = await t.api('/api/v1/me', { token: 'abc.def.ghi' });
  assert.equal(bad.status, 401);
  assert.equal(bad.body.error.code, 'UNAUTHORIZED');
  assert.equal((await t.api('/api/v1/me')).status, 401);
  const session = (await t.api('/api/v1/auth/login', { method: 'POST', body: { email: 'AN@gearlend.dev ', password: PASSWORD } })).body;
  assert.equal(session.user.role, 'employee');
  assert.equal(session.user.team, 'Mobile');
  const refreshed = await t.api('/api/v1/auth/refresh', { method: 'POST', body: { refreshToken: session.refreshToken } });
  assert.equal(refreshed.status, 200);
  assert.equal((await t.api('/api/v1/me', { token: refreshed.body.accessToken })).body.email, 'an@gearlend.dev');
  assert.equal((await t.api('/api/v1/auth/logout', { method: 'POST', body: { refreshToken: session.refreshToken } })).status, 204);
  const after = await t.api('/api/v1/auth/refresh', { method: 'POST', body: { refreshToken: session.refreshToken } });
  assert.equal(after.status, 401);
  assert.equal(after.body.error.code, 'INVALID_REFRESH_TOKEN');
});

test('sửa hồ sơ: lỗi theo từng trường, dữ liệu hợp lệ thì lưu', async () => {
  const bad = await t.as('an', '/me', { method: 'PATCH', body: { name: 'A', phone: '123', avatarUrl: 'http://x.y/a.jpg' } });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(bad.body.error.fields).sort(), ['avatarUrl', 'name', 'phone']);
  const photo = await t.uploadPhoto('an');
  const good = await t.as('an', '/me', { method: 'PATCH', body: { name: 'Nguyễn An', phone: '0912345678', avatarUrl: photo.url } });
  assert.equal(good.status, 200);
  assert.equal(good.body.name, 'Nguyễn An');
  assert.ok(good.body.avatarUrl.endsWith(photo.path));
});

test('danh sách người dùng: employee bị 403, trưởng nhóm chỉ thấy nhóm mình, IT thấy tất cả', async () => {
  assert.equal((await t.as('an', '/users')).status, 403);
  const team = (await t.as('duc', '/users')).body.items;
  assert.deepEqual(team.map((u) => u.id), [1, 2, 4]);
  const all = (await t.as('hieu', '/users')).body.items;
  assert.equal(all.length, 7);
  const an = all.find((u) => u.id === 1);
  assert.equal(an.openLoans, 2);
  assert.equal(an.overdueLoans, 1);
  assert.equal((await t.as('hieu', '/users?role=manager')).body.items.length, 2);
  assert.equal((await t.as('hieu', '/users?role=boss')).status, 400);
});
