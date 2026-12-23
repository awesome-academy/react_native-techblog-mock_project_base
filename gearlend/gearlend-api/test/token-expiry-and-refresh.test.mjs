import assert from 'node:assert/strict';
import { test } from 'node:test';
import { useTestServer } from './helpers/test-server-and-api-client.mjs';

const t = useTestServer({ env: { API_ACCESS_TTL_SEC: '2' } });

test('access token hết hạn trả 401 TOKEN_EXPIRED; refresh rồi gọi lại thì thành công', async () => {
  assert.equal((await t.as('an', '/me')).status, 200);
  await new Promise((r) => setTimeout(r, 3100));
  const expired = await t.as('an', '/loans');
  assert.equal(expired.status, 401);
  assert.equal(expired.body.error.code, 'TOKEN_EXPIRED');
  const refreshed = await t.api('/api/v1/auth/refresh', { method: 'POST', body: { refreshToken: t.sessions.an.refreshToken } });
  assert.equal(refreshed.status, 200);
  assert.ok(Date.parse(refreshed.body.expiresAt) > Date.now());
  assert.equal((await t.api('/api/v1/loans', { token: refreshed.body.accessToken })).status, 200);
});
