import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach } from 'node:test';

export const PASSWORD = 'test-password';
export const EMAILS = {
  an: 'an@gearlend.dev', binh: 'binh@gearlend.dev', chi: 'chi@gearlend.dev', duc: 'duc@gearlend.dev',
  giang: 'giang@gearlend.dev', hieu: 'hieu@gearlend.dev', khanh: 'khanh@gearlend.dev',
};

export const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400e3).toISOString().slice(0, 10);

// Starts one server per test file on a random port with a temp data dir; resets data and logs everyone in before each test.
export function useTestServer({ env = {} } = {}) {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const base = `http://127.0.0.1:${port}`;
  const dataDir = mkdtempSync(join(tmpdir(), 'gearlend-'));
  const ctx = { base, tokens: {}, sessions: {}, today: null };
  let server;

  ctx.api = async (path, { method = 'GET', token, body, headers = {} } = {}) => {
    const isJson = body !== undefined && !(body instanceof FormData) && !(body instanceof Uint8Array);
    const res = await fetch(base + path, {
      method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(isJson ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: isJson ? JSON.stringify(body) : body,
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };
  ctx.as = (who, path, options = {}) => ctx.api(`/api/v1${path}`, { ...options, token: ctx.tokens[who] });
  ctx.post = (who, path, body, headers) => ctx.as(who, path, { method: 'POST', body: body ?? {}, headers });
  ctx.uploadPhoto = async (who) => {
    const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
    return (await ctx.as(who, '/uploads', { method: 'POST', body: png, headers: { 'Content-Type': 'image/png' } })).body;
  };

  before(async () => {
    server = spawn(process.execPath, ['server.mjs'], {
      cwd: new URL('../..', import.meta.url),
      env: { ...process.env, PORT: String(port), API_DELAY_MS: '0', API_ALLOW_RESET: '1', API_DATA_DIR: dataDir, API_DEMO_PASSWORD: PASSWORD, ...env },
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
    await ctx.api('/api/v1/__reset', { method: 'POST' });
    ctx.today = (await ctx.api('/api/v1/health')).body.today;
    for (const [who, email] of Object.entries(EMAILS)) {
      const session = (await ctx.api('/api/v1/auth/login', { method: 'POST', body: { email, password: PASSWORD } })).body;
      ctx.sessions[who] = session;
      ctx.tokens[who] = session.accessToken;
    }
  });

  after(() => {
    server.kill();
    rmSync(dataDir, { recursive: true, force: true });
  });

  return ctx;
}
