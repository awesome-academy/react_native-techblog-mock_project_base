import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR } from './config.mjs';
import { addDays, localTimeIso, todayStr } from './date-utils.mjs';

const SEED = JSON.parse(readFileSync(new URL('../seed.json', import.meta.url), 'utf8'));
const DB_FILE = join(DATA_DIR, 'db.json');
export const UPLOAD_DIR = join(DATA_DIR, 'uploads');

export let db;

// seed.json writes dates as "@day-5" (date) or "@day-5 09:00" (local time), relative to the day the seed is loaded.
function materialize(value, today) {
  if (Array.isArray(value)) return value.map((v) => materialize(v, today));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, materialize(v, today)]));
  const m = typeof value === 'string' && /^@day([+-]?\d+)(?: (\d\d:\d\d))?$/.exec(value);
  if (!m) return value;
  const date = addDays(today, Number(m[1]));
  return m[2] ? localTimeIso(date, m[2]) : date;
}

export function loadDb() {
  mkdirSync(UPLOAD_DIR, { recursive: true });
  db = existsSync(DB_FILE) ? JSON.parse(readFileSync(DB_FILE, 'utf8')) : materialize(SEED, todayStr());
  saveDb();
}

export function resetDb() {
  db = materialize(SEED, todayStr());
  saveDb();
}

export function saveDb() {
  const tmp = `${DB_FILE}.tmp`;
  writeFileSync(tmp, JSON.stringify(db, null, 1));
  renameSync(tmp, DB_FILE);
}

export const nextId = (list) => list.reduce((max, x) => Math.max(max, x.id), 0) + 1;
export const nowIso = () => new Date().toISOString();
export const userById = (id) => db.users.find((u) => u.id === id);
