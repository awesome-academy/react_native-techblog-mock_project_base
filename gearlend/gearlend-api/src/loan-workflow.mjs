import { LOAN_RULES } from './config.mjs';
import { db, nowIso, saveDb } from './data-store.mjs';
import { addDays, isDateStr, todayStr } from './date-utils.mjs';
import { fail, failIfFields, parsePhotos } from './http-kit.mjs';
import { borrowedLoanOf, CONDITION_LABEL, CONDITIONS, findConflict, isOverdue } from './loan-status.mjs';
import { textField } from './loan-validation-and-view.mjs';
import { deviceName, idsByRole, notify, teamManagerIds } from './notifications-and-reminders.mjs';

const deviceOf = (loan) => db.devices.find((d) => d.id === loan.deviceId);
const borrowerOf = (loan) => db.users.find((u) => u.id === loan.borrowerId);
const expectStatus = (loan, allowed, action) => {
  if (!allowed.includes(loan.status)) fail(409, 'INVALID_TRANSITION', `Không thể ${action} phiếu đang ở trạng thái ${loan.status}`);
};

export function record(loan, actor, action, fromStatus, note) {
  loan.updatedAt = nowIso();
  loan.history.push({ at: loan.updatedAt, actorId: actor.id, action, fromStatus, toStatus: loan.status, note: note || null });
}

function photosField(fields, body, key) {
  const photos = parsePhotos(body[key], LOAN_RULES.photosMin, LOAN_RULES.photosMax);
  if (!photos) fields[key] = `Cần ${LOAN_RULES.photosMin}–${LOAN_RULES.photosMax} ảnh tình trạng thiết bị lấy từ POST /uploads`;
  return photos;
}

function assetCodeField(fields, body, loan) {
  const code = String(body.assetCode ?? '').trim();
  if (!code) fields.assetCode = 'Quét hoặc nhập mã tài sản dán trên thiết bị';
  else if (code !== deviceOf(loan).assetCode) fields.assetCode = `Mã ${code} không khớp thiết bị của phiếu ${loan.code}`;
}

function requireTeamManager(loan, user) {
  if (user.role !== 'manager' || borrowerOf(loan).team !== user.team)
    fail(403, 'FORBIDDEN', 'Chỉ trưởng nhóm của người mượn mới được duyệt hoặc từ chối');
}

export function approveLoan(loan, user, body) {
  requireTeamManager(loan, user);
  expectStatus(loan, ['pending'], 'duyệt');
  if (loan.endDate < todayStr()) fail(409, 'INVALID_TRANSITION', 'Phiếu đã qua ngày kết thúc, hãy từ chối để người mượn tạo phiếu mới');
  if (deviceOf(loan).status !== 'active') fail(409, 'DEVICE_UNAVAILABLE', 'Thiết bị đang bảo trì hoặc đã thanh lý');
  const fields = {};
  const note = textField(fields, body, 'note', 0, LOAN_RULES.noteMax, 'Ghi chú');
  failIfFields(fields);
  markApproved(loan, user, note);
  saveDb();
}

export function markApproved(loan, approver, note) {
  loan.status = 'approved';
  loan.approverId = approver.id;
  loan.decidedAt = nowIso();
  record(loan, approver, 'approved', 'pending', note);
  notify([loan.borrowerId], loan, 'loan_approved', `${loan.code} đã được duyệt, nhận ${deviceName(loan)} ở phòng IT từ ngày ${loan.startDate}`, approver.id);
  notify(idsByRole('it_staff'), loan, 'loan_approved', `${loan.code} đã duyệt: chuẩn bị ${deviceName(loan)} cho ${borrowerOf(loan).name} (từ ${loan.startDate})`);
}

export function rejectLoan(loan, user, body) {
  requireTeamManager(loan, user);
  expectStatus(loan, ['pending'], 'từ chối');
  const fields = {};
  const reason = textField(fields, body, 'reason', 5, LOAN_RULES.noteMax, 'Lý do từ chối');
  failIfFields(fields);
  loan.status = 'rejected';
  loan.approverId = user.id;
  loan.decidedAt = nowIso();
  loan.rejectReason = reason;
  record(loan, user, 'rejected', 'pending', reason);
  notify([loan.borrowerId], loan, 'loan_rejected', `${loan.code} bị từ chối: ${reason}`);
  saveDb();
}

export function cancelLoan(loan, user, body) {
  const isBorrower = loan.borrowerId === user.id;
  if (!isBorrower && user.role !== 'it_staff') fail(403, 'FORBIDDEN', 'Chỉ người mượn hoặc IT mới được hủy phiếu');
  expectStatus(loan, isBorrower ? ['pending', 'approved'] : ['approved'], 'hủy');
  const fields = {};
  const reason = textField(fields, body, 'reason', isBorrower ? 0 : 5, LOAN_RULES.noteMax, 'Lý do hủy');
  failIfFields(fields);
  const from = loan.status;
  loan.status = 'cancelled';
  loan.cancelReason = reason;
  record(loan, user, 'cancelled', from, reason);
  const others = [loan.borrowerId, ...teamManagerIds(borrowerOf(loan).team)];
  if (from === 'approved') others.push(...idsByRole('it_staff'));
  notify(others, loan, 'loan_cancelled', `${loan.code} đã bị hủy${reason ? `: ${reason}` : ''}`, user.id);
  saveDb();
}

export function handoverLoan(loan, staff, body) {
  expectStatus(loan, ['approved'], 'bàn giao');
  const fields = {};
  assetCodeField(fields, body, loan);
  const photos = photosField(fields, body, 'photos');
  const note = textField(fields, body, 'note', 0, LOAN_RULES.noteMax, 'Ghi chú');
  failIfFields(fields);
  if (todayStr() < loan.startDate) fail(409, 'TOO_EARLY', `Chỉ bàn giao từ ngày bắt đầu mượn (${loan.startDate})`);
  const device = deviceOf(loan);
  if (device.status !== 'active') fail(409, 'DEVICE_UNAVAILABLE', 'Thiết bị đang bảo trì hoặc đã thanh lý');
  const previous = borrowedLoanOf(device.id);
  if (previous) fail(409, 'DEVICE_UNAVAILABLE', `Thiết bị chưa được trả từ phiếu ${previous.code}`);
  loan.status = 'borrowed';
  loan.handedOverAt = nowIso();
  loan.handedOverById = staff.id;
  loan.handoverPhotos = photos;
  loan.handoverNote = note;
  record(loan, staff, 'handed_over', 'approved', note);
  notify([loan.borrowerId], loan, 'handed_over', `Bạn đã nhận ${device.name} (${loan.code}), hạn trả ${loan.endDate}`);
  saveDb();
}

export function returnLoan(loan, staff, body) {
  expectStatus(loan, ['borrowed'], 'nhận trả');
  const fields = {};
  assetCodeField(fields, body, loan);
  if (!CONDITIONS.includes(body.condition)) fields.condition = `condition chỉ nhận: ${CONDITIONS.join(', ')}`;
  const photos = photosField(fields, body, 'photos');
  const needNote = body.condition === 'damaged' ? 5 : 0;
  const damageNote = textField(fields, body, 'damageNote', needNote, LOAN_RULES.noteMax, 'Mô tả hư hỏng');
  failIfFields(fields);
  const device = deviceOf(loan);
  loan.status = 'returned';
  loan.returnedAt = nowIso();
  loan.returnedById = staff.id;
  loan.returnCondition = body.condition;
  loan.returnPhotos = photos;
  loan.damageNote = damageNote;
  device.condition = body.condition;
  if (body.condition === 'damaged') {
    device.status = 'maintenance';
    device.note = damageNote;
  }
  const note = `Tình trạng: ${CONDITION_LABEL[body.condition]}${damageNote ? `. ${damageNote}` : ''}`;
  record(loan, staff, 'returned', 'borrowed', note);
  notify([loan.borrowerId], loan, 'returned', `IT đã nhận lại ${device.name} (${loan.code}). ${note}`);
  saveDb();
}

export function extendLoan(loan, user, body) {
  if (loan.borrowerId !== user.id) fail(403, 'FORBIDDEN', 'Chỉ người mượn mới được gia hạn');
  expectStatus(loan, ['borrowed'], 'gia hạn');
  if (loan.extensionCount >= 1) fail(409, 'EXTENSION_USED', 'Mỗi phiếu chỉ được gia hạn một lần');
  if (isOverdue(loan)) fail(409, 'LOAN_OVERDUE', 'Phiếu đã quá hạn, hãy trả thiết bị cho IT');
  const fields = {};
  const { newEndDate } = body;
  const maxEnd = addDays(loan.endDate, LOAN_RULES.maxExtensionDays);
  if (!isDateStr(newEndDate)) fields.newEndDate = 'Ngày dạng YYYY-MM-DD';
  else if (newEndDate <= loan.endDate || newEndDate > maxEnd)
    fields.newEndDate = `Ngày trả mới phải sau ${loan.endDate} và không quá ${maxEnd}`;
  const reason = textField(fields, body, 'reason', 5, LOAN_RULES.noteMax, 'Lý do gia hạn');
  failIfFields(fields);
  const conflict = findConflict(loan.deviceId, { startDate: addDays(loan.endDate, 1), endDate: newEndDate }, loan.id);
  if (conflict) fail(409, 'DATE_CONFLICT', `Không gia hạn được: thiết bị đã có lịch mượn từ ${conflict.startDate} đến ${conflict.endDate}`);
  const oldEnd = loan.endDate;
  loan.originalEndDate = oldEnd;
  loan.endDate = newEndDate;
  loan.extensionCount += 1;
  record(loan, user, 'extended', 'borrowed', `Gia hạn từ ${oldEnd} đến ${newEndDate}: ${reason}`);
  notify([...teamManagerIds(user.team), ...idsByRole('it_staff')], loan, 'extended',
    `${user.name} gia hạn ${loan.code} (${deviceName(loan)}) đến ${newEndDate}`, user.id);
  saveDb();
}

export function remindLoan(loan, staff) {
  if (!isOverdue(loan)) fail(409, 'NOT_OVERDUE', 'Chỉ nhắc được phiếu đang mượn đã quá hạn');
  loan.lastRemindedAt = nowIso();
  record(loan, staff, 'reminded', 'borrowed', null);
  notify([loan.borrowerId], loan, 'overdue', `${staff.name} (IT) nhắc bạn trả ${deviceName(loan)} của phiếu ${loan.code}, hạn trả là ${loan.endDate}`);
  saveDb();
}
