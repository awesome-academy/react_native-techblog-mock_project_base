// Builds data/booklibrary-catalog.json: 40 works (10 per subject), 16 authors, 40 editions (one work has 12).
// Usage: node tools/generate-booklibrary-data.mjs
import { writeFileSync } from 'node:fs';
import { seededRandom } from '../../../_shared/mock-api-kit/seeded-random.mjs';
import { AUTHORS, PUBLISHERS, WORKS } from './booklibrary-fictional-content.mjs';

const rnd = seededRandom(4203);
const authorKey = (i) => `OL${900100 + i}A`;
const workKey = (i) => `OL${770100 + i}W`;

const authors = AUTHORS.map(([name, birth, death, bio], i) => ({
  key: authorKey(i), name, birth_date: birth, death_date: death,
  bio: bio === null ? null : i % 3 === 0 ? { type: '/type/text', value: bio } : bio,
  photo: i % 5 === 3 ? null : 8800100 + i,
}));

const DATE_STYLES = [(y) => String(y), (y) => `March ${y}`, (y) => `${y}-05-01`, (y) => `Tháng 6, ${y}`, (y) => `c${y}`];
let editionSeq = 0;
const edition = (w, wi, n) => {
  const year = w[3] + n * rnd.int(1, 4);
  const vi = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỷỹ]/i.test(w[0]);
  editionSeq += 1;
  return {
    key: `OL${660100 + editionSeq}M`, work: workKey(wi), title: n % 4 === 3 ? `${w[0]} (${vi ? 'Tái bản' : 'Anniversary edition'})` : w[0],
    publishers: n % 6 === 5 ? [] : [rnd.pick(PUBLISHERS)], publish_date: rnd.pick(DATE_STYLES)(year),
    number_of_pages: n % 5 === 4 ? null : rnd.int(96, 640), languages: [vi ? 'vie' : n % 3 === 2 ? 'fre' : 'eng'],
    cover: w[7] && n % 3 !== 1 ? 7700100 + editionSeq : null, authors: w[2].map(authorKey),
  };
};

const editions = [];
WORKS.forEach((w, i) => {
  const count = i === 0 ? 12 : i <= 28 ? 1 : 0;
  for (let n = 0; n < count; n += 1) editions.push(edition(w, i, n));
});

const works = WORKS.map(([title, subject, authorIdx, year, descKind, desc, extra, hasCover], i) => ({
  key: workKey(i), title, subject, subjects: [subject[0].toUpperCase() + subject.slice(1), ...extra],
  authors: authorIdx.map(authorKey), first_publish_year: year,
  description: descKind === 'none' ? null : descKind === 'object' ? { type: '/type/text', value: desc } : desc,
  cover: hasCover ? 9900100 + i : null, popularity: rnd.int(1, 5000),
  created: new Date(Date.UTC(2009 + (i % 15), i % 12, 1 + (i % 27))).toISOString().replace('Z', ''),
}));

const catalog = { note: 'Fictional data for the Mock Project React Native (Book Library). Not Open Library content.', works, authors, editions };
writeFileSync(new URL('../data/booklibrary-catalog.json', import.meta.url), JSON.stringify(catalog, null, 1) + '\n');
console.log(`works ${works.length}, authors ${authors.length}, editions ${editions.length}`);
