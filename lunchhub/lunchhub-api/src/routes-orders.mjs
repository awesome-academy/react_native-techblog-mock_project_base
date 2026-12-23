import { requireUser } from './auth-tokens.mjs';
import { db, nextId, nowIso, saveDb } from './data-store.mjs';
import { ACTIVE_ORDER, findMenu } from './dish-and-menu-rules.mjs';
import { fail, ok, paginate, readJson } from './http-kit.mjs';
import {
  assertDishAvailable, assertOrderWindowOpen, assertOwnerCanModify, assertQuotaLeft, filterAndSortOrders, findOrderFor,
  orderView, readNote, validateOrderInput, validateRating,
} from './order-rules-and-view.mjs';
import { newPickupCode, orderCode } from './seed-relative-dates-to-db.mjs';

const IDEMPOTENCY_KEEP = 500;

function placeOrder(user, input) {
  const menu = assertOrderWindowOpen(input.date);
  if (db.orders.some((o) => o.userId === user.id && o.date === input.date && ACTIVE_ORDER(o)))
    fail(409, 'ALREADY_ORDERED', 'Bạn đã đặt suất cho ngày này; muốn đổi món thì sửa suất đã đặt');
  assertDishAvailable(menu, input.dishId);
  assertQuotaLeft(user, input.date);
  const id = nextId(db.orders);
  const at = nowIso();
  const order = {
    id, code: orderCode(id), userId: user.id, ...input, status: 'placed', pickupCode: newPickupCode(), createdAt: at, updatedAt: at,
    readyAt: null, pickedUpAt: null, cancelledAt: null, rating: null, ratingComment: null, ratedAt: null,
  };
  db.orders.push(order);
  return order;
}

export function registerOrderRoutes(router) {
  router.add('GET', '/api/v1/orders', ({ req, url, base }) => {
    const user = requireUser(req);
    const mine = user.role === 'employee' ? db.orders.filter((o) => o.userId === user.id) : db.orders;
    const page = paginate(filterAndSortOrders(mine, url), url);
    return ok({ ...page, items: page.items.map((o) => orderView(o, base, user)) });
  });

  router.add('POST', '/api/v1/orders', async ({ req, base }) => {
    const user = requireUser(req, 'employee');
    const input = validateOrderInput(await readJson(req));
    const key = req.headers['idempotency-key'];
    const seen = key && db.idempotency.find((x) => x.key === key && x.userId === user.id);
    if (seen) return ok(orderView(db.orders.find((o) => o.id === seen.orderId), base, user));
    const order = placeOrder(user, input);
    if (key) db.idempotency = [...db.idempotency, { key, userId: user.id, orderId: order.id }].slice(-IDEMPOTENCY_KEEP);
    saveDb();
    return ok(orderView(order, base, user), 201);
  });

  router.add('GET', '/api/v1/orders/:id', ({ req, params, base }) => {
    const user = requireUser(req);
    return ok(orderView(findOrderFor(user, params.id), base, user));
  });

  router.add('PATCH', '/api/v1/orders/:id', async ({ req, params, base }) => {
    const user = requireUser(req);
    const order = findOrderFor(user, params.id);
    assertOwnerCanModify(user, order);
    const body = await readJson(req);
    const fields = {};
    if (body.dishId !== undefined && !Number.isInteger(body.dishId)) fields.dishId = 'Chọn một món';
    const note = body.note !== undefined ? readNote(body, fields) : order.note;
    if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
    if (body.dishId !== undefined && body.dishId !== order.dishId) {
      assertDishAvailable(findMenu(order.date), body.dishId);
      order.dishId = body.dishId;
    }
    Object.assign(order, { note, updatedAt: nowIso() });
    saveDb();
    return ok(orderView(order, base, user));
  });

  router.add('POST', '/api/v1/orders/:id/cancel', ({ req, params, base }) => {
    const user = requireUser(req);
    const order = findOrderFor(user, params.id);
    assertOwnerCanModify(user, order);
    Object.assign(order, { status: 'cancelled', cancelledAt: nowIso(), updatedAt: nowIso() });
    saveDb();
    return ok(orderView(order, base, user));
  });

  router.add('POST', '/api/v1/orders/:id/rating', async ({ req, params, base }) => {
    const user = requireUser(req);
    const order = findOrderFor(user, params.id);
    if (order.userId !== user.id) fail(403, 'FORBIDDEN', 'Chỉ người đặt mới được đánh giá suất này');
    if (order.status !== 'picked_up') fail(409, 'INVALID_TRANSITION', 'Chỉ đánh giá được suất đã nhận');
    if (order.rating) fail(409, 'ALREADY_RATED', 'Bạn đã đánh giá suất này');
    const { stars, comment } = validateRating(await readJson(req));
    Object.assign(order, { rating: stars, ratingComment: comment, ratedAt: nowIso(), updatedAt: nowIso() });
    saveDb();
    return ok(orderView(order, base, user));
  });
}
