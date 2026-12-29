import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { compareToContract } from '../../../_shared/mock-api-kit/json-shape-contract.mjs';
import { isPng, loadContract, startServerForTest } from '../../../_shared/mock-api-kit/spawn-mock-server-for-tests.mjs';

const API_DIR = new URL('..', import.meta.url);
const AUTH = { Authorization: 'Bearer any-token' };
let srv;
let get;
before(async () => { srv = await startServerForTest(API_DIR); get = (p, h = AUTH) => srv.get(p, h); });
after(() => srv.stop());

const conforms = async (path, contract, ignore = []) => {
  const res = await get(path);
  assert.equal(res.status, 200, path);
  assert.deepEqual(compareToContract(loadContract(API_DIR, contract), res.body, ignore), [], `${path} lệch ${contract}`);
  return res.body;
};

test('mọi endpoint trả đúng cấu trúc TMDB đã ghi trong contracts/', async () => {
  const popular = await conforms('/3/movie/popular?language=vi-VN&page=1', 'movie-list');
  const id = popular.results[0].id;
  await conforms('/3/movie/now_playing', 'movie-now-playing');
  await conforms('/3/search/movie?query=tr', 'search-movie');
  await conforms('/3/discover/movie?with_genres=18', 'discover-movie');
  await conforms(`/3/movie/${id}`, 'movie-details', ['$.belongs_to_collection']);
  await conforms(`/3/movie/${id}/credits`, 'movie-credits');
  await conforms('/3/genre/movie/list', 'genre-movie-list');
  await conforms('/3/configuration', 'configuration');
  const credits = (await get(`/3/movie/${id}/credits`)).body;
  await conforms(`/3/person/${credits.cast[0].id}`, 'person-details');
  await conforms(`/3/person/${credits.cast[0].id}/movie_credits`, 'person-movie-credits');
  const detail = (await get(`/3/movie/${id}`)).body;
  await conforms(`/3/company/${detail.studios[0].id}`, 'company-details');
  const withVideo = (await get('/3/discover/movie')).body.results[0].id;
  await conforms(`/3/movie/${withVideo}/videos`, 'movie-videos');
});

test('phân trang 20 phim/trang, trang ngoài khoảng 1–500 báo lỗi 22', async () => {
  const p1 = (await get('/3/movie/popular?page=1')).body;
  assert.equal(p1.results.length, 20);
  assert.ok(p1.result_count <= 40 && p1.page_count === Math.ceil(p1.result_count / 20));
  const last = (await get(`/3/movie/popular?page=${p1.page_count}`)).body;
  assert.equal(new Set([...p1.results, ...last.results].map((m) => m.id)).size, p1.results.length + last.results.length);
  assert.deepEqual((await get(`/3/movie/popular?page=${p1.page_count + 1}`)).body.results, []);
  const bad = await get('/3/movie/popular?page=501');
  assert.equal(bad.status, 400);
  assert.equal(bad.body.error_code, 22);
});

test('ngôn ngữ nội dung: vi-VN trả tên phim và thể loại tiếng Việt', async () => {
  const vi = (await get('/3/genre/movie/list?language=vi-VN')).body.genres;
  assert.ok(vi.some((g) => g.name === 'Phim Hành Động'));
  const id = (await get('/3/movie/popular')).body.results[0].id;
  const [en, vn] = [(await get(`/3/movie/${id}?language=en-US`)).body, (await get(`/3/movie/${id}?language=vi-VN`)).body];
  assert.notEqual(en.title, vn.title);
});

test('tìm kiếm không phân biệt dấu; từ khóa rỗng trả danh sách rỗng', async () => {
  const res = (await get('/3/search/movie?query=nguoi%20giu%20den')).body;
  assert.equal(res.results.length, 1);
  assert.equal((await get('/3/search/movie?query=%20')).body.result_count, 0);
});

test('chi tiết phim: append_to_response và include_video_language', async () => {
  const id = (await get('/3/discover/movie')).body.results.map((m) => m.id);
  const withBoth = [];
  for (const m of id) {
    const d = (await get(`/3/movie/${m}?language=en-US&append_to_response=credits,videos&include_video_language=vi,en`)).body;
    assert.ok(Array.isArray(d.credits.cast) && Array.isArray(d.videos.results));
    if (d.videos.results.some((v) => v.iso_639_1 === 'vi')) withBoth.push(m);
  }
  assert.ok(withBoth.length > 0, 'có phim kèm trailer tiếng Việt');
  const onlyEn = (await get(`/3/movie/${withBoth[0]}/videos?language=en-US`)).body.results;
  assert.ok(onlyEn.every((v) => v.iso_639_1 === 'en'));
});

test('lỗi giống TMDB: thiếu khóa 401, sai id 404, ép lỗi 429', async () => {
  const noKey = await get('/3/movie/popular', {});
  assert.equal(noKey.status, 401);
  assert.equal(noKey.body.error_code, 7);
  assert.equal((await get('/3/movie/popular?api_key=abc', {})).status, 200);
  assert.equal((await get('/3/movie/999999')).body.error_code, 34);
  const limited = await get('/3/movie/popular', { ...AUTH, 'X-Mock-Fail': '429' });
  assert.equal(limited.status, 429);
  assert.equal(limited.body.success, false);
});

test('ảnh poster là PNG thật theo kích thước, không cần khóa', async () => {
  const poster = (await get('/3/movie/popular')).body.results.find((m) => m.poster).poster;
  const img = await srv.get(`/t/p/w342${poster}`);
  assert.equal(img.status, 200);
  assert.ok(isPng(img.body));
  assert.equal(img.body.readUInt32BE(16), 342);
  assert.equal(img.body.readUInt32BE(20), 513);
});
