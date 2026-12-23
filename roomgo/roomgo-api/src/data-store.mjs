import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR } from './config.mjs';
import { nowMs } from './office-clock.mjs';
import { materializeSeed } from './seed-relative-dates.mjs';

const SEED = JSON.parse(readFileSync(new URL('../seed.json', import.meta.url), 'utf8'));
const DB_FILE = join(DATA_DIR, 'db.json');

export let db;

export function loadDb() {
  mkdirSync(DATA_DIR, { recursive: true });
  db = existsSync(DB_FILE) ? JSON.parse(readFileSync(DB_FILE, 'utf8')) : materializeSeed(SEED, nowMs());
  saveDb();
}

export function resetDb() {
  db = materializeSeed(SEED, nowMs());
  saveDb();
}

export function saveDb() {
  const tmp = `${DB_FILE}.tmp`;
  writeFileSync(tmp, JSON.stringify(db, null, 1));
  renameSync(tmp, DB_FILE);
}

export const nextId = (list) => list.reduce((max, x) => Math.max(max, x.id), 0) + 1;
