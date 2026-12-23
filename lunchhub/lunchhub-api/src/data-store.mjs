import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR } from './config.mjs';
import { ensureDishPhotos } from './placeholder-dish-photos.mjs';
import { materializeSeed } from './seed-relative-dates-to-db.mjs';

const SEED = JSON.parse(readFileSync(new URL('../seed.json', import.meta.url), 'utf8'));
const DB_FILE = join(DATA_DIR, 'db.json');
export const UPLOAD_DIR = join(DATA_DIR, 'uploads');

export let db;

export function loadDb() {
  mkdirSync(UPLOAD_DIR, { recursive: true });
  db = existsSync(DB_FILE) ? JSON.parse(readFileSync(DB_FILE, 'utf8')) : materializeSeed(SEED);
  ensureDishPhotos(db.dishes, UPLOAD_DIR);
  saveDb();
}

export function resetDb() {
  db = materializeSeed(SEED);
  ensureDishPhotos(db.dishes, UPLOAD_DIR);
  saveDb();
}

export function saveDb() {
  const tmp = `${DB_FILE}.tmp`;
  writeFileSync(tmp, JSON.stringify(db, null, 1));
  renameSync(tmp, DB_FILE);
}

export const nextId = (list) => list.reduce((max, x) => Math.max(max, x.id), 0) + 1;
export const nowIso = () => new Date().toISOString();
