import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, useTestServer } from './helpers/test-server-and-api-client.mjs';

const t = useTestServer();
const codes = (res) => res.body.items.map((d) => d.assetCode);

test('danh mục có số ngày mượn tối đa; thiết bị đã thanh lý chỉ IT thấy; phân trang', async () => {
  const categories = (await t.as('an', '/categories')).body.items;
  assert.deepEqual(categories.map((c) => [c.name, c.maxLoanDays]), [['Laptop', 14], ['Màn hình', 30], ['Máy chiếu', 3], ['Điện thoại test', 7]]);
  assert.equal((await t.as('an', '/devices?pageSize=50')).body.total, 12);
  assert.equal((await t.as('hieu', '/devices?pageSize=50')).body.total, 13);
  const page = (await t.as('an', '/devices?pageSize=5&page=3')).body;
  assert.deepEqual([page.items.length, page.page, page.pageSize, page.totalPages], [2, 3, 5, 3]);
});

test('lọc theo tình trạng sẵn sàng, danh mục, tìm không dấu; giá trị lọc sai trả 400', async () => {
  assert.deepEqual(codes(await t.as('an', '/devices?availability=on_loan')), ['GL-LAP-001', 'GL-PHN-001']);
  assert.deepEqual(codes(await t.as('an', '/devices?q=IPHONE')), ['GL-PHN-001', 'GL-PHN-002']);
  assert.equal((await t.as('an', '/devices?categoryId=3')).body.total, 2);
  const onLoan = (await t.as('an', '/devices?availability=on_loan')).body.items[0];
  assert.equal(onLoan.currentLoan.code, 'LN-0001');
  assert.equal(onLoan.currentLoan.isOverdue, true);
  const bad = await t.as('an', '/devices?availability=busy');
  assert.equal(bad.status, 400);
  assert.ok(bad.body.error.fields.availability);
});

test('lọc thiết bị còn trống trong khoảng ngày; khoảng ngày sai trả 400 theo trường', async () => {
  const from = addDays(t.today, 2);
  const to = addDays(t.today, 3);
  assert.deepEqual(codes(await t.as('an', `/devices?categoryId=4&from=${from}&to=${to}`)), ['GL-PHN-002', 'GL-PHN-004']);
  const bad = await t.as('an', `/devices?from=${to}&to=${from}`);
  assert.equal(bad.status, 400);
  assert.ok(bad.body.error.fields.to);
});

test('quét mã QR tài sản trả thiết bị kèm lịch đặt sắp tới; mã lạ trả 404', async () => {
  const device = (await t.as('an', '/devices/by-code/gl-phn-001')).body;
  assert.equal(device.name, 'iPhone 15');
  assert.equal(device.availability, 'on_loan');
  assert.deepEqual(device.bookings.map((b) => b.code), ['LN-0002', 'LN-0010']);
  assert.equal(device.loanCount, 2);
  assert.equal(device.specs['Hệ điều hành'], 'iOS 18');
  assert.equal((await t.as('an', '/devices/by-code/XYZ-1')).status, 404);
  assert.equal((await t.as('an', '/devices/999')).status, 404);
});

test('IT cập nhật tình trạng thiết bị; không chuyển bảo trì khi đang cho mượn', async () => {
  assert.equal((await t.as('an', '/devices/5', { method: 'PATCH', body: { status: 'maintenance' } })).status, 403);
  const onLoan = await t.as('hieu', '/devices/1', { method: 'PATCH', body: { status: 'maintenance' } });
  assert.equal(onLoan.status, 409);
  assert.equal(onLoan.body.error.code, 'DEVICE_ON_LOAN');
  const bad = await t.as('hieu', '/devices/5', { method: 'PATCH', body: { status: 'broken', condition: 'new' } });
  assert.deepEqual(Object.keys(bad.body.error.fields).sort(), ['condition', 'status']);
  const done = await t.as('hieu', '/devices/5', { method: 'PATCH', body: { status: 'maintenance', note: 'Vệ sinh màn hình' } });
  assert.equal(done.body.availability, 'maintenance');
  assert.equal(done.body.note, 'Vệ sinh màn hình');
});
