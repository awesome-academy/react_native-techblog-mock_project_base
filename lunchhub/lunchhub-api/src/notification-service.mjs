import { ORDER_CUTOFF } from './config.mjs';
import { db, nextId, nowIso, saveDb } from './data-store.mjs';
import { ACTIVE_ORDER, findMenu } from './dish-and-menu-rules.mjs';
import { isInReminderWindow, today } from './lunch-clock-and-cutoff.mjs';

export function notify(userIds, { type, message, orderId = null, date = null }) {
  for (const userId of new Set(userIds.filter(Boolean))) {
    db.notifications.push({ id: nextId(db.notifications), userId, type, message, orderId, date, read: false, createdAt: nowIso() });
  }
}

export const employeeIds = () => db.users.filter((u) => u.role === 'employee').map((u) => u.id);

export function ensureCutoffReminder(user) {
  if (user.role !== 'employee') return;
  const date = today();
  if (findMenu(date)?.status !== 'published' || !isInReminderWindow(date)) return;
  if (db.orders.some((o) => o.userId === user.id && o.date === date && ACTIVE_ORDER(o))) return;
  if (db.notifications.some((n) => n.userId === user.id && n.type === 'cutoff_reminder' && n.date === date)) return;
  notify([user.id], { type: 'cutoff_reminder', date, message: `Bạn chưa đặt suất trưa hôm nay, chốt lúc ${ORDER_CUTOFF}` });
  saveDb();
}
