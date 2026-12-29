// Coinranking v2 routes served by the mock (GET only): coins, coin, price history, search, references, tags, icons.
import { MockHttpError, foldText, json, raw } from '../../../_shared/mock-api-kit/http-mock-server.mjs';
import { hexToRgb, placeholderPng } from '../../../_shared/mock-api-kit/placeholder-png-images.mjs';
import { PERIODS, fmt, history, marketCapUsd, nowSec, priceIn, usdPrice, volume24h } from './crypto-price-model.mjs';
import { coinByUuid, coinDetails, coinListItem, coins, ranks, referenceCurrencies, referenceOf, tagObjects } from './crypto-response-views.mjs';

const fail = (status, type, message) => new MockHttpError(status, { status: 'fail', type, message });
export const coinNotFound = () => fail(404, 'COIN_NOT_FOUND', 'Coin not found');
const ORDER = { price: (c, t) => usdPrice(c, t), marketCap: marketCapUsd, '24hVolume': volume24h, listedAt: (c) => c.listedOffsetDays };

const list = (url, name) => url.searchParams.getAll(`${name}[]`).concat(url.searchParams.getAll(name)).flatMap((v) => v.split(',')).filter(Boolean);

function reference(url) {
  const ref = referenceOf(url.searchParams.get('referenceCurrencyUuid'));
  if (!ref) throw fail(422, 'REFERENCE_UNAVAILABLE', 'Reference currency not available');
  return ref;
}

function period(url, allowAll = false) {
  const p = url.searchParams.get('timePeriod') ?? '24h';
  if (!(p in PERIODS) && !(allowAll && p === 'all')) throw fail(422, 'VALIDATION_ERROR', `timePeriod must be one of: ${Object.keys(PERIODS).join(', ')}${allowAll ? ', all' : ''}`);
  return p;
}

const encodeCursor = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const decodeCursor = (s) => {
  try { return JSON.parse(Buffer.from(s, 'base64url').toString()); } catch { throw fail(422, 'INVALID_CURSOR', 'Cursor is invalid'); }
};

/** limit/offset (deprecated by the provider but used in the brief) or cursor, as in the provider's paging guide. */
function paging(url, defaultLimit, orderKey) {
  const limit = Number(url.searchParams.get('limit') ?? defaultLimit);
  if (!Number.isInteger(limit) || limit < 0 || limit > 100) throw fail(422, 'VALIDATION_ERROR', 'limit must be an integer between 0 and 100 (Free plan)');
  const cursor = url.searchParams.get('cursor');
  if (cursor && url.searchParams.has('offset')) throw fail(422, 'PAGINATION_CONFLICT', 'Use either cursor or offset, not both');
  let offset = Number(url.searchParams.get('offset') ?? 0);
  if (cursor) {
    const c = decodeCursor(cursor);
    if (c.k !== orderKey) throw fail(422, 'CURSOR_MISMATCH', 'Cursor was created with a different orderBy/orderDirection');
    offset = c.o;
  }
  if (!Number.isInteger(offset) || offset < 0) throw fail(422, 'VALIDATION_ERROR', 'offset must be a positive integer');
  if (offset > 5000) throw fail(422, 'OFFSET_TOO_LARGE', 'The maximum offset is 5000');
  return { limit, offset, info: (total) => ({
    limit, hasNextPage: offset + limit < total, hasPreviousPage: offset > 0,
    nextCursor: offset + limit < total ? encodeCursor({ o: offset + limit, k: orderKey }) : null,
    previousCursor: offset > 0 ? encodeCursor({ o: Math.max(0, offset - limit), k: orderKey }) : null,
  }) };
}

export function registerCryptoRoutes(router) {
  router.add('/v2/coins', ({ url, base }) => {
    const t = nowSec();
    const ref = reference(url);
    const p = period(url);
    const orderBy = url.searchParams.get('orderBy') ?? 'marketCap';
    const dir = url.searchParams.get('orderDirection') ?? 'desc';
    if (!['price', 'marketCap', '24hVolume', 'change', 'listedAt'].includes(orderBy) || !['asc', 'desc'].includes(dir)) throw fail(422, 'VALIDATION_ERROR', 'orderBy or orderDirection is not valid');
    const tags = list(url, 'tags');
    const unknownTag = tags.find((s) => !coins.some((c) => c.tags.includes(s)));
    if (unknownTag) throw fail(422, 'TAG_UNAVAILABLE', `Tag ${unknownTag} is not available`);
    const uuids = list(url, 'uuids');
    const symbols = list(url, 'symbols').map((s) => s.toUpperCase());
    const search = foldText(url.searchParams.get('search') ?? '');
    const rank = ranks(t);
    const key = (c) => (orderBy === 'change' ? Number(coinListItem(c, ref, p, base, 0, t).change) : ORDER[orderBy](c, t));
    const filtered = coins
      .filter((c) => (!tags.length || tags.some((s) => c.tags.includes(s))) && (!uuids.length || uuids.includes(c.uuid)) && (!symbols.length || symbols.includes(c.symbol)))
      .filter((c) => !search || foldText(c.name).includes(search) || foldText(c.symbol).includes(search))
      .sort((a, b) => (dir === 'desc' ? key(b) - key(a) : key(a) - key(b)));
    const pg = paging(url, 50, `${orderBy}:${dir}`);
    return json({
      status: 'success',
      data: {
        stats: {
          total: filtered.length, totalCoins: coins.length, totalMarkets: coins.reduce((a, c) => a + c.numberOfMarkets, 0), totalExchanges: 120,
          totalMarketCap: fmt(Math.round(coins.reduce((a, c) => a + marketCapUsd(c, t), 0))), total24hVolume: fmt(Math.round(coins.reduce((a, c) => a + volume24h(c, t), 0))),
        },
        coins: filtered.slice(pg.offset, pg.offset + pg.limit).map((c) => coinListItem(c, ref, p, base, rank.get(c.uuid), t)),
      },
      pagination: pg.info(filtered.length),
    });
  });
  router.add('/v2/coin/:uuid/price-history', ({ url, params }) => {
    const coin = coinByUuid.get(params.uuid);
    if (!coin) throw coinNotFound();
    const p = period(url, true);
    const ref = reference(url);
    const h = history(coin, ref, p);
    const first = h.at(-1)?.price;
    return json({ status: 'success', data: { change: first ? ((Number(h[0].price) - Number(first)) / Number(first) * 100).toFixed(2) : null, history: h } });
  });
  router.add('/v2/coin/:uuid', ({ url, params, base }) => {
    const coin = coinByUuid.get(params.uuid);
    if (!coin) throw coinNotFound();
    return json({ status: 'success', data: { coin: coinDetails(coin, reference(url), period(url), base, ranks().get(coin.uuid)) } });
  });
  router.add('/v2/search-suggestions', ({ url, base }) => {
    const q = foldText(url.searchParams.get('query') ?? '').trim();
    const types = list(url, 'types');
    const want = (type) => !types.length || types.includes('all') || types.includes(type);
    const ref = reference(url);
    const t = nowSec();
    const hit = (name, symbol) => !q || foldText(name).includes(q) || foldText(symbol).includes(q);
    return json({
      status: 'success',
      data: {
        coins: want('coins') ? coins.filter((c) => hit(c.name, c.symbol)).slice(0, 10).map((c) => ({ uuid: c.uuid, iconUrl: `${base}/icons/${c.symbol.toLowerCase()}.${c.icon}`, name: c.name, symbol: c.symbol, price: fmt(priceIn(c, ref, t)) })) : [],
        exchanges: [], markets: [],
        fiat: want('fiat') ? referenceCurrencies(base).filter((r) => r.type === 'fiat' && hit(r.name, r.symbol)).map((r) => ({ uuid: r.uuid, iconUrl: r.iconUrl, name: r.name, symbol: r.symbol, price: fmt(referenceOf(r.uuid).usd) })) : [],
        categories: want('categories') ? tagObjects(base, t).filter((g) => hit(g.name, g.slug)).map((g) => ({ slug: g.slug, shortname: g.shortname, name: g.name, iconUrl: g.iconUrl, numberOfCoins: g.numberOfCoins })) : [],
      },
    });
  });
  router.add('/v2/reference-currencies', ({ url, base }) => {
    const types = list(url, 'types');
    const search = foldText(url.searchParams.get('search') ?? '');
    const all = referenceCurrencies(base).filter((r) => (!types.length || types.includes(r.type)) && (!search || foldText(r.name).includes(search) || foldText(r.symbol).includes(search)));
    const pg = paging(url, 20, 'reference');
    return json({ status: 'success', data: { stats: { total: all.length }, currencies: all.slice(pg.offset, pg.offset + pg.limit) }, pagination: pg.info(all.length) });
  });
  router.add('/v2/tags', ({ base }) => {
    const tags = tagObjects(base);
    return json({ status: 'success', data: { stats: { total: tags.length }, tags }, pagination: { limit: 50, hasNextPage: false, hasPreviousPage: false, nextCursor: null, previousCursor: null } });
  });
  router.add('/icons/:file', ({ params }) => iconFile(params.file), { asset: true });
}

function iconFile(file) {
  const m = file.match(/^([a-z0-9-]+)\.(png|svg)$/);
  const coin = m && coins.find((c) => c.symbol.toLowerCase() === m[1]);
  const color = coin?.color ?? '#64748b';
  if (m?.[2] === 'svg') {
    if (!coin || coin.icon !== 'svg') throw coinNotFound();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="${color}"/><text x="32" y="40" font-size="20" font-family="Arial" font-weight="700" fill="#fff" text-anchor="middle">${coin.symbol.slice(0, 3)}</text></svg>`;
    return raw(Buffer.from(svg), 'image/svg+xml');
  }
  if (!m) throw coinNotFound();
  const darker = `#${hexToRgb(color).map((v) => Math.round(v * 0.6).toString(16).padStart(2, '0')).join('')}`;
  return raw(placeholderPng(64, 64, color, darker, 'circle'), 'image/png');
}
