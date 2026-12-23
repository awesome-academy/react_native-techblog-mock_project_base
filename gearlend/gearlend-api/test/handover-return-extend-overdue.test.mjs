import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, useTestServer } from './helpers/test-server-and-api-client.mjs';

const t = useTestServer();
const photos = async () => [(await t.uploadPhoto('hieu')).url];
const types = async (who, loanId) => (await t.as(who, '/notifications?pageSize=50')).body.items.filter((n) => n.loanId === loanId).map((n) => n.type);

test('bàn giao: chỉ IT, phải quét đúng mã tài sản và chụp 1–3 ảnh tình trạng', async () => {
  assert.equal((await t.post('binh', '/loans/5/handover', { assetCode: 'GL-PHN-003' })).status, 403);
  const bad = await t.post('hieu', '/loans/5/handover', { assetCode: 'GL-PHN-001', photos: [] });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(bad.body.error.fields).sort(), ['assetCode', 'photos']);
  const done = await t.post('hieu', '/loans/5/handover', { assetCode: 'GL-PHN-003', photos: await photos(), note: 'Kèm cáp sạc' });
  assert.equal(done.status, 200);
  assert.equal(done.body.status, 'borrowed');
  assert.equal(done.body.handedOverBy.name, 'Vũ Quang Hiếu');
  assert.ok(done.body.handoverPhotos[0].startsWith('http'));
  assert.equal(done.body.device.availability, 'on_loan');
  assert.ok((await types('binh', 5)).includes('handed_over'));
  assert.equal((await t.post('hieu', '/loans/5/handover', { assetCode: 'GL-PHN-003', photos: await photos() })).body.error.code, 'INVALID_TRANSITION');
});

test('bàn giao trước ngày bắt đầu trả 409 TOO_EARLY; người trước chưa trả thì 409 DEVICE_UNAVAILABLE', async () => {
  const early = await t.post('hieu', '/loans/10/handover', { assetCode: 'GL-PHN-001', photos: await photos() });
  assert.equal(early.body.error.code, 'TOO_EARLY');
  const loan = (await t.post('binh', '/loans', { deviceId: 1, startDate: t.today, endDate: addDays(t.today, 1), purpose: 'Build bản iOS' })).body;
  assert.equal((await t.post('duc', `/loans/${loan.id}/approve`)).body.status, 'approved');
  const blocked = await t.post('hieu', `/loans/${loan.id}/handover`, { assetCode: 'GL-LAP-001', photos: await photos() });
  assert.equal(blocked.status, 409);
  assert.equal(blocked.body.error.code, 'DEVICE_UNAVAILABLE');
  assert.match(blocked.body.error.message, /LN-0001/);
});

test('nhận trả: đúng mã tài sản, hư hỏng phải mô tả; thiết bị hỏng chuyển bảo trì', async () => {
  const bad = await t.post('khanh', '/loans/1/return', { assetCode: 'GL-LAP-002', condition: 'damaged', photos: await photos() });
  assert.deepEqual(Object.keys(bad.body.error.fields).sort(), ['assetCode', 'damageNote']);
  assert.ok((await t.post('khanh', '/loans/1/return', { assetCode: 'GL-LAP-001', condition: 'broken', photos: await photos() })).body.error.fields.condition);
  const done = await t.post('khanh', '/loans/1/return', { assetCode: 'GL-LAP-001', condition: 'damaged', damageNote: 'Màn hình bị nứt góc', photos: await photos() });
  assert.equal(done.body.status, 'returned');
  assert.equal(done.body.returnedLate, true);
  assert.equal(done.body.returnCondition, 'damaged');
  assert.equal(done.body.device.availability, 'maintenance');
  const device = (await t.as('an', '/devices/1')).body;
  assert.deepEqual([device.condition, device.note], ['damaged', 'Màn hình bị nứt góc']);
  assert.equal((await t.post('binh', '/loans', { deviceId: 1, startDate: t.today, endDate: t.today, purpose: 'Build bản iOS' })).body.error.code, 'DEVICE_UNAVAILABLE');
  const good = await t.post('khanh', '/loans/2/return', { assetCode: 'GL-PHN-001', condition: 'good', photos: await photos() });
  assert.equal(good.body.returnedLate, false);
  assert.equal(good.body.device.availability, 'available');
  assert.equal((await t.post('khanh', '/loans/2/return', { assetCode: 'GL-PHN-001', condition: 'good', photos: await photos() })).status, 409);
});

test('gia hạn: chỉ người mượn, một lần, tối đa 7 ngày, không trùng lịch người sau', async () => {
  assert.equal((await t.post('an', '/loans/2/extend', {})).status, 404);
  assert.equal((await t.post('duc', '/loans/2/extend', {})).status, 403);
  const tooFar = await t.post('binh', '/loans/2/extend', { newEndDate: addDays(t.today, 11), reason: 'Còn test thêm' });
  assert.equal(tooFar.status, 400);
  assert.ok(tooFar.body.error.fields.newEndDate);
  assert.ok((await t.post('binh', '/loans/2/extend', { newEndDate: addDays(t.today, 5) })).body.error.fields.reason);
  const clash = await t.post('binh', '/loans/2/extend', { newEndDate: addDays(t.today, 8), reason: 'Còn test thêm' });
  assert.equal(clash.body.error.code, 'DATE_CONFLICT');
  const ok = await t.post('binh', '/loans/2/extend', { newEndDate: addDays(t.today, 7), reason: 'Khách đổi lịch nghiệm thu' });
  assert.equal(ok.status, 200);
  assert.deepEqual([ok.body.endDate, ok.body.originalEndDate, ok.body.extensionCount, ok.body.canExtend], [addDays(t.today, 7), addDays(t.today, 3), 1, false]);
  assert.equal(ok.body.history.at(-1).action, 'extended');
  assert.equal((await t.post('binh', '/loans/2/extend', { newEndDate: addDays(t.today, 7), reason: 'Thêm lần nữa' })).body.error.code, 'EXTENSION_USED');
  assert.ok((await types('duc', 2)).includes('extended'));
  assert.ok((await types('hieu', 2)).includes('extended'));
  assert.equal((await t.post('binh', '/loans/5/extend', { newEndDate: addDays(t.today, 6), reason: 'Còn test thêm' })).body.error.code, 'INVALID_TRANSITION');
});

test('quá hạn: đánh dấu, lọc, không cho gia hạn, nhắc tự động không trùng, IT nhắc thủ công', async () => {
  const loan = (await t.as('an', '/loans/1')).body;
  assert.deepEqual([loan.isOverdue, loan.overdueDays, loan.canExtend], [true, 3, false]);
  assert.deepEqual((await t.as('hieu', '/loans?overdue=true')).body.items.map((l) => l.code), ['LN-0001']);
  assert.equal((await t.post('an', '/loans/1/extend', { newEndDate: t.today, reason: 'Xin thêm' })).body.error.code, 'LOAN_OVERDUE');
  assert.deepEqual(await types('an', 1), ['overdue']);
  assert.deepEqual(await types('an', 1), ['overdue']);
  assert.ok((await types('hieu', 1)).includes('overdue'));
  assert.equal((await t.post('an', '/loans/1/remind')).status, 403);
  assert.equal((await t.post('hieu', '/loans/2/remind')).body.error.code, 'NOT_OVERDUE');
  const reminded = await t.post('hieu', '/loans/1/remind');
  assert.ok(reminded.body.lastRemindedAt);
  assert.deepEqual(await types('an', 1), ['overdue', 'overdue']);
});

test('sắp đến hạn trả thì người mượn nhận thông báo due_soon', async () => {
  const loan = (await t.post('duc', '/loans', { deviceId: 12, startDate: t.today, endDate: addDays(t.today, 1), purpose: 'Test Android 13' })).body;
  assert.equal(loan.status, 'approved');
  await t.post('hieu', `/loans/${loan.id}/handover`, { assetCode: 'GL-PHN-004', photos: await photos() });
  assert.ok((await types('duc', loan.id)).includes('due_soon'));
});
