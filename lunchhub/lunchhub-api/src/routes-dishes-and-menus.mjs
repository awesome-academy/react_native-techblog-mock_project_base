import { requireUser } from './auth-tokens.mjs';
import { db, nextId, nowIso, saveDb } from './data-store.mjs';
import { dishView, findMenu, menuView, validateDishInput, validateMenuItems } from './dish-and-menu-rules.mjs';
import { fail, foldText, ok, paginate, readJson } from './http-kit.mjs';
import { addDays, isValidDate, shortDate, today } from './lunch-clock-and-cutoff.mjs';
import { employeeIds, notify } from './notification-service.mjs';

const MAX_RANGE_DAYS = 31;
const REVIEWS_SHOWN = 10;

function findDish(id) {
  const dish = db.dishes.find((d) => d.id === Number(id));
  if (!dish) fail(404, 'NOT_FOUND', 'Không tìm thấy món');
  return dish;
}

function dishReviews(dishId) {
  return db.orders
    .filter((o) => o.dishId === dishId && o.rating)
    .sort((a, b) => b.ratedAt.localeCompare(a.ratedAt))
    .slice(0, REVIEWS_SHOWN)
    .map((o) => ({ orderId: o.id, stars: o.rating, comment: o.ratingComment, userName: db.users.find((u) => u.id === o.userId)?.name, ratedAt: o.ratedAt }));
}

function menuDateParam(user, date) {
  const menu = isValidDate(date) && findMenu(date);
  if (!menu || (menu.status !== 'published' && user.role !== 'admin')) fail(404, 'NOT_FOUND', 'Chưa có thực đơn cho ngày này');
  return menu;
}

function assertEditableDate(date) {
  if (!isValidDate(date)) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { date: 'date có dạng YYYY-MM-DD' });
  if (date < today()) fail(409, 'MENU_LOCKED', 'Không sửa được thực đơn của ngày đã qua');
}

export function registerDishAndMenuRoutes(router) {
  router.add('GET', '/api/v1/dishes', ({ req, url, base }) => {
    requireUser(req);
    const q = url.searchParams;
    const text = foldText(q.get('q')?.trim() ?? '');
    const tag = q.get('tag');
    const avoid = q.get('excludeAllergens')?.split(',').filter(Boolean) ?? [];
    const list = db.dishes.filter((d) =>
      (!text || foldText(d.name).includes(text) || foldText(d.description).includes(text)) &&
      (!tag || d.tags.includes(tag)) &&
      !d.allergens.some((a) => avoid.includes(a)));
    const page = paginate(list, url);
    return ok({ ...page, items: page.items.map((d) => dishView(d, base)) });
  });

  router.add('GET', '/api/v1/dishes/:id', ({ req, params, base }) => {
    requireUser(req);
    const dish = findDish(params.id);
    return ok({ ...dishView(dish, base), reviews: dishReviews(dish.id) });
  });

  router.add('POST', '/api/v1/dishes', async ({ req, base }) => {
    requireUser(req, 'admin');
    const input = validateDishInput(await readJson(req));
    const dish = { id: nextId(db.dishes), description: '', tags: [], allergens: [], calories: null, photoPath: null, ...input };
    db.dishes.push(dish);
    saveDb();
    return ok(dishView(dish, base), 201);
  });

  router.add('PATCH', '/api/v1/dishes/:id', async ({ req, params, base }) => {
    requireUser(req, 'admin');
    const dish = findDish(params.id);
    Object.assign(dish, validateDishInput(await readJson(req), { partial: true }));
    saveDb();
    return ok(dishView(dish, base));
  });

  router.add('GET', '/api/v1/menus', ({ req, url, base }) => {
    const user = requireUser(req);
    const from = url.searchParams.get('from') ?? today();
    if (!isValidDate(from)) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { from: 'from có dạng YYYY-MM-DD' });
    const to = url.searchParams.get('to') ?? addDays(from, 6);
    if (!isValidDate(to) || to < from || to > addDays(from, MAX_RANGE_DAYS - 1))
      fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { to: `to có dạng YYYY-MM-DD, từ from tới tối đa ${MAX_RANGE_DAYS} ngày` });
    const items = db.menus
      .filter((m) => m.date >= from && m.date <= to && (m.status === 'published' || user.role === 'admin'))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((m) => menuView(m, base, user));
    return ok({ from, to, items });
  });

  router.add('GET', '/api/v1/menus/:date', ({ req, params, base }) => {
    const user = requireUser(req);
    return ok(menuView(menuDateParam(user, params.date), base, user));
  });

  router.add('PUT', '/api/v1/menus/:date', async ({ req, params, base }) => {
    const user = requireUser(req, 'admin');
    assertEditableDate(params.date);
    const existing = findMenu(params.date);
    const items = validateMenuItems(await readJson(req), existing);
    if (existing) existing.items = items;
    const menu = existing ?? { id: nextId(db.menus), date: params.date, status: 'draft', publishedAt: null, items };
    if (!existing) db.menus.push(menu);
    saveDb();
    return ok(menuView(menu, base, user), existing ? 200 : 201);
  });

  router.add('POST', '/api/v1/menus/:date/publish', ({ req, params, base }) => {
    const user = requireUser(req, 'admin');
    assertEditableDate(params.date);
    const menu = menuDateParam(user, params.date);
    if (menu.status === 'published') fail(409, 'INVALID_TRANSITION', 'Thực đơn đã được công bố');
    Object.assign(menu, { status: 'published', publishedAt: nowIso() });
    notify(employeeIds(), { type: 'menu_published', date: menu.date, message: `Thực đơn ngày ${shortDate(menu.date)} đã có, đặt món trước giờ chốt` });
    saveDb();
    return ok(menuView(menu, base, user));
  });
}
