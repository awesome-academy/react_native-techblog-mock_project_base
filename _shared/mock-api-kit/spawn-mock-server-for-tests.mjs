// Test helper: starts one mock server on a random port with no delay and returns a small fetch client.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

export async function startServerForTest(apiDir) {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ['server.mjs'], { cwd: apiDir, env: { ...process.env, PORT: String(port), API_DELAY_MS: '0', API_FAIL_RATE: '0' }, stdio: 'ignore' });
  for (let i = 0; i < 50; i += 1) {
    try {
      if ((await fetch(`${base}/health`)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  const get = async (path, headers = {}) => {
    const res = await fetch(base + path, { headers });
    const type = res.headers.get('content-type') ?? '';
    const body = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, body, type };
  };
  return { base, get, stop: () => child.kill() };
}

export const loadContract = (apiDir, name) => JSON.parse(readFileSync(new URL(`contracts/${name}.shape.json`, apiDir), 'utf8')).shape;
export const isPng = (buf) => Buffer.isBuffer(buf) && buf.subarray(1, 4).toString() === 'PNG';
