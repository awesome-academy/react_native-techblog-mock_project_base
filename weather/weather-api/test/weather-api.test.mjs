import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { compareToContract } from '../../../_shared/mock-api-kit/json-shape-contract.mjs';
import { isPng, loadContract, startServerForTest } from '../../../_shared/mock-api-kit/spawn-mock-server-for-tests.mjs';
import { cities, simulate } from '../src/weather-simulation-model.mjs';

const API_DIR = new URL('..', import.meta.url);
let srv;
let get;
before(async () => { srv = await startServerForTest(API_DIR); get = (p, h = {}) => srv.get(`${p}${p.includes('?') ? '&' : '?'}appid=any-key`, h); });
after(() => srv.stop());

// Optional in the provider's response: rain/snow only when it rains or snows.
const OPTIONAL = { 'current-weather': ['$.rain'] };

const conforms = async (path, contract) => {
  const res = await get(path);
  assert.equal(res.status, 200, path);
  assert.deepEqual(compareToContract(loadContract(API_DIR, contract), res.body, OPTIONAL[contract] ?? []), [], `${path} lệch ${contract}`);
  return res.body;
};

test('mọi endpoint trả đúng cấu trúc OpenWeather đã ghi trong contracts/', async () => {
  await conforms('/data/2.5/weather?lat=21.0285&lon=105.8542', 'current-weather');
  const forecast = await conforms('/data/2.5/forecast?q=Da%20Nang', 'forecast-5-day-3-hour');
  assert.equal(forecast.count, 40);
  await conforms('/geo/1.0/direct?q=Hue', 'geocoding-direct');
  await conforms('/geo/1.0/reverse?lat=16.05&lon=108.2', 'geocoding-direct');
});

test('đơn vị: standard (K), metric (°C), imperial (°F) cùng một nhiệt độ', async () => {
  const at = (units) => get(`/data/2.5/weather?q=Hanoi${units ? `&units=${units}` : ''}`).then((r) => r.body.readings.temp);
  const [k, c, f] = await Promise.all([at(''), at('metric'), at('imperial')]);
  assert.ok(Math.abs(k - 273.15 - c) < 0.02);
  assert.ok(Math.abs(c * 1.8 + 32 - f) < 0.05);
});

test('lang=vi trả mô tả tiếng Việt, mặc định tiếng Anh', async () => {
  const vi = (await get('/data/2.5/weather?q=Hanoi&lang=vi')).body.conditions[0].description;
  const en = (await get('/data/2.5/weather?q=Hanoi')).body.conditions[0].description;
  assert.notEqual(vi, en);
  assert.match(en, /^[a-z ]+$/);
});

test('dự báo: 40 mốc cách nhau 3 giờ, tăng dần; cnt giới hạn số mốc; có ngày mưa để thử icon', async () => {
  const { points: list, city } = (await get('/data/2.5/forecast?q=Ho%20Chi%20Minh%20City')).body;
  assert.equal(city.utc_offset, 25200);
  list.slice(1).forEach((p, i) => assert.equal(p.time - list[i].time, 10800));
  assert.equal((await get('/data/2.5/forecast?q=Hanoi&cnt=8')).body.points.length, 8);
  const mains = new Set(cities.flatMap((c) => Array.from({ length: 40 }, (_, i) => simulate(c.lat, c.lon, 1798500000 + i * 10800).condition.main)));
  for (const m of ['Clear', 'Clouds', 'Rain', 'Thunderstorm', 'Snow', 'Mist']) assert.ok(mains.has(m), m);
});

test('cùng nơi, cùng khung 3 giờ thì cùng thời tiết (dữ liệu ổn định khi kéo để làm mới)', async () => {
  const a = await get('/data/2.5/weather?q=Tokyo');
  const b = await get('/data/2.5/weather?q=Tokyo');
  assert.deepEqual(a.body.main, b.body.main);
});

test('geocoding: tên trùng trả nhiều nước; "City,CC" lọc nước; limit tối đa 5; tìm không dấu', async () => {
  assert.equal((await get('/geo/1.0/direct?q=Kingston')).body.length, 2);
  assert.deepEqual((await get('/geo/1.0/direct?q=Kingston,JM')).body.map((c) => c.country), ['JM']);
  assert.equal((await get('/geo/1.0/direct?q=Kingston&limit=1')).body.length, 1);
  assert.equal((await get('/geo/1.0/direct?q=Da%20Lat')).body[0].names.vi, 'Đà Lạt');
  assert.equal((await get('/geo/1.0/direct?q=Đà%20Nẵng')).body[0].name, 'Da Nang');
  assert.deepEqual((await get('/geo/1.0/direct?q=Atlantis')).body, []);
  assert.deepEqual((await get('/geo/1.0/direct?q=han')).body.map((c) => c.name), ['Hanoi']);
  assert.equal((await get('/geo/1.0/direct?q=ho%20chi')).body[0].name, 'Ho Chi Minh City');
  assert.equal((await get('/geo/1.0/direct?q=da')).body[0].name, 'Da Nang');
  assert.equal((await get('/data/2.5/weather?q=Han')).status, 404);
  assert.equal((await get('/geo/1.0/reverse?lat=21.03&lon=105.85&limit=5')).body[0].name, 'Hanoi');
});

test('lỗi giống OpenWeather: thiếu appid 401, thành phố lạ 404, thiếu tham số 400, ép 429', async () => {
  const noKey = await srv.get('/data/2.5/weather?q=Hanoi', {});
  assert.equal(noKey.status, 401);
  assert.equal(noKey.body.code, 401);
  const missing = await get('/data/2.5/weather?q=Atlantis');
  assert.deepEqual([missing.status, missing.body], [404, { code: '404', message: 'city not found' }]);
  assert.equal((await get('/data/2.5/weather')).body.message, 'Nothing to geocode');
  assert.equal((await get('/data/2.5/weather?lat=95&lon=0')).body.message, 'wrong latitude');
  assert.equal((await get('/data/2.5/weather?q=Hanoi', { 'X-Mock-Fail': '429' })).status, 429);
});

test('ngoài biển xa: name rỗng; icon @2x là PNG 100×100 không cần appid', async () => {
  assert.equal((await get('/data/2.5/weather?lat=0&lon=-140')).body.name, '');
  const icon = await srv.get('/img/wn/10d@2x.png', {});
  assert.ok(isPng(icon.body));
  assert.equal(icon.body.readUInt32BE(16), 100);
  assert.equal((await srv.get('/img/wn/99x@2x.png', {})).status, 404);
});
