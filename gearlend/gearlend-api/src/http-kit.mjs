import { MAX_JSON_BYTES, MAX_UPLOAD_BYTES, PAGE_SIZE_DEFAULT, PAGE_SIZE_MAX, PUBLIC_URL } from './config.mjs';

export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    Object.assign(this, { status, code, fields });
  }
}

export const fail = (status, code, message, fields) => {
  throw new ApiError(status, code, message, fields);
};

export const ok = (body, status = 200) => ({ status, body });

export async function readBuffer(req, limit = MAX_UPLOAD_BYTES) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) fail(413, 'PAYLOAD_TOO_LARGE', `Dữ liệu gửi lên vượt quá ${Math.round(limit / 1024 / 1024)} MB`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function readJson(req) {
  const raw = (await readBuffer(req, MAX_JSON_BYTES)).toString('utf8');
  if (!raw.trim()) return {};
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    fail(400, 'BAD_JSON', 'Body phải là một object JSON hợp lệ');
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(400, 'BAD_JSON', 'Body phải là một object JSON hợp lệ');
  return value;
}

export function createRouter() {
  const routes = [];
  const add = (method, pattern, handler) =>
    routes.push({ method, handler, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$') });
  const match = (method, path) => {
    const candidates = routes.filter((r) => r.re.test(path));
    if (!candidates.length) return { notFound: true };
    const route = candidates.find((r) => r.method === method);
    if (!route) return { allow: candidates.map((r) => r.method) };
    return { handler: route.handler, params: path.match(route.re).groups ?? {} };
  };
  return { add, match };
}

export const baseUrl = (req) => PUBLIC_URL || `http://${req.headers.host}`;

export function paginate(items, url) {
  const int = (name, fallback) => {
    const v = Number.parseInt(url.searchParams.get(name) ?? '', 10);
    return Number.isFinite(v) && v > 0 ? v : fallback;
  };
  const page = int('page', 1);
  const pageSize = Math.min(PAGE_SIZE_MAX, int('pageSize', PAGE_SIZE_DEFAULT));
  const total = items.length;
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export const foldText = (s) =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

export const toUploadPath = (p) => (typeof p === 'string' ? p.replace(/^https?:\/\/[^/]+/i, '') : p);
export const isUploadPath = (p) => typeof p === 'string' && /^\/uploads\/[\w.-]+$/.test(p);

export function parsePhotos(value, min, max) {
  const list = Array.isArray(value) ? value.map(toUploadPath) : null;
  const valid = list && list.length >= min && list.length <= max && list.every(isUploadPath);
  return valid ? list : null;
}

export const failIfFields = (fields) => {
  if (Object.keys(fields).length) fail(400, 'VALIDATION', 'Dữ liệu không hợp lệ', fields);
};
