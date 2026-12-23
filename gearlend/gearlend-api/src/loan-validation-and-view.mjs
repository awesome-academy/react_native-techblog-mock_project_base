import { publicUser } from './auth-tokens.mjs';
import { LOAN_RULES } from './config.mjs';
import { db } from './data-store.mjs';
import { addDays, isDateStr, rangesOverlap, todayStr } from './date-utils.mjs';
import { fail, failIfFields, foldText } from './http-kit.mjs';
import {
  availabilityOf, durationDays, findConflict, isOverdue, openLoanCount, overdueDays,
} from './loan-status.mjs';

export function canView(user, loan) {
  if (user.role === 'it_staff' || loan.borrowerId === user.id) return true;
  const borrower = db.users.find((u) => u.id === loan.borrowerId);
  return user.role === 'manager' && borrower?.team === user.team;
}

export function findLoanFor(user, id) {
  const loan = db.loans.find((l) => l.id === Number(id));
  if (!loan || !canView(user, loan)) fail(404, 'NOT_FOUND', 'Không tìm thấy phiếu mượn');
  return loan;
}

export const textField = (fields, body, key, min, max, label) => {
  const v = String(body[key] ?? '').trim();
  if (v.length < min || v.length > max) fields[key] = min > 0 ? `${label} phải dài ${min}–${max} ký tự` : `${label} tối đa ${max} ký tự`;
  return v || null;
};

export function dateRangeFields(fields, startDate, endDate, { startKey = 'startDate', endKey = 'endDate' } = {}) {
  if (!isDateStr(startDate)) fields[startKey] = 'Ngày dạng YYYY-MM-DD';
  if (!isDateStr(endDate)) fields[endKey] = 'Ngày dạng YYYY-MM-DD';
  else if (isDateStr(startDate) && endDate < startDate) fields[endKey] = 'Ngày kết thúc phải từ ngày bắt đầu trở đi';
}

// Validates POST /loans and returns the fields to store; throws 400/409 like the API docs describe.
export function validateLoanRequest(body, user) {
  const fields = {};
  const today = todayStr();
  const device = db.devices.find((d) => d.id === Number(body.deviceId));
  if (!device) fields.deviceId = 'Thiết bị không tồn tại';
  const { startDate, endDate } = body;
  dateRangeFields(fields, startDate, endDate);
  if (!fields.startDate && startDate < today) fields.startDate = 'Ngày bắt đầu không được trước hôm nay';
  if (!fields.startDate && startDate > addDays(today, LOAN_RULES.maxAdvanceDays))
    fields.startDate = `Chỉ đặt trước tối đa ${LOAN_RULES.maxAdvanceDays} ngày`;
  const category = device && db.categories.find((c) => c.id === device.categoryId);
  if (category && !fields.startDate && !fields.endDate && durationDays({ startDate, endDate }) > category.maxLoanDays)
    fields.endDate = `${category.name} mượn tối đa ${category.maxLoanDays} ngày`;
  const purpose = textField(fields, body, 'purpose', LOAN_RULES.purposeMin, LOAN_RULES.purposeMax, 'Mục đích');
  failIfFields(fields);

  if (device.status !== 'active') fail(409, 'DEVICE_UNAVAILABLE', 'Thiết bị đang bảo trì hoặc đã thanh lý, không cho mượn');
  if (openLoanCount(user.id) >= LOAN_RULES.maxOpenLoans)
    fail(409, 'LOAN_LIMIT', `Mỗi người có tối đa ${LOAN_RULES.maxOpenLoans} phiếu đang chờ duyệt, đã duyệt hoặc đang mượn`);
  const conflict = findConflict(device.id, { startDate, endDate });
  if (conflict) fail(409, 'DATE_CONFLICT', `Thiết bị đã có lịch mượn từ ${conflict.startDate} đến ${conflict.endDate}`);
  return { deviceId: device.id, startDate, endDate, purpose };
}

const brief = (user) => user && { id: user.id, name: user.name, team: user.team };

export function loanView(loan, base, { withHistory = false } = {}) {
  const device = db.devices.find((d) => d.id === loan.deviceId);
  const category = db.categories.find((c) => c.id === device.categoryId);
  const userById = (id) => publicUser(db.users.find((u) => u.id === id), base);
  const today = todayStr();
  const view = {
    ...loan,
    handoverPhotos: loan.handoverPhotos.map((p) => base + p),
    returnPhotos: loan.returnPhotos.map((p) => base + p),
    device: {
      id: device.id, assetCode: device.assetCode, name: device.name, categoryId: device.categoryId,
      category: category.name, condition: device.condition, availability: availabilityOf(device),
    },
    borrower: userById(loan.borrowerId),
    approver: loan.approverId ? brief(db.users.find((u) => u.id === loan.approverId)) : null,
    handedOverBy: loan.handedOverById ? brief(db.users.find((u) => u.id === loan.handedOverById)) : null,
    returnedBy: loan.returnedById ? brief(db.users.find((u) => u.id === loan.returnedById)) : null,
    durationDays: durationDays(loan),
    isOverdue: isOverdue(loan, today),
    overdueDays: overdueDays(loan, today),
    returnedLate: loan.status === 'returned' && loan.returnedAt.slice(0, 10) > loan.endDate,
    canExtend: loan.status === 'borrowed' && loan.extensionCount === 0 && !isOverdue(loan, today),
  };
  delete view.history;
  if (withHistory) view.history = loan.history.map((h) => ({ ...h, actor: brief(db.users.find((u) => u.id === h.actorId)) }));
  return view;
}

const SORTERS = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id,
  oldest: (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id,
  start: (a, b) => a.startDate.localeCompare(b.startDate) || a.id - b.id,
  end: (a, b) => a.endDate.localeCompare(b.endDate) || a.id - b.id,
};

export function filterAndSortLoans(list, url, user) {
  const q = url.searchParams;
  const statuses = q.get('status')?.split(',').filter(Boolean);
  const num = (name) => (q.get(name) ? Number(q.get(name)) : null);
  const deviceId = num('deviceId');
  const borrowerId = num('borrowerId');
  const from = q.get('from');
  const to = q.get('to');
  const fields = {};
  if (from || to) dateRangeFields(fields, from, to, { startKey: 'from', endKey: 'to' });
  failIfFields(fields);
  const today = todayStr();
  let out = list.filter(
    (l) =>
      (!statuses?.length || statuses.includes(l.status)) &&
      (deviceId === null || l.deviceId === deviceId) &&
      (borrowerId === null || l.borrowerId === borrowerId) &&
      (q.get('mine') !== 'true' || l.borrowerId === user.id) &&
      (q.get('overdue') !== 'true' || isOverdue(l, today)) &&
      (!from || rangesOverlap(l, { startDate: from, endDate: to })),
  );
  const text = q.get('q')?.trim();
  if (text) {
    const needle = foldText(text);
    out = out.filter((l) => {
      const device = db.devices.find((d) => d.id === l.deviceId);
      const borrower = db.users.find((u) => u.id === l.borrowerId);
      return [l.code, l.purpose, device?.name, device?.assetCode, borrower?.name].some((s) => foldText(s).includes(needle));
    });
  }
  return out.sort(SORTERS[q.get('sort')] ?? SORTERS.newest);
}
