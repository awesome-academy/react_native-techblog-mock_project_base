// Writes <topic>-api/docs/response-fields.md from what the mock really returns (field path + JSON type per endpoint).
// Usage: node _shared/mock-api-kit/write-response-field-docs.mjs   (from the repo root; starts each server briefly)
import { mkdirSync, writeFileSync } from 'node:fs';
import { shapeOf } from './json-shape-contract.mjs';
import { startServerForTest } from './spawn-mock-server-for-tests.mjs';

const MOVIE = 50100;
const COIN = '{coin}';
const SAMPLES = {
  moviedb: { headers: { Authorization: 'Bearer any-key' }, endpoints: [
    ['Cấu hình ảnh', '/3/configuration'], ['Thể loại', '/3/genre/movie/list'],
    ['Danh sách phim (popular, top_rated)', '/3/movie/popular', '/3/movie/top_rated'],
    ['Danh sách có khoảng ngày (now_playing, upcoming)', '/3/movie/now_playing', '/3/movie/upcoming'],
    ['Tìm phim', '/3/search/movie?query=a'], ['Lọc phim', '/3/discover/movie?with_genres=28'],
    ['Chi tiết phim (kèm credits, videos)', `/3/movie/${MOVIE}?append_to_response=credits,videos`],
    ['Diễn viên và đoàn phim', `/3/movie/${MOVIE}/credits`], ['Video', `/3/movie/${MOVIE}/videos`],
    ['Người', '/3/person/7100', '/3/person/7105'], ['Phim của một người', '/3/person/7100/movie_credits'], ['Hãng phim', '/3/company/9301'],
  ] },
  crypto: { headers: { 'x-access-token': 'any-key' }, endpoints: [
    ['Danh sách coin', '/v2/coins?limit=40'], ['Chi tiết coin', `/v2/coin/${COIN}`], ['Lịch sử giá', `/v2/coin/${COIN}/price-history?timePeriod=7d`],
    ['Gợi ý tìm kiếm', '/v2/search-suggestions?query=a'], ['Đồng tham chiếu', '/v2/reference-currencies'], ['Tag', '/v2/tags'],
  ] },
  booklibrary: { headers: {}, endpoints: [
    ['Tìm sách', '/search.json?q=a&limit=40'], ['Sách theo chủ đề', '/subjects/fantasy.json?limit=10'],
    ['Tác phẩm', '/works/OL770100W.json', '/works/OL770101W.json', '/works/OL770104W.json'], ['Ấn bản của tác phẩm', '/works/OL770100W/editions.json'],
    ['Tác giả', '/authors/OL900100A.json', '/authors/OL900102A.json', '/authors/OL900101A.json'], ['Tác phẩm của tác giả', '/authors/OL900100A/works.json?limit=2'],
    ['Lỗi truy vấn bị chặn (422)', '/search.json?q=the'],
  ] },
  weather: { headers: {}, query: 'appid=any-key', endpoints: [
    ['Thời tiết hiện tại', ...['Hanoi', 'Ho Chi Minh City', 'Sa Pa', 'Moscow', 'Reykjavik', 'Anchorage', 'Tokyo', 'London'].map((q) => `/data/2.5/weather?q=${encodeURIComponent(q)}`)],
    ['Dự báo 5 ngày, mỗi 3 giờ', '/data/2.5/forecast?q=Hanoi', '/data/2.5/forecast?q=Moscow'],
    ['Tìm địa điểm theo tên', '/geo/1.0/direct?q=San%20Jose'], ['Tìm địa điểm theo tọa độ', '/geo/1.0/reverse?lat=21.03&lon=105.85'],
  ] },
};

const merge = (a, b) => {
  for (const [k, t] of Object.entries(b)) a[k] = a[k] ? [...new Set([...a[k].split('|'), ...t.split('|')])].sort().join('|') : t;
  return a;
};

for (const [topic, cfg] of Object.entries(SAMPLES)) {
  const dir = new URL(`../../${topic}/${topic}-api/`, import.meta.url);
  const srv = await startServerForTest(dir);
  const withQuery = (p) => (cfg.query ? `${p}${p.includes('?') ? '&' : '?'}${cfg.query}` : p);
  const firstCoin = topic === 'crypto' ? (await srv.get('/v2/coins?limit=1', cfg.headers)).body.data.coins[0].id : null;
  const lines = [`# Trường dữ liệu trả về — ${topic}-api`, '',
    'Sinh tự động từ response thật của server giả lập (`node _shared/mock-api-kit/write-response-field-docs.mjs`). Mỗi dòng là một trường: đường dẫn JSON và kiểu. `[]` là phần tử của mảng; kiểu có `null` là trường có thể rỗng; trường chỉ có ở một số bản ghi vẫn được liệt kê.', ''];
  for (const [title, ...paths] of cfg.endpoints) {
    const shape = {};
    for (const p of paths) merge(shape, shapeOf((await srv.get(withQuery(p.replace(COIN, firstCoin)), cfg.headers)).body));
    lines.push(`## ${title}`, '', `\`GET ${paths[0].replace(/\?.*/, '').replace(String(MOVIE), '{id}').replace(COIN, '{id}').replace(/OL\d+[WA]/, '{id}').replace(/\/(7100|9301)/, '/{id}').replace('fantasy', '{subject}')}\``, '',
      '| Trường | Kiểu |', '|---|---|', ...Object.entries(shape).map(([k, t]) => `| \`${k}\` | ${t} |`), '');
  }
  srv.stop();
  mkdirSync(new URL('docs/', dir), { recursive: true });
  writeFileSync(new URL('docs/response-fields.md', dir), lines.join('\n'));
  console.log(`${topic}: ${cfg.endpoints.length} endpoint`);
}
