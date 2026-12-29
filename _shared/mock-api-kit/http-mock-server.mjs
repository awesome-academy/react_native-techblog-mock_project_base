// Shared HTTP shell for the four public-API mock servers: routing, CORS, delay, failure injection, logging.
import http from 'node:http';
import { renameKeys } from './rename-json-keys.mjs';

export const envNumber = (name, fallback) => {
  const raw = process.env[name];
  const v = Number(raw);
  return raw !== undefined && raw !== '' && Number.isFinite(v) ? v : fallback;
};

export class MockHttpError extends Error {
  constructor(status, body, headers = {}) {
    super(`HTTP ${status}`);
    Object.assign(this, { status, body, headers });
  }
}

export const json = (body, status = 200, headers = {}) => ({ status, body, headers });
export const raw = (bytes, contentType, headers = {}) => ({
  status: 200,
  raw: bytes,
  headers: { 'Content-Type': contentType, 'Cache-Control': 'public, max-age=86400', ...headers },
});

export function createRouter() {
  const routes = [];
  const add = (pattern, handler, { asset = false } = {}) =>
    routes.push({ handler, asset, re: new RegExp('^' + pattern.replace(/:(\w+)(?:\(([^)]+)\))?/g, (_, name, alt) => `(?<${name}>${alt ?? '[^/]+'})`) + '$') });
  const match = (path) => {
    for (const r of routes) {
      const m = path.match(r.re);
      if (m) return { handler: r.handler, asset: r.asset, params: m.groups ?? {} };
    }
    return null;
  };
  return { add, match };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Starts a GET-only mock API.
 * api.checkAuth(req, url) returns an error {status, body} or null; api.errors builds the provider's error bodies.
 * A request may force an error with the header `X-Mock-Fail: <status>` (e.g. 429, 500, 503).
 */
export function startMockServer({ name, defaultPort, router, checkAuth, errors, keyRenames = {}, publicPrefix = '' }) {
  const port = envNumber('PORT', defaultPort);
  const delayMs = envNumber('API_DELAY_MS', 300);
  const failRate = envNumber('API_FAIL_RATE', 0);
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, x-access-token, User-Agent, X-Mock-Fail, Content-Type',
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const send = (out) => {
      const body = out.raw ?? (out.body !== undefined ? JSON.stringify(renameKeys(out.body, keyRenames)) : undefined);
      const type = out.raw ? {} : out.body !== undefined ? { 'Content-Type': 'application/json; charset=utf-8' } : {};
      res.writeHead(out.status, { ...cors, ...type, ...(out.headers ?? {}) });
      res.end(body);
      if (!out.quiet) console.log(`${req.method} ${url.pathname}${url.search} -> ${out.status}`);
    };
    if (req.method === 'OPTIONS') return send({ status: 204 });
    try {
      if (url.pathname === '/health') return send(json({ ok: true, name }));
      const found = router.match(url.pathname);
      if (!found) return send(errors.notFound());
      if (req.method !== 'GET') return send(errors.methodNotAllowed());
      if (found.asset) return send({ ...(await found.handler({ req, url, params: found.params, base: baseOf(req, publicPrefix) })), quiet: true });
      await sleep(delayMs);
      const authError = checkAuth(req, url);
      if (authError) return send(authError);
      const forced = Number(req.headers['x-mock-fail']);
      if (forced >= 400) return send(errors.forced(forced));
      if (failRate > 0 && Math.random() < failRate) return send(errors.forced(503));
      send(await found.handler({ req, url, params: found.params, base: baseOf(req, publicPrefix) }));
    } catch (e) {
      if (e instanceof MockHttpError) return send({ status: e.status, body: e.body, headers: e.headers });
      console.error(e);
      send(errors.forced(500));
    }
  });

  server.listen(port, () => {
    console.log(`${name} chạy tại http://localhost:${port}${publicPrefix} (độ trễ ${delayMs} ms, tỉ lệ lỗi ${failRate})`);
  });
  return server;
}

const baseOf = (req, prefix) => (process.env.API_PUBLIC_URL ?? `http://${req.headers.host}`).replace(/\/+$/, '') + prefix;

export const intParam = (url, name, fallback) => {
  const raw = url.searchParams.get(name);
  if (raw === null || raw === '') return fallback;
  const v = Number(raw);
  return Number.isInteger(v) ? v : NaN;
};

export const foldText = (s) =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
