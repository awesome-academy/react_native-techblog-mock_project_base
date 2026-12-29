// Weather mock API: same paths and JSON shape as OpenWeather (current, 5 day / 3 hour, geocoding), simulated weather.
import { createRouter, startMockServer } from '../../_shared/mock-api-kit/http-mock-server.mjs';
import { registerWeatherRoutes } from './src/weather-routes.mjs';

import { WEATHER_KEY_RENAMES } from './src/weather-response-key-renames.mjs';

const router = createRouter();
registerWeatherRoutes(router);

const FORCED = {
  401: 'Invalid API key. Send the appid query parameter (any non-empty value works on this mock).',
  429: 'Too many requests. Wait a moment and try again.',
  500: 'Internal error',
};
const owBody = (status, message, numeric = false) => ({ status, body: { cod: numeric ? status : String(status), message } });

startMockServer({
  name: 'Weather API (giả lập OpenWeather)',
  defaultPort: 4204,
  router,
  keyRenames: WEATHER_KEY_RENAMES,
  checkAuth: (req, url) => (url.searchParams.get('appid')?.trim() ? null : owBody(401, FORCED[401], true)),
  errors: {
    notFound: () => owBody(404, 'Internal error'),
    methodNotAllowed: () => owBody(405, 'Method Not Allowed'),
    forced: (status) => owBody(status, FORCED[status] ?? FORCED[500], status === 401 || status === 429),
  },
});
