// Deterministic pseudo-random numbers so generated data is identical on every run (mulberry32).
export function seededRandom(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    float: (min, max, digits = 2) => Number((min + next() * (max - min)).toFixed(digits)),
    pick: (list) => list[Math.floor(next() * list.length)],
    sample: (list, n) => [...list].sort(() => next() - 0.5).slice(0, n),
  };
}

export const hashString = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
};

export const PALETTE = [
  ['#1b2a4a', '#f26f21'], ['#134e4a', '#2dd4bf'], ['#3b2f63', '#8e7cc3'], ['#7c2d12', '#fbbf24'],
  ['#1e3a8a', '#60a5fa'], ['#14532d', '#86efac'], ['#831843', '#f9a8d4'], ['#374151', '#d1d5db'],
];
