import { fileURLToPath } from 'node:url';

const num = (name, fallback) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && process.env[name] !== '' && process.env[name] !== undefined ? v : fallback;
};

const pattern = (name, re, fallback) => {
  const v = process.env[name];
  if (v === undefined || v === '') return fallback;
  if (!re.test(v)) throw new Error(`${name}="${v}" không hợp lệ (mặc định ${fallback})`);
  return v;
};

export const PORT = num('PORT', 4000);
export const DELAY_MS = num('API_DELAY_MS', 300);
export const FAIL_RATE = num('API_FAIL_RATE', 0);
export const ACCESS_TTL_SEC = num('API_ACCESS_TTL_SEC', 3600);
export const REFRESH_TTL_SEC = num('API_REFRESH_TTL_SEC', 7 * 24 * 3600);
export const JWT_SECRET = process.env.API_JWT_SECRET ?? 'lunchhub-dev-secret';
export const DEMO_PASSWORD = process.env.API_DEMO_PASSWORD ?? 'lunchhub123';
export const CORS_ORIGIN = process.env.API_CORS_ORIGIN ?? '*';
export const ALLOW_RESET = process.env.API_ALLOW_RESET === '1';
export const PUBLIC_URL = (process.env.API_PUBLIC_URL ?? '').replace(/\/+$/, '');
export const DATA_DIR = process.env.API_DATA_DIR ?? fileURLToPath(new URL('../data/', import.meta.url));

export const ORDER_CUTOFF = pattern('API_ORDER_CUTOFF', /^([01]\d|2[0-3]):[0-5]\d$/, '10:00');
export const UTC_OFFSET = pattern('API_UTC_OFFSET', /^[+-]([01]\d|2[0-3]):[0-5]\d$/, '+07:00');
export const MONTHLY_QUOTA = num('API_MONTHLY_QUOTA', 22);
export const REMINDER_MINUTES = num('API_REMINDER_MINUTES', 60);

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_JSON_BYTES = 1024 * 1024;
export const PAGE_SIZE_DEFAULT = 10;
export const PAGE_SIZE_MAX = 50;
