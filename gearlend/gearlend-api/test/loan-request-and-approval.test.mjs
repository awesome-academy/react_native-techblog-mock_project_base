import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, useTestServer } from './helpers/test-server-and-api-client.mjs';

const t = useTestServer();
const request = (who, deviceId, start, end, extra = {}) =>
  t.post(who, '/loans', { deviceId, startDate: addDays(t.today, start), endDate: addDays(t.today, end), purpose: 'Test app trên máy thật', ...extra });
const ids = async (who, query = '') => (await t.as(who, `/loans?pageSize=50${query}`)).body.items.map((l) => l.id).sort((a, b) => a - b);

test('tạo phiếu sai dữ liệu trả 400 kèm lỗi theo từng trường', async () => {
  const empty = await t.post('an', '/loans', {});
  assert.equal(empty.status, 400);
  assert.deepEqual(Object.keys(empty.body.error.fields).sort(), ['deviceId', 'endDate', 'purpose', 'startDate']);
  const past = await request('an', 6, -1, 2);
  assert.match(past.body.error.fields.startDate, /trước hôm nay/);
  const tooLong = await request('an', 7, 1, 4);
  assert.equal(tooLong.status, 400);
  assert.match(tooLong.body.error.fields.endDate, /tối đa 3 ngày/);
  assert.ok((await request('an', 6, 61, 62)).body.error.fields.startDate);
  assert.ok((await request('an', 6, 3, 2)).body.error.fields.endDate);
  assert.ok((await t.post('an', '/loans', { deviceId: 6, startDate: '2026-02-30', endDate: 'mai', purpose: 'ok ok' })).body.error.fields.startDate);
});

test('trùng lịch với phiếu đang chờ, đã duyệt hoặc đang mượn trả 409 DATE_CONFLICT', async () => {
  const overlapBorrowed = await request('an', 9, 3, 4);
  assert.equal(overlapBorrowed.status, 409);
  assert.equal(overlapBorrowed.body.error.code, 'DATE_CONFLICT');
  assert.equal((await request('binh', 4, 14, 20)).body.error.code, 'DATE_CONFLICT');
  const free = await request('an', 9, 4, 5);
  assert.equal(free.status, 201);
  assert.equal(free.body.status, 'pending');
  assert.equal(free.body.code, 'LN-0012');
  assert.equal(free.body.durationDays, 2);
});

test('thiết bị bảo trì không cho mượn; mỗi người tối đa 3 phiếu mở; IT không tạo phiếu', async () => {
  assert.equal((await request('an', 3, 1, 2)).body.error.code, 'DEVICE_UNAVAILABLE');
  assert.equal((await request('an', 6, 1, 2)).status, 201);
  const limit = await request('an', 5, 1, 2);
  assert.equal(limit.status, 409);
  assert.equal(limit.body.error.code, 'LOAN_LIMIT');
  assert.equal((await request('hieu', 5, 1, 2)).status, 403);
});

test('quyền duyệt: chỉ trưởng nhóm của người mượn; người ngoài nhóm không thấy phiếu', async () => {
  assert.equal((await t.post('an', '/loans/3/approve')).status, 403);
  assert.equal((await t.post('hieu', '/loans/3/approve')).status, 403);
  assert.equal((await t.post('giang', '/loans/3/approve')).status, 404);
  const approved = await t.post('duc', '/loans/3/approve', { note: 'Nhớ trả đúng hạn' });
  assert.equal(approved.status, 200);
  assert.equal(approved.body.status, 'approved');
  assert.equal(approved.body.approver.name, 'Phạm Văn Đức');
  assert.deepEqual(approved.body.history.map((h) => h.action), ['created', 'approved']);
  const again = await t.post('duc', '/loans/3/approve');
  assert.equal(again.status, 409);
  assert.equal(again.body.error.code, 'INVALID_TRANSITION');
  const anNotes = (await t.as('an', '/notifications?unread=true')).body.items;
  assert.ok(anNotes.some((n) => n.loanId === 3 && n.type === 'loan_approved'));
  const itNotes = (await t.as('hieu', '/notifications?unread=true')).body.items;
  assert.ok(itNotes.some((n) => n.loanId === 3 && n.type === 'loan_approved'));
});

test('từ chối phải có lý do; trưởng nhóm tự mượn thì phiếu tự duyệt', async () => {
  const noReason = await t.post('giang', '/loans/4/reject', {});
  assert.equal(noReason.status, 400);
  assert.ok(noReason.body.error.fields.reason);
  const rejected = await t.post('giang', '/loans/4/reject', { reason: 'Phòng họp lớn đã có máy chiếu' });
  assert.equal(rejected.body.status, 'rejected');
  assert.equal(rejected.body.rejectReason, 'Phòng họp lớn đã có máy chiếu');
  assert.ok((await t.as('chi', '/notifications')).body.items.some((n) => n.loanId === 4 && n.type === 'loan_rejected'));
  const own = await request('duc', 5, 1, 2);
  assert.equal(own.status, 201);
  assert.equal(own.body.status, 'approved');
  assert.deepEqual(own.body.history.map((h) => h.action), ['created', 'approved']);
});

test('mỗi vai chỉ thấy phiếu được phép; lọc, tìm không dấu và phân trang', async () => {
  assert.deepEqual(await ids('an'), [1, 3, 7, 8]);
  assert.deepEqual(await ids('duc'), [1, 2, 3, 5, 7, 8, 10]);
  assert.deepEqual(await ids('duc', '&mine=true'), [10]);
  assert.equal((await ids('hieu')).length, 11);
  assert.equal((await t.as('chi', '/loans/1')).status, 404);
  assert.deepEqual(await ids('hieu', '&status=pending,approved'), [3, 4, 5, 10]);
  assert.deepEqual(await ids('hieu', '&q=man hinh phu'), [3, 8]);
  assert.deepEqual(await ids('hieu', '&deviceId=9'), [2, 10, 11]);
  const page = (await t.as('hieu', '/loans?pageSize=4&page=3&sort=oldest')).body;
  assert.deepEqual([page.total, page.totalPages, page.items.length], [11, 3, 3]);
  assert.equal((await t.as('hieu', '/loans?from=2026-01-01')).status, 400);
});

test('Idempotency-Key gửi lại không tạo phiếu trùng', async () => {
  const key = `retry-${Date.now()}`;
  const first = await request('an', 6, 1, 3, {});
  assert.equal(first.status, 201);
  const opts = { deviceId: 5, startDate: addDays(t.today, 1), endDate: addDays(t.today, 2), purpose: 'Màn hình phụ' };
  const a = await t.post('binh', '/loans', opts, { 'Idempotency-Key': key });
  const b = await t.post('binh', '/loans', opts, { 'Idempotency-Key': key });
  assert.equal(a.status, 201);
  assert.equal(b.status, 200);
  assert.equal(b.body.id, a.body.id);
  assert.equal((await t.as('hieu', '/loans')).body.total, 13);
});

test('hủy phiếu: người mượn hủy khi chờ duyệt hoặc đã duyệt; IT hủy phiếu đã duyệt phải ghi lý do', async () => {
  assert.equal((await t.post('binh', '/loans/3/cancel')).status, 404);
  assert.equal((await t.post('an', '/loans/3/cancel')).body.status, 'cancelled');
  assert.equal((await t.post('hieu', '/loans/4/cancel', { reason: 'Không đến nhận' })).status, 409);
  assert.equal((await t.post('hieu', '/loans/5/cancel', {})).status, 400);
  const byIt = await t.post('hieu', '/loans/5/cancel', { reason: 'Không đến nhận máy' });
  assert.equal(byIt.body.status, 'cancelled');
  assert.equal(byIt.body.cancelReason, 'Không đến nhận máy');
  assert.equal((await t.post('an', '/loans/1/cancel')).body.error.code, 'INVALID_TRANSITION');
});
