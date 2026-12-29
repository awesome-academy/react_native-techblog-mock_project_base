import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { compareToContract } from '../../../_shared/mock-api-kit/json-shape-contract.mjs';
import { isPng, loadContract, startServerForTest } from '../../../_shared/mock-api-kit/spawn-mock-server-for-tests.mjs';

const API_DIR = new URL('..', import.meta.url);
const KEY = { 'x-access-token': 'any-key' };
let srv;
let get;
before(async () => { srv = await startServerForTest(API_DIR); get = (p, h = KEY) => srv.get(p, h); });
after(() => srv.stop());

const conforms = async (path, contract) => {
  const res = await get(path);
  assert.equal(res.status, 200, path);
  assert.deepEqual(compareToContract(loadContract(API_DIR, contract), res.body), [], `${path} lệch ${contract}`);
  return res.body;
};

test('mọi endpoint trả đúng cấu trúc Coinranking đã ghi trong contracts/', async () => {
  const list = await conforms('/v2/coins?limit=20', 'coins');
  const uuid = list.data.coins[0].id;
  await conforms(`/v2/coin/${uuid}`, 'coin-details');
  await conforms(`/v2/coin/${uuid}/price-history?timePeriod=7d`, 'coin-price-history');
  await conforms('/v2/search-suggestions?query=a', 'search-suggestions');
  await conforms('/v2/reference-currencies', 'reference-currencies');
  await conforms('/v2/tags', 'tags');
});

test('phân trang limit/offset và cursor đi hết 40 coin, không trùng', async () => {
  const seen = [];
  for (let offset = 0; offset < 60; offset += 20) {
    const { body } = await get(`/v2/coins?limit=20&offset=${offset}`);
    seen.push(...body.data.coins.map((c) => c.id));
    assert.equal(body.pagination.hasNextPage, offset + 20 < 40);
  }
  assert.equal(seen.length, 40);
  assert.equal(new Set(seen).size, 40);
  const first = (await get('/v2/coins?limit=25')).body;
  const second = (await get(`/v2/coins?limit=25&cursor=${first.pagination.nextCursor}`)).body;
  assert.equal(second.data.coins.length, 15);
  assert.equal(second.pagination.hasNextPage, false);
  assert.equal((await get('/v2/coins?limit=101')).status, 422);
  assert.equal((await get(`/v2/coins?limit=20&offset=0&cursor=${first.pagination.nextCursor}`)).body.type, 'PAGINATION_CONFLICT');
  assert.equal((await get(`/v2/coins?orderBy=price&cursor=${first.pagination.nextCursor}`)).body.type, 'CURSOR_MISMATCH');
});

const ORDER_PARAM = { changePercent: 'change', volume24h: '24hVolume', marketValue: 'marketCap' };

test('top theo change, 24hVolume, marketCap sắp xếp đúng chiều', async () => {
  for (const orderBy of ['changePercent', 'volume24h', 'marketValue']) {
    const coins = (await get(`/v2/coins?orderBy=${ORDER_PARAM[orderBy]}&limit=10`)).body.data.coins.map((c) => Number(c[orderBy]));
    assert.deepEqual(coins, [...coins].sort((a, b) => b - a), orderBy);
  }
});

test('lọc theo tags[] (DeFi, Stablecoins, Layer-1, Meme); tag lạ báo TAG_UNAVAILABLE', async () => {
  for (const tag of ['defi', 'stablecoin', 'layer-1', 'meme']) {
    const { body } = await get(`/v2/coins?tags[]=${tag}&limit=100`);
    assert.ok(body.data.coins.length > 0, tag);
    for (const c of body.data.coins) assert.ok((await get(`/v2/coin/${c.id}`)).body.data.coin.tags.includes(tag));
  }
  assert.equal((await get('/v2/coins?tags[]=khong-co')).body.type, 'TAG_UNAVAILABLE');
});

test('giá theo đồng tham chiếu: EUR nhỏ hơn USD; uuid tham chiếu lạ báo lỗi', async () => {
  const usd = (await get('/v2/coins?limit=1')).body.data.coins[0];
  const eur = (await get('/v2/coins?limit=1&referenceCurrencyUuid=5k-_VTxqtCEI')).body.data.coins[0];
  assert.ok(Number(eur.price) < Number(usd.price));
  assert.equal((await get('/v2/coins?referenceCurrencyUuid=khong-co')).body.type, 'REFERENCE_UNAVAILABLE');
});

test('lịch sử giá: mới nhất đứng đầu, change khớp điểm đầu và cuối', async () => {
  const uuid = (await get('/v2/coins?limit=1')).body.data.coins[0].id;
  const { history, changePercent: change } = (await get(`/v2/coin/${uuid}/price-history?timePeriod=24h`)).body.data;
  assert.ok(history.length > 200);
  assert.ok(history[0].timestamp > history.at(-1).timestamp);
  const expected = ((Number(history[0].price) - Number(history.at(-1).price)) / Number(history.at(-1).price)) * 100;
  assert.equal(change, expected.toFixed(2));
  assert.equal((await get(`/v2/coin/${uuid}/price-history?timePeriod=2d`)).status, 422);
});

test('mô tả coin là HTML; có coin thiếu mô tả, thiếu màu và icon SVG', async () => {
  const coins = (await get('/v2/coins?limit=100')).body.data.coins;
  const details = await Promise.all(coins.map((c) => get(`/v2/coin/${c.id}`).then((r) => r.body.data.coin)));
  assert.ok(details.some((d) => d.description?.startsWith('<p>')));
  assert.ok(details.some((d) => d.description === null));
  assert.ok(coins.some((c) => c.color === null));
  assert.ok(coins.some((c) => c.icon.endsWith('.svg')));
  const png = await srv.get(new URL(coins.find((c) => c.icon.endsWith('.png')).icon).pathname);
  assert.ok(isPng(png.body));
});

test('tìm kiếm theo tên hoặc ký hiệu; lỗi giống Coinranking', async () => {
  const found = (await get('/v2/search-suggestions?query=pho&types[]=coins')).body.data.coins;
  assert.ok(found.some((c) => c.symbol === 'PHOT'));
  const noKey = await get('/v2/coins', {});
  assert.equal(noKey.status, 401);
  assert.equal(noKey.body.code, 'UNAUTHORIZED');
  assert.equal((await get('/v2/coin/khong-co')).body.type, 'COIN_NOT_FOUND');
  const limited = await get('/v2/coins', { ...KEY, 'X-Mock-Fail': '429' });
  assert.equal(limited.status, 429);
  assert.equal(limited.body.code, 'RATE_LIMIT_EXCEEDED');
});
