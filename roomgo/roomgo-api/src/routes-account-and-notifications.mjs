import {
  checkPassword, issueAccessToken, issueRefreshToken, meView, publicUser, requireUser, revokeRefreshToken, userFromRefreshToken,
} from './auth-tokens.mjs';
import { RULES } from './config.mjs';
import { db, saveDb } from './data-store.mjs';
import { fail, foldText, ok, paginate, readJson } from './http-kit.mjs';

const USERS_LIMIT = 20;

export function registerAccountRoutes(router) {
  router.add('POST', '/api/v1/auth/login', async ({ req }) => {
    const { email, password } = await readJson(req);
    const fields = {};
    if (!String(email ?? '').trim()) fields.email = 'Nhập email';
    if (!String(password ?? '')) fields.password = 'Nhập mật khẩu';
    if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
    const user = db.users.find((u) => u.email === String(email).trim().toLowerCase());
    if (!user || !checkPassword(password)) fail(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng');
    return ok({ ...issueAccessToken(user), refreshToken: issueRefreshToken(user), user: meView(user) });
  });

  router.add('POST', '/api/v1/auth/refresh', async ({ req }) => {
    const user = userFromRefreshToken((await readJson(req)).refreshToken);
    return ok({ ...issueAccessToken(user), user: meView(user) });
  });

  router.add('POST', '/api/v1/auth/logout', async ({ req }) => {
    revokeRefreshToken((await readJson(req)).refreshToken);
    return { status: 204 };
  });

  router.add('GET', '/api/v1/me', ({ req }) => ok(meView(requireUser(req))));

  router.add('PATCH', '/api/v1/me', async ({ req }) => {
    const user = requireUser(req);
    const body = await readJson(req);
    const fields = {};
    const next = {};
    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (name.length < 2 || name.length > 60) fields.name = 'Tên dài 2–60 ký tự';
      else next.name = name;
    }
    if (body.phone !== undefined) {
      const phone = body.phone === null ? null : String(body.phone).trim();
      if (phone !== null && !/^0\d{9,10}$/.test(phone)) fields.phone = 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0';
      else next.phone = phone;
    }
    if (body.reminderMinutes !== undefined) {
      if (!RULES.reminderOptions.includes(body.reminderMinutes))
        fields.reminderMinutes = `reminderMinutes chỉ nhận: ${RULES.reminderOptions.join(', ')}`;
      else next.reminderMinutes = body.reminderMinutes;
    }
    if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
    Object.assign(user, next);
    saveDb();
    return ok(meView(user));
  });

  router.add('GET', '/api/v1/users', ({ req, url }) => {
    requireUser(req);
    const text = foldText(url.searchParams.get('q') ?? '').trim();
    const items = db.users
      .filter((u) => !text || [u.name, u.email].some((s) => foldText(s).includes(text)))
      .slice(0, USERS_LIMIT)
      .map(publicUser);
    return ok({ items });
  });

  router.add('GET', '/api/v1/notifications', ({ req, url }) => {
    const user = requireUser(req);
    const since = url.searchParams.get('since');
    const unreadOnly = url.searchParams.get('unread') === 'true';
    const mine = db.notifications.filter((n) => n.userId === user.id);
    const list = mine
      .filter((n) => (!unreadOnly || !n.read) && (!since || n.createdAt > since))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
    return ok({ ...paginate(list, url), unreadCount: mine.filter((n) => !n.read).length });
  });

  router.add('POST', '/api/v1/notifications/read-all', ({ req }) => {
    const user = requireUser(req);
    db.notifications.filter((n) => n.userId === user.id).forEach((n) => { n.read = true; });
    saveDb();
    return { status: 204 };
  });

  router.add('POST', '/api/v1/notifications/:id/read', ({ req, params }) => {
    const user = requireUser(req);
    const n = db.notifications.find((x) => x.id === Number(params.id) && x.userId === user.id);
    if (!n) fail(404, 'NOT_FOUND', 'Không tìm thấy thông báo');
    n.read = true;
    saveDb();
    return ok(n);
  });
}
