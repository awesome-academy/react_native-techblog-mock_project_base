// Placeholder PNG images drawn pixel by pixel (no dependencies): a two-tone gradient with a simple motif,
// plus small weather icons. Content is generated, so nothing copyrighted is served.
import { deflateSync } from 'node:zlib';

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

/** Encodes an RGBA pixel callback (x, y) => [r, g, b, a] as a PNG buffer. */
export function encodePng(width, height, pixel) {
  const rows = Buffer.alloc((width * 4 + 1) * height);
  let i = 0;
  for (let y = 0; y < height; y += 1) {
    rows[i++] = 0;
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a = 255] = pixel(x, y);
      rows[i++] = r; rows[i++] = g; rows[i++] = b; rows[i++] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export const hexToRgb = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

const cache = new Map();
const MAX_SIDE = 1280;

/** Poster/cover/avatar placeholder: diagonal gradient between two colours and a soft circle motif. */
export function placeholderPng(width, height, colorA, colorB, motif = 'circle') {
  const w = Math.max(8, Math.min(MAX_SIDE, Math.round(width)));
  const h = Math.max(8, Math.min(MAX_SIDE, Math.round(height)));
  const key = [w, h, colorA, colorB, motif].join('|');
  if (cache.has(key)) return cache.get(key);
  const a = hexToRgb(colorA);
  const b = hexToRgb(colorB);
  const light = [255, 255, 255];
  const cx = w * 0.5, cy = h * (motif === 'person' ? 0.38 : 0.45), rad = Math.min(w, h) * 0.26;
  const png = encodePng(w, h, (x, y) => {
    let c = mix(a, b, (x / w + y / h) / 2);
    const d = Math.hypot(x - cx, y - cy);
    if (d < rad) c = mix(c, light, 0.28);
    if (motif === 'person' && y > h * 0.62 && Math.abs(x - cx) < w * 0.34 - (y - h * 0.62) * -0.2) c = mix(c, light, 0.22);
    if (motif === 'book' && x < w * 0.08) c = mix(c, [0, 0, 0], 0.25);
    return c;
  });
  cache.set(key, png);
  return png;
}

/** Weather icon in the spirit of OpenWeather's codes (01 sun … 50 mist), transparent background. */
export function weatherIconPng(code, size = 100) {
  const key = `icon|${code}|${size}`;
  if (cache.has(key)) return cache.get(key);
  const kind = code.slice(0, 2);
  const night = code.endsWith('n');
  const s = size / 100;
  const sun = night ? [226, 232, 240] : [250, 189, 47];
  const cloud = ['04', '09', '10', '11', '13'].includes(kind) ? [148, 163, 184] : [226, 232, 240];
  const inCloud = (x, y) =>
    Math.hypot(x - 42 * s, y - 52 * s) < 20 * s || Math.hypot(x - 62 * s, y - 48 * s) < 24 * s ||
    (y > 50 * s && y < 70 * s && x > 26 * s && x < 82 * s);
  const png = encodePng(size, size, (x, y) => {
    if (kind === '50') return (Math.floor(y / (10 * s)) % 2 === 0 && x > 18 * s && x < 82 * s && y > 25 * s && y < 75 * s) ? [203, 213, 225, 255] : [0, 0, 0, 0];
    if (kind === '01' || kind === '02') {
      if (Math.hypot(x - 40 * s, y - 40 * s) < (kind === '01' ? 26 : 20) * s) return [...sun, 255];
    }
    if (kind !== '01' && inCloud(x, y)) return [...cloud, 255];
    const below = y > 74 * s && y < 94 * s;
    if (below && (kind === '09' || kind === '10') && (x + y) % Math.round(14 * s) < 3 * s && x > 30 * s && x < 80 * s) return [56, 189, 248, 255];
    if (below && kind === '13' && Math.hypot((x % (16 * s)) - 8 * s, y - 84 * s) < 3 * s && x > 28 * s && x < 80 * s) return [241, 245, 249, 255];
    if (below && kind === '11' && Math.abs(x - (60 * s - (y - 74 * s) * 0.5)) < 3 * s) return [250, 204, 21, 255];
    return [0, 0, 0, 0];
  });
  cache.set(key, png);
  return png;
}
