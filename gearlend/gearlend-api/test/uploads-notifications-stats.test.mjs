import assert from 'node:assert/strict';
import { test } from 'node:test';
import { useTestServer } from './helpers/test-server-and-api-client.mjs';

const t = useTestServer();

test('upload ảnh qua multipart và body nhị phân; file không phải ảnh bị từ chối', async () => {
  const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const form = new FormData();
  form.append('file', new Blob([png], { type: 'image/png' }), 'a.png');
  const multi = await t.as('hieu', '/uploads', { method: 'POST', body: form });
  assert.equal(multi.status, 201);
  const served = await fetch(multi.body.url);
  assert.equal(served.headers.get('content-type'), 'image/png');
  assert.deepEqual(new Uint8Array(await served.arrayBuffer()), png);
  const raw = await t.as('hieu', '/uploads', { method: 'POST', body: png, headers: { 'Content-Type': 'image/jpeg' } });
  assert.equal(raw.status, 201);
  assert.equal((await t.as('hieu', '/uploads', { method: 'POST', body: png, headers: { 'Content-Type': 'text/plain' } })).status, 415);
  assert.equal((await t.api('/api/v1/uploads', { method: 'POST', body: png, headers: { 'Content-Type': 'image/png' } })).status, 401);
});

test('thông báo: số chưa đọc, lọc since, đánh dấu một và tất cả đã đọc', async () => {
  const first = (await t.as('duc', '/notifications')).body;
  assert.equal(first.unreadCount, 1);
  assert.equal(first.items[0].type, 'loan_requested');
  const read = await t.post('duc', `/notifications/${first.items[0].id}/read`);
  assert.equal(read.body.read, true);
  assert.equal((await t.as('duc', '/notifications')).body.unreadCount, 0);
  assert.equal((await t.post('an', `/notifications/${first.items[0].id}/read`)).status, 404);
  const since = new Date().toISOString();
  await t.post('an', '/loans', { deviceId: 6, startDate: t.today, endDate: t.today, purpose: 'Màn hình cho demo' });
  const fresh = (await t.as('duc', `/notifications?since=${since}`)).body;
  assert.equal(fresh.total, 1);
  assert.match(fresh.items[0].message, /Nguyễn Văn An xin mượn/);
  assert.equal((await t.post('duc', '/notifications/read-all')).status, 204);
  assert.equal((await t.as('duc', '/notifications?unread=true')).body.total, 0);
});

test('thống kê chỉ dành cho IT', async () => {
  assert.equal((await t.as('an', '/stats/summary')).status, 403);
  assert.equal((await t.as('duc', '/stats/summary')).status, 403);
  const stats = (await t.as('hieu', '/stats/summary')).body;
  assert.equal(stats.devices.total, 12);
  assert.deepEqual(stats.devices.byAvailability, { available: 9, on_loan: 2, maintenance: 1, retired: 1 });
  assert.equal(stats.loans.total, 11);
  assert.equal(stats.loans.byStatus.pending, 2);
  assert.equal(stats.overdue, 1);
  assert.equal(stats.pickupToday, 1);
  assert.deepEqual(stats.mostBorrowed[0], { deviceId: 9, assetCode: 'GL-PHN-001', name: 'iPhone 15', count: 2 });
  assert.equal(stats.returnedLate, 1);
});

test('route lạ trả 404, sai method trả 405, body không phải JSON trả 400 BAD_JSON', async () => {
  assert.equal((await t.as('an', '/nothing')).status, 404);
  assert.equal((await t.as('an', '/loans/1', { method: 'DELETE' })).status, 405);
  const res = await fetch(`${t.base}/api/v1/loans`, { method: 'POST', headers: { Authorization: `Bearer ${t.tokens.an}`, 'Content-Type': 'application/json' }, body: '{oops' });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error.code, 'BAD_JSON');
});
