import { db } from './data-store.mjs';
import { daysBetween, rangesOverlap, todayStr } from './date-utils.mjs';

export const LOAN_STATUSES = ['pending', 'approved', 'borrowed', 'returned', 'rejected', 'cancelled'];
export const BLOCKING_STATUSES = ['pending', 'approved', 'borrowed'];
export const DEVICE_STATUSES = ['active', 'maintenance', 'retired'];
export const CONDITIONS = ['good', 'fair', 'damaged'];
export const CONDITION_LABEL = { good: 'tốt', fair: 'còn dùng được', damaged: 'hư hỏng' };
export const STATUS_LABEL = {
  pending: 'Chờ duyệt', approved: 'Đã duyệt', borrowed: 'Đang mượn',
  returned: 'Đã trả', rejected: 'Từ chối', cancelled: 'Đã hủy',
};

export const loanCode = (id) => `LN-${String(id).padStart(4, '0')}`;
export const durationDays = (loan) => daysBetween(loan.startDate, loan.endDate) + 1;
export const isOverdue = (loan, today = todayStr()) => loan.status === 'borrowed' && loan.endDate < today;
export const overdueDays = (loan, today = todayStr()) => (isOverdue(loan, today) ? daysBetween(loan.endDate, today) : 0);

export const blockingLoansOf = (deviceId, exceptId) =>
  db.loans.filter((l) => l.deviceId === deviceId && BLOCKING_STATUSES.includes(l.status) && l.id !== exceptId);

export const findConflict = (deviceId, range, exceptId) => blockingLoansOf(deviceId, exceptId).find((l) => rangesOverlap(l, range));

export const borrowedLoanOf = (deviceId) => db.loans.find((l) => l.deviceId === deviceId && l.status === 'borrowed');

export function availabilityOf(device) {
  if (device.status !== 'active') return device.status;
  return borrowedLoanOf(device.id) ? 'on_loan' : 'available';
}

export const openLoanCount = (userId) => db.loans.filter((l) => l.borrowerId === userId && BLOCKING_STATUSES.includes(l.status)).length;
