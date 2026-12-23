import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import { localDate, startTestServer } from './support/start-test-server.mjs';

let srv;
let tokens;
const [YESTERDAY, TODAY, TOMORROW, IN2, IN3, IN4] = [-1, 0, 1, 2, 3, 4].map(localDate);
const order = (who, body, headers) => srv.api('/orders', { method: 'POST', token: tokens[who], body, headers });

before(async () => {
  srv = await startTestServer();
});
beforeEach(async () => {
  tokens = await srv.resetAndLogin();
});
after(() => srv.stop());

test('thực đơn: hôm nay đã chốt (cutoff 00:00), ngày mai còn mở, nhân viên thấy suất mình đã đặt', async () => {
  const menus = (await srv.api('/menus', { token: tokens.an })).body;
  assert.equal(menus.from, TODAY);
  assert.deepEqual(menus.items.map((m) => m.date), [TODAY, TOMORROW, IN2, IN3]);
  const [today, tomorrow] = menus.items;
  assert.equal(today.isOrderOpen, false);
  assert.equal(tomorrow.isOrderOpen, true);
  assert.equal(tomorrow.myOrder.id, 12);
  assert.equal(tomorrow.items.find((i) => i.dishId === 13).soldOut, true);
  assert.equal((await srv.api(`/menus/${IN4}`, { token: tokens.an })).status, 404);
  assert.equal((await srv.api(`/menus/${IN4}`, { token: tokens.hai })).body.status, 'draft');
  assert.equal((await srv.api('/menus?from=2026-13-01', { token: tokens.an })).body.error.fields.from !== undefined, true);
});

test('đặt suất sai dữ liệu trả lỗi theo từng trường', async () => {
  const res = await order('chi', { date: '22/12/2026', dishId: 'gà', note: 'x'.repeat(201) });
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys(res.body.error.fields).sort(), ['date', 'dishId', 'note']);
  const notInMenu = await order('chi', { date: TOMORROW, dishId: 1 });
  assert.equal(notInMenu.status, 400);
  assert.ok(notInMenu.body.error.fields.dishId);
});

test('quy tắc đặt suất: chưa công bố, quá giờ chốt, đã đặt rồi, hết suất', async () => {
  const code = async (who, body) => (await order(who, body)).body.error.code;
  assert.equal(await code('chi', { date: IN4, dishId: 2 }), 'MENU_NOT_PUBLISHED');
  assert.equal(await code('chi', { date: TODAY, dishId: 1 }), 'ORDER_CLOSED');
  assert.equal(await code('chi', { date: YESTERDAY, dishId: 10 }), 'ORDER_CLOSED');
  assert.equal(await code('an', { date: TOMORROW, dishId: 4 }), 'ALREADY_ORDERED');
  assert.equal(await code('chi', { date: TOMORROW, dishId: 13 }), 'SOLD_OUT');
  const ok = await order('chi', { date: TOMORROW, dishId: 4, note: 'Ít bánh phở' });
  assert.equal(ok.status, 201);
  assert.deepEqual([ok.body.status, ok.body.code, ok.body.canModify], ['placed', 'LH-0013', true]);
  assert.match(ok.body.pickupCode, /^LHP-[0-9A-F]{12}$/);
});

test('Idempotency-Key gửi lại không tạo suất trùng', async () => {
  const headers = { 'Idempotency-Key': randomUUID() };
  const first = await order('chi', { date: TOMORROW, dishId: 2 }, headers);
  const again = await order('chi', { date: TOMORROW, dishId: 2 }, headers);
  assert.equal(first.status, 201);
  assert.equal(again.status, 200);
  assert.equal(again.body.id, first.body.id);
  assert.equal((await srv.api(`/orders?date=${TOMORROW}`, { token: tokens.hoa })).body.total, 3);
  assert.equal((await order('chi', { date: TOMORROW, dishId: 2 }, { 'Idempotency-Key': randomUUID() })).body.error.code, 'ALREADY_ORDERED');
});

test('đổi món, đổi ghi chú, hủy trước giờ chốt; hủy rồi đặt lại được', async () => {
  const changed = await srv.api('/orders/12', { method: 'PATCH', token: tokens.an, body: { dishId: 12, note: '  ' } });
  assert.deepEqual([changed.body.dishId, changed.body.note], [12, null]);
  assert.equal((await srv.api('/orders/12', { method: 'PATCH', token: tokens.an, body: { dishId: 13 } })).body.error.code, 'SOLD_OUT');
  assert.equal((await srv.api('/orders/12', { method: 'PATCH', token: tokens.an, body: { dishId: 7 } })).status, 400);
  assert.equal((await srv.api('/orders/8', { method: 'PATCH', token: tokens.an, body: { note: 'x' } })).status, 404);
  assert.equal((await srv.api('/orders/12', { method: 'PATCH', token: tokens.hoa, body: { note: 'x' } })).status, 403);
  assert.equal((await srv.api('/orders/12/cancel', { method: 'POST', token: tokens.an })).body.status, 'cancelled');
  assert.equal((await srv.api('/orders/12/cancel', { method: 'POST', token: tokens.an })).body.error.code, 'INVALID_TRANSITION');
  assert.equal((await order('an', { date: TOMORROW, dishId: 2 })).status, 201);
});

test('quá giờ chốt thì không sửa, không hủy được (409 ORDER_CLOSED)', async () => {
  assert.equal((await srv.api('/orders/7', { method: 'PATCH', token: tokens.binh, body: { note: 'x' } })).body.error.code, 'ORDER_CLOSED');
  assert.equal((await srv.api('/orders/7/cancel', { method: 'POST', token: tokens.binh })).body.error.code, 'ORDER_CLOSED');
  assert.equal((await srv.api('/orders/4/cancel', { method: 'POST', token: tokens.an })).body.error.code, 'INVALID_TRANSITION');
});

test('hạn mức tháng: dùng hết thì 409 QUOTA_EXCEEDED, hủy suất thì trả lại hạn mức', async () => {
  const open = [TOMORROW, IN2, IN3];
  const pair = open.flatMap((a, i) => open.slice(i + 1).map((b) => [a, b])).find(([a, b]) => a.slice(0, 7) === b.slice(0, 7));
  const dishOf = { [TOMORROW]: 2, [IN2]: 7, [IN3]: 1 };
  const first = await order('dung', { date: pair[0], dishId: dishOf[pair[0]] });
  assert.equal(first.status, 201);
  const quota = (await srv.api(`/me/quota?month=${pair[0].slice(0, 7)}`, { token: tokens.dung })).body;
  assert.deepEqual([quota.limit, quota.used, quota.remaining], [1, 1, 0]);
  assert.equal((await order('dung', { date: pair[1], dishId: dishOf[pair[1]] })).body.error.code, 'QUOTA_EXCEEDED');
  await srv.api(`/orders/${first.body.id}/cancel`, { method: 'POST', token: tokens.dung });
  assert.equal((await order('dung', { date: pair[1], dishId: dishOf[pair[1]] })).status, 201);
  assert.equal((await srv.api('/me/quota?month=2026-13', { token: tokens.dung })).status, 400);
});

test('đánh giá món sau khi nhận: 1 lần, 1–5 sao, chỉ người đặt', async () => {
  const rate = (who, id, body) => srv.api(`/orders/${id}/rating`, { method: 'POST', token: tokens[who], body });
  assert.equal((await rate('an', 12, { stars: 5 })).body.error.code, 'INVALID_TRANSITION');
  assert.equal((await rate('binh', 3, { stars: 5 })).status, 404);
  assert.ok((await rate('an', 3, { stars: 6, comment: 'x'.repeat(301) })).body.error.fields.comment);
  const rated = await rate('an', 3, { stars: 2, comment: 'Mì hơi nguội' });
  assert.deepEqual([rated.status, rated.body.rating, rated.body.ratingComment], [200, 2, 'Mì hơi nguội']);
  assert.equal((await rate('an', 3, { stars: 4 })).body.error.code, 'ALREADY_RATED');
  const dish = (await srv.api('/dishes/6', { token: tokens.chi })).body;
  assert.deepEqual([dish.avgRating, dish.ratingCount, dish.reviews[0].comment], [2, 1, 'Mì hơi nguội']);
});

test('danh sách suất lọc theo trạng thái, ngày, tìm không dấu; đánh dấu suất bỏ lỡ', async () => {
  const missed = (await srv.api('/orders?missed=true', { token: tokens.hai })).body;
  assert.deepEqual(missed.items.map((o) => o.id), [6]);
  assert.equal(missed.items[0].isMissed, true);
  const found = (await srv.api('/orders?q=bun bo hue', { token: tokens.hoa })).body;
  assert.deepEqual(found.items.map((o) => o.code), ['LH-0004']);
  const placed = (await srv.api(`/orders?status=placed,ready&date=${TODAY}`, { token: tokens.hoa })).body;
  assert.deepEqual(placed.items.map((o) => o.id).sort((a, b) => a - b), [4, 7]);
  const oldest = (await srv.api('/orders?sort=oldest&pageSize=1', { token: tokens.an })).body.items[0];
  assert.equal(oldest.id, 1);
});
