// CryptoCurrency mock API: same paths and JSON shape as Coinranking v2, fictional coins with simulated prices.
import { createRouter, startMockServer } from '../../_shared/mock-api-kit/http-mock-server.mjs';
import { registerCryptoRoutes } from './src/crypto-routes.mjs';

import { CRYPTO_KEY_RENAMES } from './src/crypto-response-key-renames.mjs';

const router = createRouter();
registerCryptoRoutes(router);

const gateway = (status, code, message) => ({ status, body: { status: status >= 500 ? 'error' : 'fail', code, message } });
const FORCED = {
  401: ['UNAUTHORIZED', 'This request requires a valid API key. Send it in the x-access-token header.'],
  403: ['FORBIDDEN', 'Your plan does not include this endpoint.'],
  429: ['RATE_LIMIT_EXCEEDED', 'You have reached the rate limit for your plan. Try again in a moment.'],
  500: ['UNKNOWN_ERROR', 'An unexpected server error occurred.'],
  502: ['BAD_GATEWAY', 'The upstream service was unavailable.'],
  503: ['BAD_GATEWAY', 'The upstream service was unavailable.'],
};

startMockServer({
  name: 'CryptoCurrency API (giả lập Coinranking)',
  defaultPort: 4202,
  router,
  keyRenames: CRYPTO_KEY_RENAMES,
  checkAuth: (req) => (String(req.headers['x-access-token'] ?? '').trim() ? null : gateway(401, ...FORCED[401])),
  errors: {
    notFound: () => gateway(404, 'NOT_FOUND', 'The requested route does not exist.'),
    methodNotAllowed: () => gateway(404, 'NOT_FOUND', 'The requested route does not exist.'),
    forced: (status) => gateway(status, ...(FORCED[status] ?? FORCED[500])),
  },
});
