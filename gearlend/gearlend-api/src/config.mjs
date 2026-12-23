import { fileURLToPath } from 'node:url';

const num = (name, fallback) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && process.env[name] !== '' && process.env[name] !== undefined ? v : fallback;
};

export const PORT = num('PORT', 4100);
export const DELAY_MS = num('API_DELAY_MS', 300);
export const FAIL_RATE = num('API_FAIL_RATE', 0);
export const ACCESS_TTL_SEC = num('API_ACCESS_TTL_SEC', 3600);
export const REFRESH_TTL_SEC = num('API_REFRESH_TTL_SEC', 7 * 24 * 3600);
export const TZ_OFFSET_MIN = num('API_TZ_OFFSET_MIN', 420);
export const JWT_SECRET = process.env.API_JWT_SECRET ?? 'gearlend-dev-secret';
export const DEMO_PASSWORD = process.env.API_DEMO_PASSWORD ?? 'gearlend123';
export const CORS_ORIGIN = process.env.API_CORS_ORIGIN ?? '*';
export const ALLOW_RESET = process.env.API_ALLOW_RESET === '1';
export const PUBLIC_URL = (process.env.API_PUBLIC_URL ?? '').replace(/\/+$/, '');
export const DATA_DIR = process.env.API_DATA_DIR ?? fileURLToPath(new URL('../data/', import.meta.url));

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_JSON_BYTES = 1024 * 1024;
export const PAGE_SIZE_DEFAULT = 10;
export const PAGE_SIZE_MAX = 50;

export const LOAN_RULES = {
  maxAdvanceDays: 60,
  maxOpenLoans: 3,
  maxExtensionDays: 7,
  purposeMin: 5,
  purposeMax: 300,
  noteMax: 500,
  photosMin: 1,
  photosMax: 3,
};
