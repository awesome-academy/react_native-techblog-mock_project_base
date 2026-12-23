import { randomBytes } from 'node:crypto';
import { addDays, cutoffMs, shortDate, today } from './lunch-clock-and-cutoff.mjs';

const HOUR = 3600e3;
const iso = (ms) => new Date(ms).toISOString();

export const orderCode = (id) => `LH-${String(id).padStart(4, '0')}`;
export const newPickupCode = () => `LHP-${randomBytes(6).toString('hex').toUpperCase()}`;

function materializeOrder(seed, base, now) {
  const date = addDays(base, seed.dayOffset);
  const cutoff = cutoffMs(date);
  const isToday = seed.dayOffset === 0;
  const createdAt = Math.min(now - HOUR, cutoff - 20 * HOUR);
  const order = {
    id: seed.id, code: orderCode(seed.id), userId: seed.userId, date, dishId: seed.dishId, note: seed.note,
    status: seed.status, pickupCode: newPickupCode(), createdAt: iso(createdAt), updatedAt: iso(createdAt),
    readyAt: null, pickedUpAt: null, cancelledAt: null, rating: seed.rating, ratingComment: seed.ratingComment, ratedAt: null,
  };
  if (seed.status === 'cancelled') order.cancelledAt = iso(Math.min(createdAt + HOUR, now));
  if (['ready', 'picked_up'].includes(seed.status)) order.readyAt = iso(isToday ? now - 30 * 60e3 : cutoff + 1.5 * HOUR);
  if (seed.status === 'picked_up') order.pickedUpAt = iso(isToday ? now - 10 * 60e3 : cutoff + 2 * HOUR);
  if (seed.rating) order.ratedAt = iso(cutoff + 4 * HOUR);
  order.updatedAt = order.ratedAt ?? order.pickedUpAt ?? order.readyAt ?? order.cancelledAt ?? order.updatedAt;
  return order;
}

export function materializeSeed(seed) {
  const now = Date.now();
  const base = today();
  const menus = seed.menus.map(({ dayOffset, ...m }) => {
    const date = addDays(base, dayOffset);
    return { ...m, date, publishedAt: m.status === 'published' ? iso(Math.min(now - HOUR, cutoffMs(date) - 72 * HOUR)) : null };
  });
  const orders = seed.orders.map((o) => materializeOrder(o, base, now));
  const notifications = seed.notifications.map(({ dayOffset, minutesAgo, ...n }) => {
    const date = dayOffset === null ? null : addDays(base, dayOffset);
    const order = orders.find((o) => o.id === n.orderId);
    const message = n.message.replace('{date}', date ? shortDate(date) : '').replace('{orderCode}', order?.code ?? '');
    return { ...n, message, date, createdAt: iso(now - minutesAgo * 60e3) };
  });
  return { ...structuredClone(seed), menus, orders, notifications, seededOn: base };
}
