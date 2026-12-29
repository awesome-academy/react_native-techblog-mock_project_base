// Open Library routes served by the mock (GET only): search, subjects, works, editions, authors, covers.
import { MockHttpError, foldText, intParam, json, raw } from '../../../_shared/mock-api-kit/http-mock-server.mjs';
import { encodePng, placeholderPng } from '../../../_shared/mock-api-kit/placeholder-png-images.mjs';
import { PALETTE } from '../../../_shared/mock-api-kit/seeded-random.mjs';
import {
  authorByKey, authorRecord, editionRecord, editionsOf, searchDoc, subjectWork, workByKey, workRecord, works,
} from './booklibrary-response-views.mjs';

import { BOOKLIBRARY_KEY_RENAMES } from './booklibrary-response-key-renames.mjs';

const BLOCKED_QUERIES = ['the'];
// `fields` takes the names this API returns; the views still build docs with the original names.
const ORIGINAL_FIELD = Object.fromEntries(Object.entries(BOOKLIBRARY_KEY_RENAMES).filter(([, v]) => v).map(([k, v]) => [v, k]));
export const notFound = (key) => new MockHttpError(404, { error: 'notfound', key });

const validation = (field, msg, input) =>
  new MockHttpError(422, { detail: [{ type: 'value_error', loc: ['query', field], msg, input, ctx: { error: {} } }] });

function pageWindow(url, defaultLimit) {
  const limit = intParam(url, 'limit', defaultLimit);
  const offset = intParam(url, 'offset', 0);
  if (!Number.isInteger(limit) || limit < 0) throw validation('limit', 'Input should be a valid integer', url.searchParams.get('limit'));
  if (!Number.isInteger(offset) || offset < 0) throw validation('offset', 'Input should be a valid integer', url.searchParams.get('offset'));
  return { limit, offset };
}

const SORTS = {
  new: (a, b) => b.first_publish_year - a.first_publish_year,
  old: (a, b) => a.first_publish_year - b.first_publish_year,
  title: (a, b) => a.title.localeCompare(b.title),
};

const pagedLinks = (self, total, { limit, offset }, extra) => ({
  self, ...extra,
  ...(offset + limit < total ? { next: `${self.split('?')[0]}?limit=${limit}&offset=${offset + limit}` } : {}),
  ...(offset > 0 ? { prev: `${self.split('?')[0]}?limit=${limit}&offset=${Math.max(0, offset - limit)}` } : {}),
});

export function registerBookLibraryRoutes(router) {
  router.add('/search.json', ({ url }) => {
    const q = (url.searchParams.get('q') ?? '').trim();
    const title = foldText(url.searchParams.get('title') ?? '');
    const author = foldText(url.searchParams.get('author') ?? '');
    if (BLOCKED_QUERIES.includes(q.toLowerCase())) {
      throw validation('q', `Value error, ('Invalid query; the following queries are not allowed: ${q.toLowerCase()}',)`, q);
    }
    const fq = foldText(q);
    const hits = works.filter((w) => {
      const names = w.authors.map((k) => foldText(authorByKey.get(k).name)).join(' ');
      return (!fq || foldText(w.title).includes(fq) || names.includes(fq)) && (!title || foldText(w.title).includes(title)) && (!author || names.includes(author));
    }).filter(() => fq || title || author);
    const sorted = SORTS[url.searchParams.get('sort')] ? [...hits].sort(SORTS[url.searchParams.get('sort')]) : [...hits].sort((a, b) => b.popularity - a.popularity);
    const limit = intParam(url, 'limit', 100);
    if (!Number.isInteger(limit) || limit < 0) throw validation('limit', 'Input should be a valid integer', url.searchParams.get('limit'));
    const page = intParam(url, 'page', 1);
    if (!Number.isInteger(page) || page < 1) throw validation('page', 'Input should be greater than or equal to 1', url.searchParams.get('page'));
    const start = url.searchParams.has('offset') ? intParam(url, 'offset', 0) : (page - 1) * limit;
    const fields = (url.searchParams.get('fields') ?? '').split(',').map((f) => ORIGINAL_FIELD[f.trim()] ?? f.trim()).filter(Boolean);
    const pick = (doc) => (!fields.length || fields.includes('*') ? doc : Object.fromEntries(fields.filter((f) => doc[f] !== undefined).map((f) => [f, doc[f]])));
    return json({
      numFound: sorted.length, start, numFoundExact: true, num_found: sorted.length,
      documentation_url: 'https://openlibrary.org/dev/docs/api/search', q, offset: url.searchParams.has('offset') ? start : null,
      docs: sorted.slice(start, start + limit).map((w) => pick(JSON.parse(JSON.stringify(searchDoc(w))))),
    });
  });
  router.add('/subjects/:subject.json', ({ url, params }) => {
    const name = decodeURIComponent(params.subject).toLowerCase();
    const list = works.filter((w) => w.subject === name);
    const win = pageWindow(url, 12);
    return json({
      key: `/subjects/${name}`, name, subject_type: 'subject', solr_query: `subject_key:"${name}"`, work_count: list.length,
      works: list.slice(win.offset, win.offset + win.limit).map(subjectWork),
    });
  });
  router.add('/works/:id/editions.json', ({ url, params }) => {
    const w = workByKey.get(params.id);
    if (!w) throw notFound(`/works/${params.id}`);
    const all = editionsOf(w);
    const win = pageWindow(url, 50);
    return json({
      links: pagedLinks(`/works/${w.key}/editions.json?limit=${win.limit}&offset=${win.offset}`, all.length, win, { work: `/works/${w.key}` }),
      size: all.length, entries: all.slice(win.offset, win.offset + win.limit).map(editionRecord),
    });
  });
  router.add('/works/:id.json', ({ params }) => {
    const w = workByKey.get(params.id);
    if (!w) throw notFound(`/works/${params.id}`);
    return json(workRecord(w));
  });
  router.add('/authors/:id/works.json', ({ url, params }) => {
    const a = authorByKey.get(params.id);
    if (!a) throw notFound(`/authors/${params.id}`);
    const all = works.filter((w) => w.authors.includes(a.key));
    const win = pageWindow(url, 50);
    return json({
      links: pagedLinks(`/authors/${a.key}/works.json?limit=${win.limit}&offset=${win.offset}`, all.length, win, { author: `/authors/${a.key}` }),
      size: all.length, entries: all.slice(win.offset, win.offset + win.limit).map(workRecord),
    });
  });
  router.add('/authors/:id.json', ({ params }) => {
    const a = authorByKey.get(params.id);
    if (!a) throw notFound(`/authors/${params.id}`);
    return json(authorRecord(a));
  });
  router.add('/:kind(b|a)/id/:file', ({ url, params }) => coverImage(params.kind, params.file, url), { asset: true });
}

const SIZES = { S: 60, M: 180, L: 500 };
const TRANSPARENT_PIXEL = encodePng(1, 1, () => [0, 0, 0, 0]);

function coverImage(kind, file, url) {
  const m = file.match(/^(\d+)-([SML])\.jpg$/);
  if (!m) throw notFound(file);
  const id = Number(m[1]);
  const known = kind === 'b' ? id >= 7700000 && id < 9999999 : id >= 8800100 && id < 8800200;
  if (!known) {
    if (url.searchParams.get('default') === 'false') throw notFound(file);
    return raw(TRANSPARENT_PIXEL, 'image/png');
  }
  const w = SIZES[m[2]];
  const [a, b] = PALETTE[id % PALETTE.length];
  return raw(placeholderPng(w, kind === 'b' ? w * 1.5 : w * 1.25, a, b, kind === 'b' ? 'book' : 'person'), 'image/png');
}
