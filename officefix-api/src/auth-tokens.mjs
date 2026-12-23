import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { ACCESS_TTL_SEC, DEMO_PASSWORD, JWT_SECRET, REFRESH_TTL_SEC } from './config.mjs';
import { db, saveDb } from './data-store.mjs';
import { fail } from './http-kit.mjs';

const SALT = 'officefix-salt';
const DEMO_HASH = scryptSync(DEMO_PASSWORD, SALT, 32);
const b64u = (value) => Buffer.from(value).toString('base64url');
const sign = (data) => createHmac('sha256', JWT_SECRET).update(data).digest();

export const checkPassword = (password) => timingSafeEqual(scryptSync(String(password ?? ''), SALT, 32), DEMO_HASH);

export function issueAccessToken(user) {
  const exp = Math.floor(Date.now() / 1000) + ACCESS_TTL_SEC;
  const head = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64u(JSON.stringify({ sub: user.id, role: user.role, name: user.name, exp }));
  return { accessToken: `${head}.${body}.${sign(`${head}.${body}`).toString('base64url')}`, expiresAt: new Date(exp * 1000).toISOString() };
}

function verifyAccessToken(token) {
  const [head, body, sig] = String(token).split('.');
  if (!head || !body || !sig) return { valid: false };
  const expected = sign(`${head}.${body}`);
  const got = Buffer.from(sig, 'base64url');
  if (got.length !== expected.length || !timingSafeEqual(got, expected)) return { valid: false };
  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString());
  } catch {
    return { valid: false };
  }
  if (payload.exp < Date.now() / 1000) return { valid: false, expired: true };
  return { valid: true, payload };
}

export function issueRefreshToken(user) {
  const token = randomBytes(32).toString('base64url');
  db.refreshTokens = db.refreshTokens.filter((t) => t.exp > Date.now());
  db.refreshTokens.push({ token, userId: user.id, exp: Date.now() + REFRESH_TTL_SEC * 1000 });
  saveDb();
  return token;
}

export function userFromRefreshToken(token) {
  const record = db.refreshTokens.find((t) => t.token === token && t.exp > Date.now());
  const user = record && db.users.find((u) => u.id === record.userId);
  if (!user) fail(401, 'INVALID_REFRESH_TOKEN', 'Refresh token không hợp lệ hoặc đã hết hạn');
  return user;
}

export function revokeRefreshToken(token) {
  db.refreshTokens = db.refreshTokens.filter((t) => t.token !== token);
  saveDb();
}

export function requireUser(req, ...roles) {
  const auth = req.headers.authorization ?? '';
  if (!auth.startsWith('Bearer ')) fail(401, 'UNAUTHORIZED', 'Cần đăng nhập');
  const result = verifyAccessToken(auth.slice(7));
  if (result.expired) fail(401, 'TOKEN_EXPIRED', 'Phiên đăng nhập đã hết hạn');
  if (!result.valid) fail(401, 'UNAUTHORIZED', 'Token không hợp lệ');
  const user = db.users.find((u) => u.id === result.payload.sub);
  if (!user) fail(401, 'UNAUTHORIZED', 'Tài khoản không còn tồn tại');
  if (roles.length && !roles.includes(user.role)) fail(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
  return user;
}

export const publicUser = (user, base) =>
  user && {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department,
    phone: user.phone ?? null,
    avatarUrl: user.avatarPath ? base + user.avatarPath : null,
  };
