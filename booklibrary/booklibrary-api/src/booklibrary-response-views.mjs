// Open Library-shaped JSON built from the fictional catalog.
import { readFileSync } from 'node:fs';

const catalog = JSON.parse(readFileSync(new URL('../data/booklibrary-catalog.json', import.meta.url), 'utf8'));
export const { works, authors, editions } = catalog;
export const workByKey = new Map(works.map((w) => [w.key, w]));
export const authorByKey = new Map(authors.map((a) => [a.key, a]));

const stamp = (value) => ({ type: '/type/datetime', value });
const LANG_NAME = { eng: 'eng', vie: 'vie', fre: 'fre' };
export const editionsOf = (w) => editions.filter((e) => e.work === w.key);
const authorNames = (w) => w.authors.map((k) => authorByKey.get(k).name);

/** All fields a search doc can carry; `fields` picks a subset, like the provider. */
export const searchDoc = (w) => {
  const eds = editionsOf(w);
  return {
    key: `/works/${w.key}`, type: 'work', title: w.title, author_name: authorNames(w), author_key: w.authors,
    cover_i: w.cover ?? undefined, cover_edition_key: eds.find((e) => e.cover)?.key, first_publish_year: w.first_publish_year,
    edition_count: Math.max(1, eds.length), language: [...new Set(eds.flatMap((e) => e.languages))],
    subject: w.subjects, has_fulltext: false, ebook_access: 'no_ebook', public_scan_b: false,
  };
};

export const subjectWork = (w) => ({
  key: `/works/${w.key}`, title: w.title, edition_count: Math.max(1, editionsOf(w).length), cover_id: w.cover,
  cover_edition_key: editionsOf(w).find((e) => e.cover)?.key ?? null, subject: w.subjects, ia_collection: [], printdisabled: false,
  lending_edition: null, lending_identifier: null, authors: w.authors.map((k) => ({ key: `/authors/${k}`, name: authorByKey.get(k).name })),
  first_publish_year: w.first_publish_year, ia: null, public_scan: false, has_fulltext: false,
  availability: {
    status: 'error', available_to_browse: false, available_to_borrow: false, available_to_waitlist: false, is_printdisabled: false,
    is_readable: false, is_lendable: false, is_previewable: false, identifier: null, isbn: null, oclc: null,
    openlibrary_work: w.key, openlibrary_edition: editionsOf(w)[0]?.key ?? null, last_loan_date: null, num_waitlist: null,
    last_waitlist_date: null, is_restricted: false, is_browseable: false, __src__: 'mock',
  },
});

export const workRecord = (w) => ({
  title: w.title, key: `/works/${w.key}`,
  authors: w.authors.map((k) => ({ author: { key: `/authors/${k}` }, type: { key: '/type/author_role' } })),
  type: { key: '/type/work' },
  ...(w.description === null ? {} : { description: w.description }),
  ...(w.cover ? { covers: [w.cover] } : {}),
  subjects: w.subjects, first_publish_date: String(w.first_publish_year),
  latest_revision: 3, revision: 3, created: stamp(w.created), last_modified: stamp(w.created),
});

export const editionRecord = (e) => ({
  type: { key: '/type/edition' }, title: e.title, key: `/books/${e.key}`, works: [{ key: `/works/${e.work}` }],
  authors: e.authors.map((k) => ({ key: `/authors/${k}` })), publishers: e.publishers, publish_date: e.publish_date,
  ...(e.number_of_pages === null ? {} : { number_of_pages: e.number_of_pages }),
  languages: e.languages.map((l) => ({ key: `/languages/${LANG_NAME[l]}` })),
  ...(e.cover ? { covers: [e.cover] } : {}),
  latest_revision: 2, revision: 2, created: stamp('2015-04-01T10:00:00.000000'), last_modified: stamp('2021-08-15T09:30:00.000000'),
});

export const authorRecord = (a) => ({
  key: `/authors/${a.key}`, name: a.name, personal_name: a.name, birth_date: a.birth_date,
  ...(a.death_date ? { death_date: a.death_date } : {}),
  ...(a.bio === null ? {} : { bio: a.bio }),
  ...(a.photo ? { photos: [a.photo] } : {}),
  alternate_names: [], source_records: [], type: { key: '/type/author' },
  latest_revision: 4, revision: 4, created: stamp('2008-04-01T03:28:50.625462'), last_modified: stamp('2022-11-01T12:00:00.000000'),
});
