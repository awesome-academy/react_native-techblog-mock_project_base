import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const PASSWORD = 'test-password';
export const EMAILS = {
  an: 'an@lunchhub.dev', binh: 'binh@lunchhub.dev', chi: 'chi@lunchhub.dev', dung: 'dung@lunchhub.dev',
  hoa: 'hoa@lunchhub.dev', khoa: 'khoa@lunchhub.dev', hai: 'hai@lunchhub.dev',
};

export const localDate = (offsetDays = 0) => new Date(Date.now() + 7 * 3600e3 + offsetDays * 86400e3).toISOString().slice(0, 10);

export async function startTestServer(env = {}) {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const base = `http://127.0.0.1:${port}`;
  const dataDir = mkdtempSync(join(tmpdir(), 'lunchhub-'));
  const server = spawn(process.execPath, ['server.mjs'], {
    cwd: new URL('../..', import.meta.url),
    env: {
      ...process.env, PORT: String(port), API_DELAY_MS: '0', API_ALLOW_RESET: '1', API_DATA_DIR: dataDir,
      API_DEMO_PASSWORD: PASSWORD, API_UTC_OFFSET: '+07:00', API_ORDER_CUTOFF: '00:00', ...env,
    },
    stdio: 'ignore',
  });
  for (let i = 0; i < 50; i += 1) {
    try {
      if ((await fetch(`${base}/api/v1/health`)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }

  async function api(path, { method = 'GET', token, body, headers = {} } = {}) {
    const isJson = body !== undefined && !(body instanceof FormData) && !(body instanceof Uint8Array);
    const res = await fetch(`${base}/api/v1${path}`, {
      method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(isJson ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: isJson ? JSON.stringify(body) : body,
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }

  const loginSession = async (who) => (await api('/auth/login', { method: 'POST', body: { email: EMAILS[who], password: PASSWORD } })).body;

  async function resetAndLogin() {
    await api('/__reset', { method: 'POST' });
    const tokens = {};
    for (const who of Object.keys(EMAILS)) tokens[who] = (await loginSession(who)).accessToken;
    return tokens;
  }

  const stop = () => {
    server.kill();
    rmSync(dataDir, { recursive: true, force: true });
  };

  return { base, api, loginSession, resetAndLogin, stop };
}
