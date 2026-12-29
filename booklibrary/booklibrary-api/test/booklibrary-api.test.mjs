import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { compareToContract } from '../../../_shared/mock-api-kit/json-shape-contract.mjs';
import { isPng, loadContract, startServerForTest } from '../../../_shared/mock-api-kit/spawn-mock-server-for-tests.mjs';

const API_DIR = new URL('..', import.meta.url);
let srv;
let get;
before(async () => { srv = await startServerForTest(API_DIR); get = (p, h = {}) => srv.get(p, h); });
after(() => srv.stop());

// Open Library records only carry the fields that are known for that book; these optional ones are not mocked.
const OPTIONAL = {
  work: ['$.subject_places', '$.subject_people', '$.subject_times', '$.location', '$.genres', '$.literary_forms', '$.identifiers'],
  'work-editions': ['$.links.next', ...['publish_country', 'work_titles', 'by_statement', 'series', 'publish_places', 'pagination', 'source_records',
    'full_title', 'oclc_numbers', 'contributors', 'translation_of', 'translated_from', 'subjects', 'identifiers', 'isbn_13', 'lc_classifications']
    .map((f) => `$.items[].${f}`)],
  author: ['$.remote_ids', '$.entity_type', '$.role', '$.title', '$.links', '$.died'],
  'author-works': ['$.links.next', '$.items[].authors[].role'],
};

const conforms = async (path, contract) => {
  const res = await get(path);
  assert.equal(res.status, 200, path);
  assert.deepEqual(compareToContract(loadContract(API_DIR, contract), res.body, OPTIONAL[contract] ?? []), [], `${path} lệch ${contract}`);
  return res.body;
};

test('mọi endpoint trả đúng cấu trúc Open Library đã ghi trong contracts/', async () => {
  const fields = 'key,title,author_names,author_ids,cover_id,first_published,editions_total';
  const search = await conforms(`/search.json?q=salt&fields=${fields}&limit=2`, 'search');
  assert.deepEqual(Object.keys(search.results[0]).sort(), fields.split(',').sort());
  const subject = await conforms('/subjects/fantasy.json?limit=2', 'subject');
  const workId = subject.works[0].key.split('/').pop();
  await conforms(`/works/${workId}.json`, 'work');
  await conforms(`/works/${workId}/editions.json?limit=2`, 'work-editions');
  const authorId = subject.works[0].authors[0].key.split('/').pop();
  await conforms(`/authors/${authorId}.json`, 'author');
  await conforms(`/authors/${authorId}/works.json?limit=2`, 'author-works');
  const blocked = await get('/search.json?q=the');
  assert.equal(blocked.status, 422);
  assert.deepEqual(compareToContract(loadContract(API_DIR, 'search-query-not-allowed'), blocked.body), []);
});

test('4 chủ đề, mỗi chủ đề 10 sách, phân trang limit/offset không trùng', async () => {
  for (const s of ['fantasy', 'science', 'history', 'romance']) {
    const a = (await get(`/subjects/${s}.json?limit=6&offset=0`)).body;
    const b = (await get(`/subjects/${s}.json?limit=6&offset=6`)).body;
    assert.equal(a.works_total, 10);
    assert.equal(b.works.length, 4);
    assert.equal(new Set([...a.works, ...b.works].map((w) => w.key)).size, 10);
  }
});

test('tìm theo tên sách hoặc tác giả, không phân biệt dấu; page và limit', async () => {
  const byAuthor = (await get('/search.json?q=tran%20minh%20khue')).body;
  assert.ok(byAuthor.total >= 2);
  const p1 = (await get('/search.json?q=a&limit=5&page=1')).body;
  const p2 = (await get('/search.json?q=a&limit=5&page=2')).body;
  assert.equal(p2.start, 5);
  assert.equal(new Set([...p1.results, ...p2.results].map((d) => d.key)).size, 10);
  assert.equal((await get('/search.json?q=a&limit=abc')).status, 422);
});

test('mô tả có đủ ba dạng: chuỗi, object {value}, không có', async () => {
  const kinds = new Set();
  for (const s of ['fantasy', 'science']) {
    for (const w of (await get(`/subjects/${s}.json?limit=10`)).body.works) {
      const d = (await get(`${w.key}.json`)).body.description;
      kinds.add(d === undefined ? 'none' : typeof d === 'string' ? 'string' : 'object');
    }
  }
  assert.deepEqual([...kinds].sort(), ['none', 'object', 'string']);
});

test('ấn bản: một sách có 12 ấn bản để thử “xem tất cả”, links.next khi còn trang', async () => {
  const first = (await get('/subjects/fantasy.json?limit=1')).body.works.find((w) => w.editions_total === 12)
    ?? (await get('/search.json?q=island')).body.results[0];
  const id = first.key.split('/').pop();
  const page1 = (await get(`/works/${id}/editions.json?limit=5`)).body;
  assert.equal(page1.total, 12);
  assert.ok(page1.links.next.includes('offset=5'));
  const last = (await get(`/works/${id}/editions.json?limit=5&offset=10`)).body;
  assert.equal(last.items.length, 2);
  assert.equal(last.links.next, undefined);
});

test('ảnh bìa M/L là PNG; mã bìa lạ trả ảnh 1×1, default=false trả 404', async () => {
  const cover = (await get('/search.json?q=salt')).body.results[0].cover_id;
  const m = await get(`/b/id/${cover}-M.jpg`);
  assert.ok(isPng(m.body));
  assert.equal(m.body.readUInt32BE(16), 180);
  assert.equal((await get('/b/id/123-M.jpg')).body.readUInt32BE(16), 1);
  assert.equal((await get('/b/id/123-M.jpg?default=false')).status, 404);
});

test('id lạ 404, ép lỗi 503', async () => {
  assert.equal((await get('/works/OL1W.json')).status, 404);
  assert.equal((await get('/authors/OL1A.json')).status, 404);
  assert.equal((await get('/subjects/romance.json', { 'X-Mock-Fail': '503' })).status, 503);
});
