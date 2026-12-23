import { requireUser } from './auth-tokens.mjs';
import { db, nowIso, saveDb } from './data-store.mjs';
import { ACTIVE_ORDER, findMenu, isMenuOpen } from './dish-and-menu-rules.mjs';
import { fail, ok, readJson } from './http-kit.mjs';
import { cutoffIso, isValidDate, today } from './lunch-clock-and-cutoff.mjs';
import { notify } from './notification-service.mjs';
import { orderView } from './order-rules-and-view.mjs';

function markReady(order) {
  const at = nowIso();
  Object.assign(order, { status: 'ready', readyAt: at, updatedAt: at });
  notify([order.userId], { type: 'order_ready', orderId: order.id, date: order.date, message: `Suất ${order.code} đã sẵn sàng, mang mã QR tới quầy nhận` });
}

function assertToday(order) {
  if (order.date !== today()) fail(409, 'WRONG_DAY', `Suất ${order.code} là của ngày ${order.date}, không phải hôm nay`);
}

function kitchenSummary(date) {
  const menu = findMenu(date);
  const orders = db.orders.filter((o) => o.date === date && ACTIVE_ORDER(o));
  const count = (list, status) => list.filter((o) => o.status === status).length;
  const dishIds = [...new Set([...(menu?.items.map((i) => i.dishId) ?? []), ...orders.map((o) => o.dishId)])];
  const dishes = dishIds.map((dishId) => {
    const mine = orders.filter((o) => o.dishId === dishId);
    const stock = menu?.items.find((i) => i.dishId === dishId)?.stock ?? 0;
    return {
      dishId, name: db.dishes.find((d) => d.id === dishId)?.name, stock, ordered: mine.length, remaining: Math.max(0, stock - mine.length),
      placed: count(mine, 'placed'), ready: count(mine, 'ready'), pickedUp: count(mine, 'picked_up'),
      notes: mine.filter((o) => o.note).map((o) => ({ orderId: o.id, code: o.code, note: o.note })),
    };
  });
  return {
    date, menuStatus: menu?.status ?? null, cutoffAt: cutoffIso(date), isOrderOpen: isMenuOpen(menu),
    totals: { orders: orders.length, placed: count(orders, 'placed'), ready: count(orders, 'ready'), pickedUp: count(orders, 'picked_up') },
    dishes,
  };
}

export function registerKitchenRoutes(router) {
  router.add('GET', '/api/v1/kitchen/summary', ({ req, url }) => {
    requireUser(req, 'kitchen', 'admin');
    const date = url.searchParams.get('date') ?? today();
    if (!isValidDate(date)) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { date: 'date có dạng YYYY-MM-DD' });
    return ok(kitchenSummary(date));
  });

  router.add('POST', '/api/v1/orders/:id/ready', ({ req, params, base }) => {
    const user = requireUser(req, 'kitchen');
    const order = db.orders.find((o) => o.id === Number(params.id));
    if (!order) fail(404, 'NOT_FOUND', 'Không tìm thấy suất đặt');
    assertToday(order);
    if (order.status !== 'placed') fail(409, 'INVALID_TRANSITION', `Không thể báo sẵn sàng cho suất đang ở trạng thái ${order.status}`);
    markReady(order);
    saveDb();
    return ok(orderView(order, base, user));
  });

  router.add('POST', '/api/v1/kitchen/mark-ready', async ({ req }) => {
    requireUser(req, 'kitchen');
    const { dishId } = await readJson(req);
    if (dishId !== undefined && dishId !== null && !Number.isInteger(dishId))
      fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { dishId: 'dishId là id món, hoặc bỏ trống để áp dụng mọi món' });
    const list = db.orders.filter((o) => o.date === today() && o.status === 'placed' && (dishId == null || o.dishId === dishId));
    list.forEach(markReady);
    saveDb();
    return ok({ date: today(), updated: list.length, orderIds: list.map((o) => o.id) });
  });

  router.add('POST', '/api/v1/pickups', async ({ req, base }) => {
    const user = requireUser(req, 'kitchen');
    const code = String((await readJson(req)).code ?? '').trim();
    if (!code) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { code: 'Quét hoặc nhập mã nhận suất' });
    const order = db.orders.find((o) => o.pickupCode === code);
    if (!order) fail(404, 'NOT_FOUND', 'Mã QR không thuộc suất nào');
    assertToday(order);
    if (order.status === 'picked_up') fail(409, 'ALREADY_PICKED_UP', `Suất ${order.code} đã được nhận lúc ${order.pickedUpAt}`);
    if (order.status === 'cancelled') fail(409, 'INVALID_TRANSITION', `Suất ${order.code} đã bị hủy`);
    const at = nowIso();
    Object.assign(order, { status: 'picked_up', readyAt: order.readyAt ?? at, pickedUpAt: at, updatedAt: at });
    saveDb();
    return ok(orderView(order, base, user));
  });
}
