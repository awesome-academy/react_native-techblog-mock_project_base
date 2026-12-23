import { fileURLToPath } from 'node:url';

const num = (name, fallback) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && process.env[name] !== '' && process.env[name] !== undefined ? v : fallback;
};

export const PORT = num('PORT', 4000);
export const DELAY_MS = num('API_DELAY_MS', 300);
export const FAIL_RATE = num('API_FAIL_RATE', 0);
export const ACCESS_TTL_SEC = num('API_ACCESS_TTL_SEC', 3600);
export const REFRESH_TTL_SEC = num('API_REFRESH_TTL_SEC', 7 * 24 * 3600);
export const JWT_SECRET = process.env.API_JWT_SECRET ?? 'roomgo-dev-secret';
export const DEMO_PASSWORD = process.env.API_DEMO_PASSWORD ?? 'roomgo123';
export const CORS_ORIGIN = process.env.API_CORS_ORIGIN ?? '*';
export const ALLOW_RESET = process.env.API_ALLOW_RESET === '1';
export const DATA_DIR = process.env.API_DATA_DIR ?? fileURLToPath(new URL('../data/', import.meta.url));

export const MAX_JSON_BYTES = 1024 * 1024;
export const PAGE_SIZE_DEFAULT = 10;
export const PAGE_SIZE_MAX = 50;

export const RULES = {
  timezone: 'Asia/Ho_Chi_Minh',
  utcOffsetMinutes: 420,
  workingHours: { start: '07:00', end: '20:00' },
  slotMinutes: 15,
  minDurationMinutes: 15,
  maxDurationMinutes: 240,
  maxDaysAhead: 60,
  checkInOpensBeforeMinutes: 10,
  checkInClosesAfterMinutes: 15,
  recurringWeeks: { min: 2, max: 8 },
  reminderOptions: [0, 5, 10, 15, 30],
  maxAttendees: 30,
};

export const EQUIPMENT = [
  { code: 'projector', name: 'Máy chiếu' },
  { code: 'tv', name: 'Màn hình TV' },
  { code: 'whiteboard', name: 'Bảng trắng' },
  { code: 'video_conf', name: 'Thiết bị họp trực tuyến' },
  { code: 'speakerphone', name: 'Loa hội nghị' },
];
