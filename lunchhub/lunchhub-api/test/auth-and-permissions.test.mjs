import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { startTestServer } from './support/start-test-server.mjs';

let srv;
let tokens;

before(async () => {
  srv = await startTestServer();
});
beforeEach(async () => {
  tokens = await srv.resetAndLogin();
});
after(() => srv.stop());

test('đăng nhập sai mật khẩu trả 401 INVALID_CREDENTIALS, thiếu trường trả 400 theo trường', async () => {
  const wrong = await srv.api('/auth/login', { method: 'POST', body: { email: 'an@lunchhub.dev', password: 'sai' } });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.error.code, 'INVALID_CREDENTIALS');
  const empty = await srv.api('/auth/login', { method: 'POST', body: {} });
  assert.equal(empty.status, 400);
  assert.equal(empty.body.error.code, 'VALIDATION');
  assert.deepEqual(Object.keys(empty.body.error.fields).sort(), ['email', 'password']);
  assert.equal((await srv.api('/auth/login', { method: 'POST', body: 'not json', headers: { 'Content-Type': 'application/json' } })).body.error.code, 'BAD_JSON');
});

test('token sai trả 401; refresh cấp access token mới; logout thì refresh hết hiệu lực', async () => {
  assert.equal((await srv.api('/me', { token: 'abc.def.ghi' })).body.error.code, 'UNAUTHORIZED');
  assert.equal((await srv.api('/me')).status, 401);
  const session = await srv.loginSession('an');
  const refreshed = await srv.api('/auth/refresh', { method: 'POST', body: { refreshToken: session.refreshToken } });
  assert.equal(refreshed.status, 200);
  assert.equal((await srv.api('/me', { token: refreshed.body.accessToken })).body.email, 'an@lunchhub.dev');
  assert.equal((await srv.api('/auth/logout', { method: 'POST', body: { refreshToken: session.refreshToken } })).status, 204);
  const again = await srv.api('/auth/refresh', { method: 'POST', body: { refreshToken: session.refreshToken } });
  assert.equal(again.body.error.code, 'INVALID_REFRESH_TOKEN');
});

test('access token hết hạn trả 401 TOKEN_EXPIRED, refresh token vẫn dùng được', async () => {
  const expiring = await startTestServer({ API_ACCESS_TTL_SEC: '0' });
  try {
    const session = await expiring.loginSession('an');
    const res = await expiring.api('/me', { token: session.accessToken });
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, 'TOKEN_EXPIRED');
    const refreshed = await expiring.api('/auth/refresh', { method: 'POST', body: { refreshToken: session.refreshToken } });
    assert.equal(refreshed.status, 200);
    assert.ok(refreshed.body.accessToken);
  } finally {
    expiring.stop();
  }
});

test('mỗi vai chỉ được gọi endpoint của mình (403 FORBIDDEN)', async () => {
  const forbidden = [
    ['an', 'POST', '/dishes', { name: 'Món mới' }],
    ['an', 'PUT', `/menus/2099-01-01`, { items: [{ dishId: 1, stock: 5 }] }],
    ['an', 'GET', '/stats/summary'],
    ['an', 'GET', '/kitchen/summary'],
    ['an', 'POST', '/pickups', { code: 'x' }],
    ['an', 'POST', '/orders/7/ready'],
    ['an', 'GET', '/users'],
    ['hoa', 'POST', '/orders', { date: '2099-01-01', dishId: 1 }],
    ['hoa', 'GET', '/me/quota'],
    ['hoa', 'GET', '/stats/summary'],
    ['hai', 'POST', '/orders/7/ready'],
    ['hai', 'POST', '/pickups', { code: 'x' }],
  ];
  for (const [who, method, path, body] of forbidden) {
    const res = await srv.api(path, { method, token: tokens[who], body });
    assert.equal(res.status, 403, `${who} ${method} ${path}`);
    assert.equal(res.body.error.code, 'FORBIDDEN');
  }
});

test('nhân viên chỉ thấy suất của mình; bếp và admin thấy tất cả, có phân trang', async () => {
  const mine = (await srv.api('/orders?pageSize=50', { token: tokens.an })).body;
  assert.ok(mine.items.every((o) => o.userId === 1));
  assert.equal(mine.total, 5);
  assert.equal((await srv.api('/orders/7', { token: tokens.an })).status, 404);
  const page = (await srv.api('/orders?pageSize=5&page=3', { token: tokens.hoa })).body;
  assert.deepEqual([page.total, page.totalPages, page.page, page.items.length], [12, 3, 3, 2]);
  assert.equal((await srv.api('/orders?pageSize=500', { token: tokens.hai })).body.pageSize, 50);
  const kitchenView = (await srv.api('/orders/4', { token: tokens.hoa })).body;
  assert.equal(kitchenView.pickupCode, undefined);
  assert.match((await srv.api('/orders/4', { token: tokens.an })).body.pickupCode, /^LHP-/);
});

test('admin xem danh sách người dùng kèm hạn mức; lọc role sai trả 400', async () => {
  const users = (await srv.api('/users?role=employee', { token: tokens.hai })).body.items;
  assert.equal(users.length, 4);
  assert.equal(users.find((u) => u.email === 'dung@lunchhub.dev').quota.limit, 1);
  assert.equal((await srv.api('/users?role=chef', { token: tokens.hai })).body.error.fields.role !== undefined, true);
});

test('sửa hồ sơ kiểm tra từng trường', async () => {
  const bad = await srv.api('/me', { method: 'PATCH', token: tokens.an, body: { name: 'A', phone: '123', avatarUrl: 'http://x/y.png' } });
  assert.deepEqual(Object.keys(bad.body.error.fields).sort(), ['avatarUrl', 'name', 'phone']);
  const good = await srv.api('/me', { method: 'PATCH', token: tokens.an, body: { name: 'Nguyễn An', phone: '0912345678' } });
  assert.equal(good.body.name, 'Nguyễn An');
});
