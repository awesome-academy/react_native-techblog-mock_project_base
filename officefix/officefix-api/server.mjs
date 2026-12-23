// OfficeFix API: backend Trainer cấp sẵn cho Mock Project React Native. Học viên không sửa thư mục này.
import http from 'node:http';
import { CORS_ORIGIN, DATA_DIR, DELAY_MS, FAIL_RATE, PORT } from './src/config.mjs';
import { loadDb } from './src/data-store.mjs';
import { ApiError, baseUrl, createRouter } from './src/http-kit.mjs';
import { registerAccountRoutes } from './src/routes-account-and-notifications.mjs';
import { registerCatalogRoutes } from './src/routes-catalog-uploads-stats.mjs';
import { registerTicketRoutes } from './src/routes-tickets.mjs';

loadDb();
const router = createRouter();
registerAccountRoutes(router);
registerTicketRoutes(router);
registerCatalogRoutes(router);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const CORS = {
  'Access-Control-Allow-Origin': CORS_ORIGIN,
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key',
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const send = (status, body, headers = {}, raw) => {
    const json = body !== undefined ? { 'Content-Type': 'application/json; charset=utf-8' } : {};
    res.writeHead(status, { ...CORS, ...json, ...headers });
    res.end(raw ?? (body !== undefined ? JSON.stringify(body) : undefined));
    console.log(`${req.method} ${url.pathname}${url.search} -> ${status}`);
  };
  const sendError = (status, code, message, fields, headers) =>
    send(status, { error: { code, message, ...(fields ? { fields } : {}) } }, headers);

  if (req.method === 'OPTIONS') return send(204);
  try {
    const found = router.match(req.method, url.pathname);
    if (found.notFound) return sendError(404, 'NOT_FOUND', 'Không có route này');
    if (found.allow) return sendError(405, 'METHOD_NOT_ALLOWED', 'Method không được hỗ trợ', undefined, { Allow: found.allow.join(', ') });
    const isApi = url.pathname.startsWith('/api/') && url.pathname !== '/api/v1/health';
    if (isApi) await sleep(DELAY_MS);
    if (isApi && FAIL_RATE > 0 && Math.random() < FAIL_RATE) return sendError(503, 'SERVICE_UNAVAILABLE', 'Máy chủ tạm thời quá tải, thử lại sau');
    const out = await found.handler({ req, url, params: found.params, base: baseUrl(req) });
    send(out.status, out.body, out.headers, out.raw);
  } catch (e) {
    if (e instanceof ApiError) return sendError(e.status, e.code, e.message, e.fields);
    console.error(e);
    sendError(500, 'INTERNAL', 'Lỗi máy chủ');
  }
});

server.listen(PORT, () => {
  console.log(`OfficeFix API chạy tại http://localhost:${PORT}/api/v1 (độ trễ ${DELAY_MS} ms, dữ liệu: ${DATA_DIR})`);
});
