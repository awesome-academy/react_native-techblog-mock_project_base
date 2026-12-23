import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';

const PORT = 20000 + Math.floor(Math.random() * 20000);
const BASE = `http://127.0.0.1:${PORT}`;
const PASSWORD = 'test-password';
const dataDir = mkdtempSync(join(tmpdir(), 'officefix-'));
let server;

async function api(path, { method = 'GET', token, body, headers = {} } = {}) {
  const isJson = body !== undefined && !(body instanceof FormData) && !(body instanceof Uint8Array);
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(isJson ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: isJson ? JSON.stringify(body) : body,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const login = async (email) => (await api('/api/v1/auth/login', { method: 'POST', body: { email, password: PASSWORD } })).body.accessToken;
const tokens = {};
const newTicket = (overrides = {}) => ({ title: 'Bóng đèn hỏng', description: 'Bóng đèn khu Dev không sáng', categoryId: 1, locationId: 2, ...overrides });

before(async () => {
  server = spawn(process.execPath, ['server.mjs'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, PORT: String(PORT), API_DELAY_MS: '0', API_ALLOW_RESET: '1', API_DATA_DIR: dataDir, API_DEMO_PASSWORD: PASSWORD },
    stdio: 'ignore',
  });
  for (let i = 0; i < 50; i += 1) {
    try {
      if ((await fetch(`${BASE}/api/v1/health`)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
});

beforeEach(async () => {
  await api('/api/v1/__reset', { method: 'POST' });
  for (const [role, email] of Object.entries({ an: 'an@officefix.dev', binh: 'binh@officefix.dev', cuong: 'cuong@officefix.dev', dung: 'dung@officefix.dev', hai: 'hai@officefix.dev' }))
    tokens[role] = await login(email);
});

after(() => {
  server.kill();
  rmSync(dataDir, { recursive: true, force: true });
});

test('đăng nhập sai mật khẩu trả 401 INVALID_CREDENTIALS, thiếu trường trả 400 theo trường', async () => {
  const wrong = await api('/api/v1/auth/login', { method: 'POST', body: { email: 'an@officefix.dev', password: 'sai' } });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.error.code, 'INVALID_CREDENTIALS');
  const empty = await api('/api/v1/auth/login', { method: 'POST', body: {} });
  assert.deepEqual(Object.keys(empty.body.error.fields).sort(), ['email', 'password']);
});

test('token sai trả 401; refresh token cấp access token mới, logout thì refresh hết hiệu lực', async () => {
  assert.equal((await api('/api/v1/me', { token: 'abc.def.ghi' })).status, 401);
  const session = (await api('/api/v1/auth/login', { method: 'POST', body: { email: 'an@officefix.dev', password: PASSWORD } })).body;
  const refreshed = await api('/api/v1/auth/refresh', { method: 'POST', body: { refreshToken: session.refreshToken } });
  assert.equal(refreshed.status, 200);
  assert.equal((await api('/api/v1/me', { token: refreshed.body.accessToken })).body.email, 'an@officefix.dev');
  await api('/api/v1/auth/logout', { method: 'POST', body: { refreshToken: session.refreshToken } });
  assert.equal((await api('/api/v1/auth/refresh', { method: 'POST', body: { refreshToken: session.refreshToken } })).status, 401);
});

test('mỗi vai chỉ thấy phiếu của mình; admin thấy tất cả', async () => {
  const ids = async (who) => (await api('/api/v1/tickets?pageSize=50', { token: tokens[who] })).body.items.map((t) => t.id).sort((a, b) => a - b);
  assert.deepEqual(await ids('an'), [1, 2, 5, 7]);
  assert.deepEqual(await ids('cuong'), [2]);
  assert.equal((await ids('hai')).length, 8);
  assert.equal((await api('/api/v1/tickets/3', { token: tokens.an })).status, 404);
});

test('lọc theo trạng thái, tìm không dấu và phân trang', async () => {
  const res = await api('/api/v1/tickets?status=new,assigned&q=nha ve sinh&pageSize=1', { token: tokens.hai });
  assert.equal(res.body.total, 1);
  assert.equal(res.body.items[0].code, 'SC-0007');
  assert.equal(res.body.totalPages, 1);
});

test('tạo phiếu sai dữ liệu trả lỗi theo từng trường', async () => {
  const res = await api('/api/v1/tickets', { method: 'POST', token: tokens.an, body: { title: 'x', categoryId: 99, priority: 'gấp', photos: ['http://a.b/c.jpg'] } });
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys(res.body.error.fields).sort(), ['categoryId', 'description', 'locationId', 'photos', 'priority', 'title']);
});

test('Idempotency-Key gửi lại không tạo phiếu trùng', async () => {
  const opts = { method: 'POST', token: tokens.an, body: newTicket(), headers: { 'Idempotency-Key': 'offline-1' } };
  const first = await api('/api/v1/tickets', opts);
  const again = await api('/api/v1/tickets', opts);
  assert.equal(first.status, 201);
  assert.equal(again.status, 200);
  assert.equal(again.body.id, first.body.id);
  assert.equal((await api('/api/v1/tickets?pageSize=50', { token: tokens.hai })).body.total, 9);
});

test('luồng đầy đủ: tạo → giao → xử lý → xong → đóng có đánh giá, kèm thông báo', async () => {
  const { id } = (await api('/api/v1/tickets', { method: 'POST', token: tokens.an, body: newTicket({ priority: 'urgent' }) })).body;
  assert.equal((await api(`/api/v1/tickets/${id}/assign`, { method: 'POST', token: tokens.an, body: { assigneeId: 3 } })).status, 403);
  assert.equal((await api(`/api/v1/tickets/${id}/assign`, { method: 'POST', token: tokens.hai, body: { assigneeId: 1 } })).status, 400);
  assert.equal((await api(`/api/v1/tickets/${id}/assign`, { method: 'POST', token: tokens.hai, body: { assigneeId: 3 } })).body.status, 'assigned');
  const unread = (await api('/api/v1/notifications?unread=true', { token: tokens.cuong })).body;
  assert.ok(unread.items.some((n) => n.ticketId === id && n.type === 'assigned'));
  const move = (who, body) => api(`/api/v1/tickets/${id}/status`, { method: 'POST', token: tokens[who], body });
  assert.equal((await move('dung', { status: 'in_progress' })).status, 404);
  assert.equal((await move('cuong', { status: 'in_progress' })).body.status, 'in_progress');
  assert.equal((await move('cuong', { status: 'resolved' })).status, 400);
  assert.equal((await move('cuong', { status: 'resolved', note: 'Đã thay bóng' })).body.status, 'resolved');
  assert.equal((await move('an', { status: 'closed', rating: 9 })).status, 400);
  const closed = (await move('an', { status: 'closed', rating: 4, note: 'Ổn' })).body;
  assert.equal(closed.status, 'closed');
  assert.equal(closed.rating, 4);
  assert.deepEqual(closed.history.map((h) => h.action), ['created', 'assigned', 'in_progress', 'resolved', 'closed']);
});

test('chuyển trạng thái sai thứ tự trả 409; người báo mở lại phiếu đã xử lý phải ghi lý do', async () => {
  assert.equal((await api('/api/v1/tickets/5/status', { method: 'POST', token: tokens.an, body: { status: 'closed' } })).body.error.code, 'INVALID_TRANSITION');
  assert.equal((await api('/api/v1/tickets/4/status', { method: 'POST', token: tokens.binh, body: { status: 'in_progress' } })).status, 400);
  const reopened = await api('/api/v1/tickets/4/status', { method: 'POST', token: tokens.binh, body: { status: 'in_progress', note: 'Vẫn rò' } });
  assert.equal(reopened.body.status, 'in_progress');
  assert.equal(reopened.body.resolvedAt, null);
});

test('chỉ sửa phiếu khi còn new; phiếu đã đóng không bình luận được', async () => {
  assert.equal((await api('/api/v1/tickets/5', { method: 'PATCH', token: tokens.an, body: { priority: 'high' } })).body.priority, 'high');
  assert.equal((await api('/api/v1/tickets/2', { method: 'PATCH', token: tokens.an, body: { priority: 'high' } })).status, 409);
  assert.equal((await api('/api/v1/tickets/1/comments', { method: 'POST', token: tokens.an, body: { content: 'Cảm ơn' } })).body.error.code, 'TICKET_CLOSED');
  assert.equal((await api('/api/v1/tickets/2/comments', { method: 'POST', token: tokens.an, body: { content: '  ' } })).status, 400);
});

test('upload ảnh qua multipart và body nhị phân; gắn vào phiếu được, file khác ảnh bị từ chối', async () => {
  const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const form = new FormData();
  form.append('file', new Blob([png], { type: 'image/png' }), 'a.png');
  const multi = await api('/api/v1/uploads', { method: 'POST', token: tokens.an, body: form });
  assert.equal(multi.status, 201);
  const raw = await api('/api/v1/uploads', { method: 'POST', token: tokens.an, body: png, headers: { 'Content-Type': 'image/jpeg' } });
  assert.equal(raw.status, 201);
  const served = await fetch(multi.body.url);
  assert.equal(served.headers.get('content-type'), 'image/png');
  assert.deepEqual(new Uint8Array(await served.arrayBuffer()), png);
  const ticket = await api('/api/v1/tickets', { method: 'POST', token: tokens.an, body: newTicket({ photos: [multi.body.url, raw.body.path] }) });
  assert.equal(ticket.status, 201);
  assert.ok(ticket.body.photos.every((p) => p.startsWith('http')));
  assert.equal((await api('/api/v1/uploads', { method: 'POST', token: tokens.an, body: png, headers: { 'Content-Type': 'text/plain' } })).status, 415);
});

test('quét mã QR vị trí và thống kê chỉ dành cho admin', async () => {
  assert.equal((await api('/api/v1/locations/by-code/OF-A-503', { token: tokens.an })).body.name, 'Pantry tầng 5');
  assert.equal((await api('/api/v1/locations/by-code/XYZ', { token: tokens.an })).status, 404);
  assert.equal((await api('/api/v1/stats/summary', { token: tokens.an })).status, 403);
  const stats = (await api('/api/v1/stats/summary', { token: tokens.hai })).body;
  assert.equal(stats.total, 8);
  assert.equal(stats.byStatus.new, 2);
});
