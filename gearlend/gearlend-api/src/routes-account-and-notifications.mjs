import {
  checkPassword, issueAccessToken, issueRefreshToken, publicUser, requireUser, revokeRefreshToken, userFromRefreshToken,
} from './auth-tokens.mjs';
import { db, saveDb } from './data-store.mjs';
import { fail, failIfFields, isUploadPath, ok, paginate, readJson, toUploadPath } from './http-kit.mjs';
import { isOverdue, openLoanCount } from './loan-status.mjs';
import { sweepReminders } from './notifications-and-reminders.mjs';

const ROLES = ['employee', 'manager', 'it_staff'];

export function registerAccountRoutes(router) {
  router.add('POST', '/api/v1/auth/login', async ({ req, base }) => {
    const { email, password } = await readJson(req);
    const fields = {};
    if (!String(email ?? '').trim()) fields.email = 'Nhập email';
    if (!String(password ?? '')) fields.password = 'Nhập mật khẩu';
    failIfFields(fields);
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

  router.add('PATCH', '/api/v1/me', async ({ req, base }) => {
    const user = requireUser(req);
    const body = await readJson(req);
    const fields = {};
    const changes = {};
    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (name.length < 2 || name.length > 60) fields.name = 'Tên dài 2–60 ký tự';
      else changes.name = name;
    }
    if (body.phone !== undefined) {
      const phone = body.phone === null ? null : String(body.phone).trim();
      if (phone !== null && !/^0\d{9,10}$/.test(phone)) fields.phone = 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0';
      else changes.phone = phone;
    }
    if (body.avatarUrl !== undefined) {
      const path = body.avatarUrl === null ? null : toUploadPath(String(body.avatarUrl));
      if (path !== null && !isUploadPath(path)) fields.avatarUrl = 'avatarUrl phải là ảnh lấy từ POST /uploads';
      else changes.avatarPath = path;
    }
    failIfFields(fields);
    Object.assign(user, changes);
    saveDb();
    return ok(publicUser(user, base));
  });

  router.add('GET', '/api/v1/users', ({ req, url, base }) => {
    const me = requireUser(req, 'manager', 'it_staff');
    const role = url.searchParams.get('role');
    if (role && !ROLES.includes(role)) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', { role: `role chỉ nhận: ${ROLES.join(', ')}` });
    const items = db.users
      .filter((u) => (!role || u.role === role) && (me.role === 'it_staff' || u.team === me.team))
      .map((u) => ({
        ...publicUser(u, base),
        openLoans: openLoanCount(u.id),
        overdueLoans: db.loans.filter((l) => l.borrowerId === u.id && isOverdue(l)).length,
      }));
    return ok({ items });
  });

  router.add('GET', '/api/v1/notifications', ({ req, url }) => {
    const user = requireUser(req);
    sweepReminders();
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
