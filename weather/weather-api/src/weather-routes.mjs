// OpenWeather routes served by the mock (GET only): current weather, 5 day / 3 hour forecast, geocoding, icons.
import { MockHttpError, foldText, intParam, json, raw } from '../../../_shared/mock-api-kit/http-mock-server.mjs';
import { weatherIconPng } from '../../../_shared/mock-api-kit/placeholder-png-images.mjs';
import { cities, distanceKm, nearestCities, round2, simulate, unitsOf } from './weather-simulation-model.mjs';

const owError = (status, message) => new MockHttpError(status, { cod: String(status), message });
const nowSec = () => Math.floor(Date.now() / 1000);
const NEAR_KM = 30;

function coordinate(url, name, max) {
  const v = Number(url.searchParams.get(name));
  if (!url.searchParams.get(name)?.trim() || !Number.isFinite(v) || Math.abs(v) > max) throw owError(400, `wrong ${name === 'lat' ? 'latitude' : 'longitude'}`);
  return v;
}

/**
 * q = "City", "City,CC" or "City,State,CC", matched without diacritics. A name matches from its start, so a search box
 * gets suggestions while typing ("han" finds Hanoi); exact names come first, then larger cities.
 */
function citiesByQuery(q, { exact = false } = {}) {
  const [name, ...rest] = q.split(',').map((p) => foldText(p.trim()));
  const country = rest.at(-1);
  const state = rest.length === 2 ? rest[0] : null;
  const names = (c) => [foldText(c.name), foldText(c.nameVi)];
  const hit = (c) => names(c).some((n) => (exact ? n === name : n.startsWith(name)));
  return cities
    .filter((c) => hit(c) && (!country || foldText(c.country) === country) && (!state || foldText(c.state ?? '') === state))
    .sort((a, b) => Number(names(b).includes(name)) - Number(names(a).includes(name)) || b.population - a.population);
}

/** Where the request points: lat/lon, q or id. `city` is the nearby named place, or null in the open. */
function locate(url) {
  const p = url.searchParams;
  if (p.has('lat') || p.has('lon')) {
    const lat = coordinate(url, 'lat', 90);
    const lon = coordinate(url, 'lon', 180);
    const near = nearestCities(lat, lon)[0];
    return { lat, lon, city: distanceKm(lat, lon, near.lat, near.lon) <= NEAR_KM ? near : null };
  }
  const q = p.get('q')?.trim();
  const id = p.get('id');
  if (!q && !id) throw owError(400, 'Nothing to geocode');
  const city = q ? citiesByQuery(q, { exact: true })[0] : cities.find((c) => String(c.id) === id);
  if (!city) throw owError(404, 'city not found');
  return { lat: city.lat, lon: city.lon, city };
}

const describe = (w, url) => ({
  id: w.condition.id, main: w.condition.main,
  description: (url.searchParams.get('lang') ?? 'en').toLowerCase() === 'vi' ? w.condition.vi : w.condition.en, icon: w.condition.icon,
});

function mainBlock(w, u) {
  return {
    temp: round2(u.temp(w.temp)), feels_like: round2(u.temp(w.feels)), temp_min: round2(u.temp(w.tempMin)), temp_max: round2(u.temp(w.tempMax)),
    pressure: w.pressure, humidity: w.humidity, sea_level: w.pressure, grnd_level: w.pressure - 4,
  };
}

const geoItem = (c) => ({
  name: c.name, local_names: { en: c.name, vi: c.nameVi }, lat: c.lat, lon: c.lon, country: c.country, ...(c.state ? { state: c.state } : {}),
});

function geoLimit(url) {
  const limit = intParam(url, 'limit', 5);
  return Number.isInteger(limit) && limit > 0 ? Math.min(limit, 5) : 5;
}

export function registerWeatherRoutes(router) {
  router.add('/data/2.5/weather', ({ url }) => {
    const at = locate(url);
    const t = nowSec();
    const w = simulate(at.lat, at.lon, t);
    const u = unitsOf(url);
    const tz = at.city?.timezone ?? Math.round(at.lon / 15) * 3600;
    return json({
      coord: { lon: at.lon, lat: at.lat }, weather: [describe(w, url)], base: 'stations', main: mainBlock(w, u), visibility: w.visibility,
      wind: { speed: round2(u.wind(w.wind)), deg: w.deg, gust: round2(u.wind(w.gust)) },
      ...(w.rain ? { rain: { '1h': w.rain } } : {}), ...(w.snow ? { snow: { '1h': w.snow } } : {}),
      clouds: { all: w.clouds }, dt: t - (t % 600),
      sys: { type: 1, id: 9300 + (at.city ? cities.indexOf(at.city) : 0), country: at.city?.country ?? '', sunrise: w.sunrise, sunset: w.sunset },
      timezone: tz, id: at.city?.id ?? 0, name: at.city?.name ?? '', cod: 200,
    });
  });
  router.add('/data/2.5/forecast', ({ url }) => {
    const at = locate(url);
    const cnt = intParam(url, 'cnt', 40);
    const u = unitsOf(url);
    const first = Math.floor(nowSec() / 10800) * 10800 + 10800;
    const points = Array.from({ length: Number.isInteger(cnt) && cnt > 0 ? Math.min(cnt, 40) : 40 }, (_, i) => {
      const t = first + i * 10800;
      const w = simulate(at.lat, at.lon, t);
      return {
        dt: t, main: { ...mainBlock(w, u), temp_kf: 0 }, weather: [describe(w, url)], clouds: { all: w.clouds },
        wind: { speed: round2(u.wind(w.wind)), deg: w.deg, gust: round2(u.wind(w.gust)) }, visibility: w.visibility, pop: w.pop,
        ...(w.rain ? { rain: { '3h': round2(w.rain * 2.4) } } : {}), ...(w.snow ? { snow: { '3h': round2(w.snow * 2.4) } } : {}),
        sys: { pod: w.day ? 'd' : 'n' }, dt_txt: new Date(t * 1000).toISOString().replace('T', ' ').slice(0, 19),
      };
    });
    const today = simulate(at.lat, at.lon, nowSec());
    const c = at.city;
    return json({
      cod: '200', message: 0, cnt: points.length, list: points,
      city: {
        id: c?.id ?? 0, name: c?.name ?? '', coord: { lat: at.lat, lon: at.lon }, country: c?.country ?? '', population: c?.population ?? 0,
        timezone: c?.timezone ?? Math.round(at.lon / 15) * 3600, sunrise: today.sunrise, sunset: today.sunset,
      },
    });
  });
  router.add('/geo/1.0/direct', ({ url }) => {
    const q = url.searchParams.get('q')?.trim();
    if (!q) throw owError(400, 'Nothing to geocode');
    return json(citiesByQuery(q).slice(0, geoLimit(url)).map(geoItem));
  });
  router.add('/geo/1.0/reverse', ({ url }) => {
    const lat = coordinate(url, 'lat', 90);
    const lon = coordinate(url, 'lon', 180);
    return json(nearestCities(lat, lon).filter((c) => distanceKm(lat, lon, c.lat, c.lon) <= 300).slice(0, geoLimit(url)).map(geoItem));
  });
  router.add('/img/wn/:file', ({ params }) => {
    const m = params.file.match(/^(0[1-4]|09|1[013]|50)([dn])(@[24]x)?\.png$/);
    if (!m) throw new MockHttpError(404, { cod: '404', message: 'Not found' });
    return raw(weatherIconPng(`${m[1]}${m[2]}`, m[3] === '@4x' ? 200 : m[3] === '@2x' ? 100 : 50), 'image/png');
  }, { asset: true });
}
