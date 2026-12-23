import { db, nextId, nowIso, saveDb } from './data-store.mjs';
import { addDays, todayStr } from './date-utils.mjs';
import { overdueDays } from './loan-status.mjs';

export const idsByRole = (role) => db.users.filter((u) => u.role === role).map((u) => u.id);
export const teamManagerIds = (team) => db.users.filter((u) => u.role === 'manager' && u.team === team).map((u) => u.id);
export const deviceName = (loan) => db.devices.find((d) => d.id === loan.deviceId)?.name ?? 'thiết bị';

export function notify(userIds, loan, type, message, exceptId) {
  for (const userId of new Set(userIds.filter((id) => id && id !== exceptId))) {
    db.notifications.push({
      id: nextId(db.notifications), userId, loanId: loan.id, loanCode: loan.code,
      type, message, read: false, createdAt: nowIso(),
    });
  }
}

function remindOnce(loan, key, send) {
  if (db.reminderLog.some((r) => r.loanId === loan.id && r.key === key)) return false;
  db.reminderLog.push({ loanId: loan.id, key, at: nowIso() });
  send();
  return true;
}

// Creates "due_soon" (end date is today or tomorrow) and daily "overdue" notifications; safe to call repeatedly.
export function sweepReminders() {
  const today = todayStr();
  let changed = false;
  for (const loan of db.loans.filter((l) => l.status === 'borrowed')) {
    const name = deviceName(loan);
    if (loan.endDate < today) {
      const days = overdueDays(loan, today);
      changed = remindOnce(loan, `overdue:${today}`, () =>
        notify([loan.borrowerId], loan, 'overdue', `${loan.code}: ${name} đã quá hạn trả ${days} ngày, hãy mang trả phòng IT`)) || changed;
      changed = remindOnce(loan, 'overdue:it', () => {
        const borrower = db.users.find((u) => u.id === loan.borrowerId);
        notify(idsByRole('it_staff'), loan, 'overdue', `${loan.code}: ${borrower?.name} chưa trả ${name} (hạn ${loan.endDate})`);
      }) || changed;
    } else if (loan.endDate <= addDays(today, 1)) {
      const when = loan.endDate === today ? 'hôm nay' : 'ngày mai';
      changed = remindOnce(loan, `due_soon:${loan.endDate}`, () =>
        notify([loan.borrowerId], loan, 'due_soon', `${loan.code}: hạn trả ${name} là ${when} (${loan.endDate})`)) || changed;
    }
  }
  if (changed) saveDb();
  return changed;
}
