// Coinranking-shaped JSON built from the fictional coins and the simulated price curve.
import { allTimeHigh, catalog, change, fmt, listedAt, marketCapUsd, nowSec, priceIn, sparkline, usdPrice, volume24h } from './crypto-price-model.mjs';

export const coins = catalog.coins;
export const coinByUuid = new Map(coins.map((c) => [c.uuid, c]));
const USD = catalog.fiat[0];

/** Resolves referenceCurrencyUuid to {kind, uuid, usd|coin}; undefined when the uuid is unknown. */
export function referenceOf(uuid) {
  if (!uuid) return { kind: 'fiat', uuid: USD.uuid, usd: 1 };
  const fiat = catalog.fiat.find((f) => f.uuid === uuid);
  if (fiat) return { kind: 'fiat', uuid, usd: fiat.usd };
  const coin = coinByUuid.get(uuid);
  return coin ? { kind: 'coin', uuid, coin } : undefined;
}

const toRef = (usd, ref, t) => (ref.kind === 'fiat' ? usd / ref.usd : usd / usdPrice(ref.coin, t));
export const iconUrl = (base, coin) => `${base}/icons/${coin.symbol.toLowerCase()}.${coin.icon}`;
const coinrankingUrl = (base, coin) => `${base}/coin/${coin.uuid}+${coin.name.toLowerCase().replace(/\s+/g, '-')}-${coin.symbol.toLowerCase()}`;

export function ranks(t = nowSec()) {
  return new Map([...coins].sort((a, b) => marketCapUsd(b, t) - marketCapUsd(a, t)).map((c, i) => [c.uuid, i + 1]));
}

export function coinListItem(coin, ref, period, base, rank, t = nowSec()) {
  return {
    uuid: coin.uuid, symbol: coin.symbol, name: coin.name, color: coin.color, iconUrl: iconUrl(base, coin),
    marketCap: fmt(Math.round(toRef(marketCapUsd(coin, t), ref, t))), price: fmt(priceIn(coin, ref, t)), listedAt: listedAt(coin),
    tier: coin.tier, change: change(coin, ref, period, t), rank, sparkline: sparkline(coin, ref, period, t),
    allTimeHigh: allTimeHigh(coin, ref, t), lowVolume: coin.volumeShare < 0.015, coinrankingUrl: coinrankingUrl(base, coin),
    '24hVolume': fmt(Math.round(toRef(volume24h(coin, t), ref, t))), btcPrice: fmt(usdPrice(coin, t) / usdPrice(coins[0], t)),
    contractAddresses: [], isWrappedTrustless: false, wrappedTo: null, coinGeckoId: null, coinMarketCapId: null,
  };
}

export function coinDetails(coin, ref, period, base, rank, t = nowSec()) {
  const item = coinListItem(coin, ref, period, base, rank, t);
  const fdv = coin.max ?? coin.total;
  return {
    ...item,
    description: coin.description, websiteUrl: coin.websiteUrl, links: coin.links,
    supply: { confirmed: true, supplyAt: t - 600, circulating: fmt(coin.circulating), total: fmt(coin.total), max: coin.max === null ? null : fmt(coin.max) },
    fullyDilutedMarketCap: fmt(Math.round(toRef(usdPrice(coin, t) * fdv, ref, t))), priceAt: t - (t % 60),
    numberOfMarkets: coin.numberOfMarkets, numberOfExchanges: coin.numberOfExchanges, notices: coin.notices, tags: coin.tags,
  };
}

export function referenceCurrencies(base) {
  const fiat = catalog.fiat.map((f) => ({ uuid: f.uuid, type: 'fiat', symbol: f.symbol, name: f.name, iconUrl: `${base}/icons/fiat-${f.symbol.toLowerCase()}.png`, sign: f.sign, unit: null }));
  const coinRefs = coins.slice(0, 6).map((c) => ({ uuid: c.uuid, type: 'coin', symbol: c.symbol, name: c.name, iconUrl: iconUrl(base, c), sign: '', unit: null }));
  return [...fiat, ...coinRefs];
}

export function tagObjects(base, t = nowSec()) {
  return catalog.tags.map((tag) => {
    const members = coins.filter((c) => c.tags.includes(tag.slug));
    const caps = members.map((c) => marketCapUsd(c, t));
    const total = caps.reduce((a, b) => a + b, 0);
    const top = members[caps.indexOf(Math.max(...caps))];
    const all = coins.reduce((a, c) => a + marketCapUsd(c, t), 0);
    return {
      slug: tag.slug, shortname: tag.name, name: tag.name, type: 'category', description: tag.description,
      iconUrl: `${base}/icons/tag-${tag.slug}.png`, hasContent: false, numberOfCoins: members.length,
      '24hVolume': fmt(Math.round(members.reduce((a, c) => a + volume24h(c, t), 0))), volumeShare: '0', marketCap: fmt(Math.round(total)),
      marketCapChange: '0.00', marketCapShare: ((total / all) * 100).toFixed(2), topCurrencySymbol: top.symbol,
      topCurrencyMarketCap: fmt(Math.round(Math.max(...caps))), topCurrencyDominance: ((Math.max(...caps) / total) * 100).toFixed(2),
      coinrankingUrl: `${base}/coins/${tag.slug}`,
    };
  });
}
