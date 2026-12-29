// Simulated prices: a smooth deterministic curve per coin, so the current price, sparkline, history and change agree.
import { readFileSync } from 'node:fs';

export const catalog = JSON.parse(readFileSync(new URL('../data/crypto-catalog.json', import.meta.url), 'utf8'));
const YEAR = 365 * 86400;
const DAY = 86400;
export const nowSec = () => Math.floor(Date.now() / 1000);

export const listedAt = (coin) => catalog.epoch + coin.listedOffsetDays * DAY;

export function usdPrice(coin, t) {
  const c = coin.curve;
  const wave = (a, p, ph) => a * Math.sin((2 * Math.PI * t) / p + ph);
  return coin.basePrice * Math.exp(c.drift * ((t - catalog.epoch) / YEAR) + wave(c.a1, c.p1, c.phase[0]) + wave(c.a2, c.p2, c.phase[1]) + wave(c.a3, c.p3, c.phase[2]));
}

export const PERIODS = { '1h': 3600, '3h': 3 * 3600, '12h': 12 * 3600, '24h': DAY, '7d': 7 * DAY, '30d': 30 * DAY, '3m': 90 * DAY, '1y': YEAR, '3y': 3 * YEAR, '5y': 5 * YEAR };
const HISTORY_STEP = { '1h': 60, '3h': 300, '12h': 300, '24h': 300, '7d': 3600, '30d': 4 * 3600, '3m': DAY, '1y': DAY, '3y': 7 * DAY, '5y': 7 * DAY, all: 7 * DAY };

/** Price of `coin` expressed in the reference currency (fiat or another coin) at time t. */
export function priceIn(coin, ref, t) {
  const usd = usdPrice(coin, t);
  return ref.kind === 'fiat' ? usd / ref.usd : usd / usdPrice(ref.coin, t);
}

export const fmt = (v) => (v === null ? null : Number.isFinite(v) ? String(Number(v.toPrecision(12))) : null);

export function change(coin, ref, period, t = nowSec()) {
  const from = Math.max(t - PERIODS[period], listedAt(coin));
  const a = priceIn(coin, ref, from);
  return ((priceIn(coin, ref, t) - a) / a * 100).toFixed(2);
}

export function sparkline(coin, ref, period, t = nowSec()) {
  const span = PERIODS[period];
  return Array.from({ length: 24 }, (_, i) => {
    const at = t - span + (span * (i + 1)) / 24;
    return at < listedAt(coin) ? null : fmt(priceIn(coin, ref, at));
  });
}

/** Newest point first, like the provider. Points before the coin was listed are left out. */
export function history(coin, ref, period, t = nowSec()) {
  const step = HISTORY_STEP[period];
  const start = period === 'all' ? listedAt(coin) : t - PERIODS[period];
  const out = [];
  for (let at = Math.floor(t / step) * step; at >= start; at -= step) {
    if (at < listedAt(coin)) break;
    out.push({ price: fmt(priceIn(coin, ref, at)), timestamp: at });
  }
  return out;
}

const athCache = new Map();
export function allTimeHigh(coin, ref, t = nowSec()) {
  const key = `${coin.uuid}|${ref.uuid}|${Math.floor(t / 3600)}`;
  if (!athCache.has(key)) {
    let best = { price: 0, timestamp: listedAt(coin) };
    for (let at = listedAt(coin); at <= t; at += 6 * 3600) {
      const p = priceIn(coin, ref, at);
      if (p > best.price) best = { price: p, timestamp: at };
    }
    athCache.set(key, { price: fmt(best.price), timestamp: best.timestamp });
  }
  return athCache.get(key);
}

export const volume24h = (coin, t = nowSec()) => usdPrice(coin, t) * coin.circulating * coin.volumeShare * (1 + 0.25 * Math.sin(t / 7200));
export const marketCapUsd = (coin, t = nowSec()) => usdPrice(coin, t) * coin.circulating;
