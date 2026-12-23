import {
  checkPassword, issueAccessToken, issueRefreshToken, publicUser, requireUser, revokeRefreshToken, userFromRefreshToken,
} from './auth-tokens.mjs';
import { db, saveDb } from './data-store.mjs';
import { fail, ok, paginate, readJson } from './http-kit.mjs';
import { currentMonth, MONTH_RE } from './lunch-clock-and-cutoff.mjs';
import { ensureCutoffReminder } from './notification-service.mjs';
import { quotaView } from './order-rules-and-view.mjs';

const ROLES = ['employee', 'kitchen', 'admin'];

export function registerAccountRoutes(router) {
  router.add('POST', '/api/v1/auth/login', async ({ req, base }) => {
    const { email, password } = await readJson(req);
    const fields = {};
    if (!String(email ?? '').trim()) fields.email = 'Nhập email';
    if (!String(password ?? '')) fields.password = 'Nhập mật khẩu';
    if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
    const user = db.users.find((u) => u.email === String(email).trim().toLowerCase());
    if (!user || !checkPassword(password)) fail(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng');
    return ok({ ...issueAccessToken(user), refreshToken: issueRefreshToken(user), user: publicUser(user, base) });
  });

  router.add('POST', '/api/v1/auth/refresh', async ({ req, base }) => {
    const user = userFromRefreshToken((await readJson(req)).refreshToken);
    return ok({ ...issueAccessToken(user), user: publicUser(user, base) });
  });

  router.add('POST', '/api/v1/auth/logout', async ({ req }) => {
    revokeRefreshToken((await readJson(req)).refreshToken);
    return { status: 204 };
  });

  router.add('GET', '/api/v1/me', ({ req, base }) => ok(publicUser(requireUser(req), base)));

  router.add('GET', '/api/v1/me/quota', ({ req, url }) => {
    const user = requireUser(req, 'employee');
    const month = url.searchParams.get('month') ?? currentMonth();
    if (!MONTH_RE.test(month)) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { month: 'month có dạng YYYY-MM' });
    return ok(quotaView(user, month));
  });

  router.add('PATCH', '/api/v1/me', async ({ req, base }) => {
    const user = requireUser(req);
    const body = await readJson(req);
    const fields = {};
    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (name.length < 2 || name.length > 60) fields.name = 'Tên dài 2–60 ký tự';
      else user.name = name;
    }
    if (body.phone !== undefined) {
      const phone = body.phone === null ? null : String(body.phone).trim();
      if (phone !== null && !/^0\d{9,10}$/.test(phone)) fields.phone = 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0';
      else user.phone = phone;
    }
    if (body.avatarUrl !== undefined) {
      const path = body.avatarUrl === null ? null : String(body.avatarUrl).replace(/^https?:\/\/[^/]+/i, '');
      if (path !== null && !/^\/uploads\/[\w.-]+$/.test(path)) fields.avatarUrl = 'avatarUrl phải là ảnh lấy từ POST /uploads';
      else user.avatarPath = path;
    }
    if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
    saveDb();
    return ok(publicUser(user, base));
  });

  router.add('GET', '/api/v1/users', ({ req, url, base }) => {
    requireUser(req, 'admin');
    const role = url.searchParams.get('role');
    if (role && !ROLES.includes(role)) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { role: `role chỉ nhận: ${ROLES.join(', ')}` });
    const items = db.users.filter((u) => !role || u.role === role).map((u) => ({
      ...publicUser(u, base),
      ...(u.role === 'employee' ? { quota: quotaView(u, currentMonth()) } : {}),
    }));
    return ok({ items });
  });

  router.add('GET', '/api/v1/notifications', ({ req, url }) => {
    const user = requireUser(req);
    ensureCutoffReminder(user);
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
