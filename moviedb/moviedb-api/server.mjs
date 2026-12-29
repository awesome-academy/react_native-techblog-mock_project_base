// Movie DB mock API: same paths and JSON shape as TMDB v3, fictional data, runs offline on the student's machine.
import { createRouter, startMockServer } from '../../_shared/mock-api-kit/http-mock-server.mjs';
import { notFound, registerMovieDbRoutes } from './src/moviedb-routes.mjs';

import { MOVIEDB_KEY_RENAMES } from './src/moviedb-response-key-renames.mjs';

const router = createRouter();
registerMovieDbRoutes(router);

const body = (status, code, message) => ({ status, body: { status_code: code, status_message: message, success: false } });
const FORCED = {
  401: [7, 'Invalid API key: You must be granted a valid key.'],
  404: [34, 'The resource you requested could not be found.'],
  429: [25, 'Your request count (#) is over the allowed limit of (40).'],
  500: [11, 'Internal error: Something went wrong on the mock server.'],
  503: [9, 'Service offline: This service is temporarily offline, try again later.'],
};

startMockServer({
  name: 'Movie DB API (giả lập TMDB)',
  defaultPort: 4201,
  router,
  keyRenames: MOVIEDB_KEY_RENAMES,
  checkAuth(req, url) {
    const bearer = /^Bearer\s+\S+/i.test(req.headers.authorization ?? '');
    return bearer || url.searchParams.get('api_key') ? null : body(401, ...FORCED[401]);
  },
  errors: {
    notFound: () => { const e = notFound(); return { status: e.status, body: e.body }; },
    methodNotAllowed: () => body(405, 3, 'Authentication failed: You do not have permissions to access the service.'),
    forced: (status) => body(status, ...(FORCED[status] ?? FORCED[500])),
  },
});
