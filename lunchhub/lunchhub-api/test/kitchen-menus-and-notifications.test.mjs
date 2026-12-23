import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { localDate, startTestServer } from './support/start-test-server.mjs';

let srv;
let tokens;
const [YESTERDAY, TODAY, TOMORROW, IN6] = [-1, 0, 1, 6].map(localDate);

before(async () => {
  srv = await startTestServer();
});
beforeEach(async () => {
  tokens = await srv.resetAndLogin();
});
after(() => srv.stop());

test('bếp xem tổng hợp theo món của hôm nay, kèm ghi chú', async () => {
  const summary = (await srv.api('/kitchen/summary', { token: tokens.hoa })).body;
  assert.equal(summary.date, TODAY);
  assert.deepEqual(summary.totals, { orders: 3, placed: 1, ready: 1, pickedUp: 1 });
  const bunBo = summary.dishes.find((d) => d.dishId === 3);
  assert.deepEqual([bunBo.ordered, bunBo.ready, bunBo.notes[0].note], [1, 1, 'Ít hành']);
  assert.equal((await srv.api('/kitchen/summary?date=hom-nay', { token: tokens.hai })).status, 400);
});

test('bếp báo sẵn sàng: chỉ suất hôm nay ở trạng thái placed; người đặt nhận thông báo', async () => {
  const ready = await srv.api('/orders/7/ready', { method: 'POST', token: tokens.khoa });
  assert.equal(ready.body.status, 'ready');
  assert.equal((await srv.api('/orders/7/ready', { method: 'POST', token: tokens.khoa })).body.error.code, 'INVALID_TRANSITION');
  assert.equal((await srv.api('/orders/8/ready', { method: 'POST', token: tokens.khoa })).body.error.code, 'WRONG_DAY');
  assert.equal((await srv.api('/orders/999/ready', { method: 'POST', token: tokens.khoa })).status, 404);
  const inbox = (await srv.api('/notifications?unread=true', { token: tokens.binh })).body;
  assert.ok(inbox.items.some((n) => n.type === 'order_ready' && n.orderId === 7));
});

test('bếp báo sẵn sàng hàng loạt theo món', async () => {
  assert.equal((await srv.api('/kitchen/mark-ready', { method: 'POST', token: tokens.hoa, body: { dishId: 'x' } })).status, 400);
  assert.equal((await srv.api('/kitchen/mark-ready', { method: 'POST', token: tokens.hoa, body: { dishId: 1 } })).body.updated, 0);
  const all = (await srv.api('/kitchen/mark-ready', { method: 'POST', token: tokens.hoa, body: {} })).body;
  assert.deepEqual([all.updated, all.orderIds], [1, [7]]);
});

test('nhận suất bằng mã QR: đúng ngày, không nhận hai lần', async () => {
  const code = (await srv.api('/orders/4', { token: tokens.an })).body.pickupCode;
  const pickup = (body) => srv.api('/pickups', { method: 'POST', token: tokens.hoa, body });
  const done = await pickup({ code });
  assert.deepEqual([done.status, done.body.status, done.body.id], [200, 'picked_up', 4]);
  assert.ok(done.body.pickedUpAt);
  assert.equal((await pickup({ code })).body.error.code, 'ALREADY_PICKED_UP');
  assert.equal((await pickup({ code: 'LHP-000000000000' })).status, 404);
  assert.ok((await pickup({ code: '  ' })).body.error.fields.code);
  const tomorrowCode = (await srv.api('/orders/12', { token: tokens.an })).body.pickupCode;
  assert.equal((await pickup({ code: tomorrowCode })).body.error.code, 'WRONG_DAY');
  const placedCode = (await srv.api('/orders/7', { token: tokens.binh })).body.pickupCode;
  assert.equal((await pickup({ code: placedCode })).body.status, 'picked_up');
});

test('admin soạn thực đơn nháp rồi công bố; nhân viên nhận thông báo', async () => {
  const draft = await srv.api(`/menus/${IN6}`, { method: 'PUT', token: tokens.hai, body: { items: [{ dishId: 1, stock: 20 }, { dishId: 5, stock: 10 }] } });
  assert.deepEqual([draft.status, draft.body.status], [201, 'draft']);
  assert.equal((await srv.api(`/menus/${IN6}`, { token: tokens.an })).status, 404);
  const published = await srv.api(`/menus/${IN6}/publish`, { method: 'POST', token: tokens.hai });
  assert.equal(published.body.status, 'published');
  assert.equal((await srv.api(`/menus/${IN6}/publish`, { method: 'POST', token: tokens.hai })).body.error.code, 'INVALID_TRANSITION');
  assert.equal((await srv.api(`/menus/${IN6}`, { token: tokens.an })).body.items.length, 2);
  const inbox = (await srv.api('/notifications', { token: tokens.chi })).body;
  assert.ok(inbox.items.some((n) => n.type === 'menu_published' && n.date === IN6));
});

test('sửa thực đơn: kiểm tra dữ liệu, khóa ngày đã qua, giữ món đã có người đặt', async () => {
  const put = (date, items) => srv.api(`/menus/${date}`, { method: 'PUT', token: tokens.hai, body: { items } });
  assert.equal((await put(YESTERDAY, [{ dishId: 1, stock: 5 }])).body.error.code, 'MENU_LOCKED');
  assert.ok((await put(IN6, [])).body.error.fields.items);
  assert.ok((await put(IN6, [{ dishId: 99, stock: 5 }])).body.error.fields.items);
  assert.ok((await put(IN6, [{ dishId: 1, stock: 5 }, { dishId: 1, stock: 6 }])).body.error.fields.items);
  assert.equal((await put(TOMORROW, [{ dishId: 2, stock: 30 }, { dishId: 4, stock: 25 }])).status, 400);
  assert.equal((await put(TOMORROW, [{ dishId: 2, stock: 30 }, { dishId: 4, stock: 25 }, { dishId: 12, stock: 20 }, { dishId: 13, stock: 0 }])).status, 400);
  const raised = await put(TOMORROW, [{ dishId: 2, stock: 30 }, { dishId: 4, stock: 25 }, { dishId: 12, stock: 20 }, { dishId: 13, stock: 5 }]);
  assert.equal(raised.body.items.find((i) => i.dishId === 13).remaining, 4);
});

test('món ăn: lọc theo tag và tránh chất gây dị ứng; admin thêm món có kiểm tra, gắn ảnh tải lên', async () => {
  const veg = (await srv.api('/dishes?tag=chay', { token: tokens.an })).body.items.map((d) => d.id);
  assert.deepEqual(veg, [5, 12]);
  const safe = (await srv.api('/dishes?excludeAllergens=hai-san,dau-nanh&pageSize=50', { token: tokens.an })).body.items;
  assert.ok(safe.every((d) => !d.allergens.includes('hai-san') && !d.allergens.includes('dau-nanh')));
  assert.deepEqual((await srv.api('/dishes?pageSize=5&page=3', { token: tokens.an })).body.items.length, 3);
  const bad = await srv.api('/dishes', { method: 'POST', token: tokens.hai, body: { name: 'A', tags: ['ngot'], allergens: 'sua', calories: -1 } });
  assert.deepEqual(Object.keys(bad.body.error.fields).sort(), ['allergens', 'calories', 'name', 'tags']);
  const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const form = new FormData();
  form.append('file', new Blob([png], { type: 'image/png' }), 'mon.png');
  const upload = await srv.api('/uploads', { method: 'POST', token: tokens.hai, body: form });
  assert.equal(upload.status, 201);
  const dish = await srv.api('/dishes', { method: 'POST', token: tokens.hai, body: { name: 'Canh chua cá lóc', tags: ['mon-nuoc'], allergens: ['hai-san'], photoUrl: upload.body.url } });
  assert.equal(dish.status, 201);
  assert.ok(dish.body.photoUrl.endsWith(upload.body.path));
  assert.equal((await fetch(dish.body.photoUrl)).headers.get('content-type'), 'image/png');
  assert.equal((await fetch(`${srv.base}/uploads/dish-1.png`)).status, 200);
  assert.equal((await srv.api('/uploads', { method: 'POST', token: tokens.hai, body: png, headers: { 'Content-Type': 'text/plain' } })).status, 415);
});

test('thông báo: số chưa đọc, đọc một, đọc hết, lọc theo since', async () => {
  const first = (await srv.api('/notifications', { token: tokens.an })).body;
  assert.equal(first.unreadCount, 1);
  const unreadId = first.items.find((n) => !n.read).id;
  assert.equal((await srv.api(`/notifications/${unreadId}/read`, { method: 'POST', token: tokens.an })).body.read, true);
  assert.equal((await srv.api(`/notifications/${unreadId}/read`, { method: 'POST', token: tokens.binh })).status, 404);
  const since = new Date().toISOString();
  assert.equal((await srv.api(`/notifications?since=${since}`, { token: tokens.an })).body.total, 0);
  assert.equal((await srv.api('/notifications/read-all', { method: 'POST', token: tokens.binh })).status, 204);
  assert.equal((await srv.api('/notifications', { token: tokens.binh })).body.unreadCount, 0);
});

test('thống kê tháng cho admin và cấu hình chung', async () => {
  const stats = (await srv.api('/stats/summary', { token: tokens.hai })).body;
  assert.equal(stats.month, TODAY.slice(0, 7));
  assert.deepEqual(Object.keys(stats.byStatus), ['placed', 'ready', 'picked_up', 'cancelled']);
  assert.ok(stats.totalOrders >= 3);
  assert.equal(stats.quota.employees, 4);
  assert.equal((await srv.api('/stats/summary?month=12-2026', { token: tokens.hai })).status, 400);
  const settings = (await srv.api('/settings', { token: tokens.an })).body;
  assert.deepEqual([settings.today, settings.orderCutoff, settings.tags.length], [TODAY, '00:00', 4]);
});
