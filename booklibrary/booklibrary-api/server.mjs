// Book Library mock API: same paths and JSON shape as Open Library (and its covers service), fictional books.
import { createRouter, startMockServer } from '../../_shared/mock-api-kit/http-mock-server.mjs';
import { registerBookLibraryRoutes } from './src/booklibrary-routes.mjs';

import { BOOKLIBRARY_KEY_RENAMES } from './src/booklibrary-response-key-renames.mjs';

const router = createRouter();
registerBookLibraryRoutes(router);

const errorBody = (status, title) => ({ status, body: { error: title.toLowerCase().replace(/\s+/g, '_'), message: title } });
const FORCED = { 429: 'Too Many Requests', 500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable' };

startMockServer({
  name: 'Book Library API (giả lập Open Library)',
  defaultPort: 4203,
  router,
  keyRenames: BOOKLIBRARY_KEY_RENAMES,
  checkAuth: () => null,
  errors: {
    notFound: () => ({ status: 404, body: { error: 'notfound' } }),
    methodNotAllowed: () => ({ status: 405, body: { error: 'method_not_allowed' } }),
    forced: (status) => errorBody(status, FORCED[status] ?? FORCED[500]),
  },
});
