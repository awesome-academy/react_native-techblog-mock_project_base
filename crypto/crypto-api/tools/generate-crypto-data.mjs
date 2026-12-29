// Builds data/crypto-catalog.json: 40 fictional coins with the parameters of their price curve.
// Usage: node tools/generate-crypto-data.mjs
import { writeFileSync } from 'node:fs';
import { seededRandom } from '../../../_shared/mock-api-kit/seeded-random.mjs';
import { COINS, FIAT, TAGS } from './crypto-fictional-coins.mjs';

const rnd = seededRandom(4202);
const ID_CHARS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789-_';
const uuid = () => Array.from({ length: 12 }, () => rnd.pick(ID_CHARS)).join('');

const description = (name, tags) => {
  const kind = tags.includes('stablecoin') ? 'a stablecoin that tracks the value of a fiat currency'
    : tags.includes('meme') ? 'a community meme coin with no promised utility'
      : tags.includes('layer-1') ? 'a layer 1 blockchain with its own validators' : 'a decentralised finance protocol';
  return `<p><strong>${name}</strong> is ${kind}. It is a <em>fictional</em> asset created for the Sun* React Native Mock Project and has no real market.</p>`
    + `<h3>What can it do?</h3><p>Holders can send, receive and ${tags.includes('staking') ? 'stake' : 'trade'} it in the training app.</p>`
    + '<ul><li>Prices are simulated.</li><li>Do not use this data for investment decisions.</li></ul>';
};

const coins = COINS.map(([name, symbol, color, tags, price, circulating, max, slug], i) => {
  const stable = tags.includes('stablecoin');
  const meme = tags.includes('meme');
  return {
    uuid: uuid(), name, symbol, color: i === 17 ? null : color, tags, icon: i % 4 === 1 ? 'svg' : 'png',
    basePrice: price, circulating, total: max ? Math.min(max, circulating * 1.08) : circulating, max,
    listedOffsetDays: -[3650, 2900, 2200, 1500, 900, 400, 120, 45][i % 8] - rnd.int(0, 30),
    curve: stable
      ? { drift: 0, a1: 0.001, p1: rnd.int(4, 12) * 3600, a2: 0.002, p2: rnd.int(10, 30) * 86400, a3: 0, p3: 1, phase: [rnd.next() * 6.28, rnd.next() * 6.28, 0] }
      : {
        drift: rnd.float(-0.25, 0.6, 3), a1: rnd.float(0.01, meme ? 0.08 : 0.04, 3), p1: rnd.int(5, 40) * 3600,
        a2: rnd.float(0.05, meme ? 0.4 : 0.2, 3), p2: rnd.int(15, 90) * 86400, a3: rnd.float(0.15, meme ? 0.9 : 0.5, 3), p3: rnd.int(300, 1100) * 86400,
        phase: [rnd.next() * 6.28, rnd.next() * 6.28, rnd.next() * 6.28],
      },
    volumeShare: rnd.float(0.01, meme ? 0.4 : 0.12, 4),
    numberOfMarkets: rnd.int(3, 900), numberOfExchanges: rnd.int(1, 120),
    websiteUrl: i % 7 === 6 ? null : `https://example.com/${slug}`,
    links: i % 7 === 6 ? [] : [
      { name: name, url: `https://example.com/${slug}`, type: 'website' },
      { name: `${name} on X`, url: `https://x.example.com/${slug}`, type: 'twitter' },
      ...(i % 3 === 0 ? [{ name: `r/${slug}`, url: `https://reddit.example.com/r/${slug}`, type: 'reddit' }] : []),
    ],
    description: i % 11 === 10 ? null : description(name, tags),
    notices: i === 4 ? [{ type: 'MESSAGE', value: 'This fictional coin is very volatile in the simulation.' }] : [],
    tier: i < 30 ? 1 : 2,
  };
});

const catalog = {
  note: 'Fictional data for the Mock Project React Native (CryptoCurrency). Not Coinranking content; prices are simulated.',
  epoch: Date.UTC(2026, 11, 29) / 1000,
  coins,
  tags: TAGS.map(([slug, name, desc]) => ({ slug, name, description: desc })),
  fiat: FIAT.map(([uuid, symbol, name, sign, usd]) => ({ uuid, symbol, name, sign, usd })),
};
writeFileSync(new URL('../data/crypto-catalog.json', import.meta.url), JSON.stringify(catalog, null, 1) + '\n');
console.log(`coins ${coins.length}, tags ${TAGS.length}, fiat ${FIAT.length}`);
