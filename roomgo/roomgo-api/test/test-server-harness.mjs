import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach } from 'node:test';

export const PASSWORD = 'test-password';
export const JWT_SECRET = 'test-jwt-secret';
const TZ_MS = 7 * 3600e3;
const USERS = { an: 1, binh: 2, chi: 3, dung: 4, hoa: 5, khanh: 6 };

export function startTestServer() {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const base = `http://127.0.0.1:${port}`;
  const dataDir = mkdtempSync(join(tmpdir(), 'roomgo-'));
  const tokens = {};
  let server;

  async function api(path, { method = 'GET', token, body, headers = {} } = {}) {
    const res = await fetch(`${base}/api/v1${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }

  const as = (who) => (path, opts = {}) => api(path, { ...opts, token: tokens[who] });
  const setClock = (iso) => api('/__clock', { method: 'POST', body: { now: iso } });

  before(async () => {
    server = spawn(process.execPath, ['server.mjs'], {
      cwd: new URL('..', import.meta.url),
      env: {
        ...process.env, PORT: String(port), API_DELAY_MS: '0', API_ALLOW_RESET: '1',
        API_DATA_DIR: dataDir, API_DEMO_PASSWORD: PASSWORD, API_JWT_SECRET: JWT_SECRET,
      },
      stdio: 'ignore',
    });
    for (let i = 0; i < 50; i += 1) {
      try {
        if ((await fetch(`${base}/api/v1/health`)).ok) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
  });

  beforeEach(async () => {
    await api('/__reset', { method: 'POST' });
    for (const name of Object.keys(USERS)) {
      const res = await api('/auth/login', { method: 'POST', body: { email: `${name}@roomgo.dev`, password: PASSWORD } });
      tokens[name] = res.body.accessToken;
    }
  });

  after(() => {
    server.kill();
    rmSync(dataDir, { recursive: true, force: true });
  });

  return { api, as, setClock, tokens };
}

export function localDay(offsetDays) {
  return new Date(Date.now() + TZ_MS + offsetDays * 864e5).toISOString().slice(0, 10);
}

export function at(offsetDays, time) {
  return new Date(Date.parse(`${localDay(offsetDays)}T${time}:00.000Z`) - TZ_MS).toISOString();
}

export const minutesFrom = (iso, minutes) => new Date(Date.parse(iso) + minutes * 60e3).toISOString();

export function signToken(payload) {
  const b64u = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const head = `${b64u({ alg: 'HS256', typ: 'JWT' })}.${b64u(payload)}`;
  return `${head}.${createHmac('sha256', JWT_SECRET).update(head).digest('base64url')}`;
}
