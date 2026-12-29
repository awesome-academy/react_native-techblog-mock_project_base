// Builds data/moviedb-catalog.json from the fictional content (deterministic: same output on every run).
// Dates are stored as day offsets from "today"; the server turns them into real dates at start-up.
// Usage: node tools/generate-moviedb-data.mjs
import { writeFileSync } from 'node:fs';
import { PALETTE, seededRandom } from '../../../_shared/mock-api-kit/seeded-random.mjs';
import { COMPANIES, GENRES, MOVIES, PEOPLE_NAMES, PLACES } from './moviedb-fictional-content.mjs';

const rnd = seededRandom(20261229);
const key11 = () => Array.from({ length: 11 }, () => rnd.pick('abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789_-')).join('');
const DIRECTORS = 8;

const people = PEOPLE_NAMES.map((name, i) => {
  const isVi = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỷỹý]|^(Nguyễn|Trần|Lê|Phạm|Hoàng|Vũ|Đặng|Bùi|Đỗ|Ngô) /i.test(name);
  const place = isVi ? rnd.pick(PLACES.slice(0, 4)) : rnd.pick(PLACES.slice(4));
  const born = 1950 + rnd.int(0, 50);
  const dept = i < DIRECTORS ? 'Directing' : 'Acting';
  const role = dept === 'Directing' ? ['film director', 'đạo diễn'] : ['actor', 'diễn viên'];
  const bio = i % 9 === 4 ? { en: '', vi: '' } : {
    en: `${name} is a fictional ${role[0]} created for this training API. Born in ${place.split(',')[0]}, ${name.split(' ')[0]} started in theatre before moving to film, and is known for patient, character-driven work.`,
    vi: i % 9 === 7 ? '' : `${name} là ${role[1]} hư cấu, được tạo ra cho API luyện tập này. Sinh ra tại ${place.split(',')[0]}, ${name} bắt đầu từ sân khấu rồi mới chuyển sang điện ảnh, nổi tiếng với lối diễn chậm rãi và giàu chiều sâu.`,
  };
  return {
    id: 7100 + i, name, gender: i % 2 ? 1 : 2, known_for_department: dept,
    birthday: `${born}-${String(rnd.int(1, 12)).padStart(2, '0')}-${String(rnd.int(1, 28)).padStart(2, '0')}`,
    deathday: i === 13 ? `${born + 70}-03-02` : null, place_of_birth: i % 11 === 10 ? null : place,
    biography: bio, popularity: rnd.float(1, 60, 3), has_profile: i % 10 !== 9, palette: i % PALETTE.length,
    also_known_as: isVi ? [] : [name.toUpperCase()],
  };
});

const actors = people.filter((p) => p.known_for_department === 'Acting');
const ROLE_NAMES = [['the captain', 'thuyền trưởng'], ['the detective', 'thanh tra'], ['the mother', 'người mẹ'], ['the stranger', 'người lạ'],
  ['the teacher', 'cô giáo'], ['the engineer', 'kỹ sư'], ['the old friend', 'bạn cũ'], ['the courier', 'người giao hàng']];

const offsetFor = (i) => (i < 12 ? -rnd.int(1, 38) : i < 20 ? rnd.int(4, 75) : -rnd.int(120, 6000));

const movies = MOVIES.map(([en, vi, genreIds, pEn, pVi, tEn, tVi], i) => {
  const cast = rnd.sample(actors, rnd.int(3, 6)).map((p, order) => {
    const [rEn, rVi] = rnd.pick(ROLE_NAMES);
    return { person_id: p.id, order, character: { en: `${p.name.split(' ').at(-1)}, ${rEn}`, vi: `${p.name.split(' ').at(-1)}, ${rVi}` } };
  });
  const director = people[i % DIRECTORS];
  const release = offsetFor(i);
  const hasTrailer = i % 4 !== 3;
  const videos = hasTrailer
    ? [{ key: key11(), lang: 'en', region: 'US', name: `${en} | Official Trailer`, type: 'Trailer', official: true, published_offset_days: release - 30 }]
    : [];
  if (hasTrailer && i % 3 === 0) videos.push({ key: key11(), lang: 'vi', region: 'VN', name: `${vi} | Trailer chính thức`, type: 'Trailer', official: true, published_offset_days: release - 20 });
  const upcoming = i >= 12 && i < 20;
  return {
    id: 50100 + i * 7, title: { en, vi }, overview: { en: pEn, vi: i === 29 ? '' : pVi }, tagline: { en: tEn, vi: tVi },
    genre_ids: genreIds, release_offset_days: release, runtime: upcoming && i % 2 ? 0 : rnd.int(78, 162),
    popularity: rnd.float(5, 900, 3), vote_average: upcoming ? 0 : rnd.float(4.8, 8.9, 3), vote_count: upcoming ? 0 : rnd.int(12, 38000),
    budget: i % 5 === 2 ? 0 : rnd.int(1, 90) * 1000000, revenue: upcoming ? 0 : rnd.int(0, 400) * 1000000,
    original_language: /[ăâđêôơư]/i.test(vi) && i % 2 ? 'vi' : 'en', company_ids: rnd.sample([1, 2, 3, 4, 5, 6, 7, 8], rnd.int(1, 2)).map((c) => 9300 + c),
    cast, crew: [{ person_id: director.id, job: 'Director', department: 'Directing' }], videos,
    has_poster: i !== 37, has_backdrop: i % 13 !== 6, palette: i % PALETTE.length,
  };
});

const companies = COMPANIES.map(([name, city, country], i) => ({
  id: 9301 + i, name, headquarters: `${city}, ${country}`, origin_country: country, has_logo: i !== 5, palette: i % PALETTE.length,
  description: i % 3 === 1 ? '' : `${name} is a fictional studio used only in this training API.`, homepage: '',
}));

const catalog = { note: 'Fictional data for the Mock Project React Native (Movie DB). Not TMDB content.', genres: GENRES.map(([id, en, vi]) => ({ id, name: { en, vi } })), movies, people, companies };
writeFileSync(new URL('../data/moviedb-catalog.json', import.meta.url), JSON.stringify(catalog, null, 1) + '\n');
console.log(`movies ${movies.length}, people ${people.length}, companies ${companies.length}, genres ${GENRES.length}, videos ${movies.reduce((n, m) => n + m.videos.length, 0)}`);
