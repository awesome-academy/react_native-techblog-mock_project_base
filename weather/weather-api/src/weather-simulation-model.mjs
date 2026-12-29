// Deterministic simulated weather for any coordinate and time: same place + same 3-hour slot → same weather.
import { hashString, seededRandom } from '../../../_shared/mock-api-kit/seeded-random.mjs';
import { CITIES, CONDITIONS } from './weather-cities-and-conditions.mjs';

export const cities = CITIES.map(([name, nameVi, state, country, lat, lon, utc, population], i) => ({
  id: 1580100 + i * 13, name, nameVi, state, country, lat, lon, timezone: Math.round(utc * 3600), population,
}));

const DEG = Math.PI / 180;
const SLOT = 3 * 3600;

export function distanceKm(lat1, lon1, lat2, lon2) {
  const a = Math.sin(((lat2 - lat1) * DEG) / 2) ** 2 + Math.cos(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.sin(((lon2 - lon1) * DEG) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

export const nearestCities = (lat, lon) => [...cities].sort((a, b) => distanceKm(lat, lon, a.lat, a.lon) - distanceKm(lat, lon, b.lat, b.lon));

/** Sunrise and sunset (UTC seconds) for the local day containing t, from solar declination. */
export function sunTimes(lat, lon, t) {
  const day = Math.floor(t / 86400);
  const doy = Math.floor((t - Date.UTC(new Date(t * 1000).getUTCFullYear(), 0, 1) / 1000) / 86400);
  const decl = -23.44 * DEG * Math.cos((2 * Math.PI * (doy + 10)) / 365);
  const cosH = -Math.tan(lat * DEG) * Math.tan(decl);
  const halfDay = cosH <= -1 ? 12 : cosH >= 1 ? 0 : (Math.acos(cosH) / DEG / 15);
  const noon = day * 86400 + (12 - lon / 15) * 3600;
  return { sunrise: Math.round(noon - halfDay * 3600), sunset: Math.round(noon + halfDay * 3600) };
}

function pickCondition(rnd, lat, tempC) {
  const r = rnd.next();
  const tropical = Math.abs(lat) < 23;
  if (r < 0.3) return 800;
  if (r < 0.45) return 801;
  if (r < 0.58) return 802;
  if (r < 0.68) return 803;
  if (r < 0.74) return 804;
  if (r < 0.78) return 701;
  if (tempC < 1) return r < 0.9 ? 600 : 601;
  if (r < 0.86) return 500;
  if (r < 0.91) return tropical ? 521 : 501;
  if (r < 0.95) return 502;
  return tropical && r < 0.98 ? 211 : 200;
}

/** Weather in metric units (°C, m/s) at a coordinate and time. */
export function simulate(lat, lon, t) {
  const slot = Math.floor(t / SLOT);
  const rnd = seededRandom(hashString(`${lat.toFixed(2)}|${lon.toFixed(2)}|${slot}`));
  const doy = (t / 86400) % 365.25;
  const season = Math.cos((2 * Math.PI * (doy - 196)) / 365.25) * (lat >= 0 ? 1 : -1);
  const localHour = ((t / 3600 + lon / 15) % 24 + 24) % 24;
  const daily = Math.cos((2 * Math.PI * (localHour - 15)) / 24);
  const base = 30 - 0.42 * Math.abs(lat) + season * Math.min(18, Math.abs(lat) * 0.35);
  const temp = base + daily * 4 + rnd.float(-1.5, 1.5, 2);
  const id = pickCondition(rnd, lat, temp);
  const [main, en, vi, icon] = CONDITIONS[id];
  const humidity = Math.min(100, Math.round((['Rain', 'Thunderstorm', 'Mist'].includes(main) ? 82 : 58) + rnd.int(-12, 14)));
  const wind = rnd.float(0.4, main === 'Thunderstorm' ? 14 : 7, 2);
  const { sunrise, sunset } = sunTimes(lat, lon, t);
  const day = t >= sunrise && t < sunset;
  return {
    temp, feels: temp + (temp > 26 ? (humidity - 50) * 0.08 : -wind * 0.6), tempMin: temp - rnd.float(0.2, 2, 2), tempMax: temp + rnd.float(0.2, 2, 2),
    pressure: rnd.int(998, 1024), humidity, wind, deg: rnd.int(0, 359), gust: wind * rnd.float(1.1, 1.9, 2),
    clouds: id === 800 ? rnd.int(0, 5) : id === 801 ? rnd.int(11, 25) : id === 802 ? rnd.int(26, 50) : rnd.int(51, 100),
    visibility: main === 'Mist' ? rnd.int(1500, 5000) : main === 'Rain' || main === 'Snow' ? rnd.int(6000, 10000) : 10000,
    pop: ['Rain', 'Thunderstorm', 'Snow'].includes(main) ? rnd.float(0.45, 1, 2) : rnd.float(0, 0.3, 2),
    rain: main === 'Rain' || main === 'Thunderstorm' ? rnd.float(0.1, id === 502 ? 9 : 3, 2) : null,
    snow: main === 'Snow' ? rnd.float(0.1, 2, 2) : null,
    condition: { id, main, en, vi, icon: `${icon}${day ? 'd' : 'n'}` }, sunrise, sunset, day,
  };
}

const UNIT = {
  standard: { temp: (c) => c + 273.15, wind: (v) => v },
  metric: { temp: (c) => c, wind: (v) => v },
  imperial: { temp: (c) => c * 1.8 + 32, wind: (v) => v * 2.23694 },
};
export const unitsOf = (url) => UNIT[url.searchParams.get('units')] ?? UNIT.standard;
export const round2 = (v) => Math.round(v * 100) / 100;
