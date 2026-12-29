// Turns the fictional catalog into TMDB-shaped JSON for one content language.
import { readFileSync } from 'node:fs';

const catalog = JSON.parse(readFileSync(new URL('../data/moviedb-catalog.json', import.meta.url), 'utf8'));
const DAY = 86400000;
const dateFromOffset = (days) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

export const movies = catalog.movies.map((m) => ({ ...m, release_date: dateFromOffset(m.release_offset_days) }));
export const people = catalog.people;
export const companies = catalog.companies;
export const genres = catalog.genres;
export const movieById = new Map(movies.map((m) => [m.id, m]));
export const personById = new Map(people.map((p) => [p.id, p]));
export const companyById = new Map(companies.map((c) => [c.id, c]));

export const langOf = (url) => (String(url.searchParams.get('language') ?? 'en-US').toLowerCase().startsWith('vi') ? 'vi' : 'en');
const image = (kind, palette, id) => `/${kind}-${palette}-${id}.png`;
const creditId = (a, b) => (a * 7919 + b * 104729).toString(16).padStart(24, '0').slice(-24);

export const genreList = (lang) => genres.map((g) => ({ id: g.id, name: g.name[lang] }));

export const movieListItem = (m, lang) => ({
  adult: false,
  backdrop_path: m.has_backdrop ? image('backdrop', m.palette, m.id) : null,
  genre_ids: m.genre_ids,
  id: m.id,
  original_language: m.original_language,
  original_title: m.title[m.original_language === 'vi' ? 'vi' : 'en'],
  overview: m.overview[lang],
  popularity: m.popularity,
  poster_path: m.has_poster ? image('poster', m.palette, m.id) : null,
  release_date: m.release_date,
  title: m.title[lang],
  video: false,
  vote_average: m.vote_average,
  vote_count: m.vote_count,
});

const personBrief = (p) => ({
  adult: false, gender: p.gender, id: p.id, known_for_department: p.known_for_department, name: p.name,
  original_name: p.name, popularity: p.popularity, profile_path: p.has_profile ? image('profile', p.palette, p.id) : null,
});

export const movieCredits = (m, lang) => ({
  id: m.id,
  cast: m.cast.map((c) => ({ ...personBrief(personById.get(c.person_id)), cast_id: c.order + 1, character: c.character[lang], credit_id: creditId(m.id, c.person_id), order: c.order })),
  crew: m.crew.map((c) => ({ ...personBrief(personById.get(c.person_id)), credit_id: creditId(c.person_id, m.id), department: c.department, job: c.job })),
});

export const movieVideos = (m, langs) => ({
  id: m.id,
  results: m.videos.filter((v) => langs.includes(v.lang)).map((v, i) => ({
    iso_639_1: v.lang, iso_3166_1: v.region, name: v.name, key: v.key, site: 'YouTube', size: 1080, type: v.type,
    official: v.official, published_at: new Date(Date.now() + v.published_offset_days * DAY).toISOString().replace(/\.\d+Z$/, '.000Z'),
    id: creditId(m.id, 900 + i),
  })),
});

const companyBrief = (c) => ({ id: c.id, logo_path: c.has_logo ? image('logo', c.palette, c.id) : null, name: c.name, origin_country: c.origin_country });

export const movieDetails = (m, lang) => {
  const base = movieListItem(m, lang);
  delete base.genre_ids;
  return {
    ...base,
    belongs_to_collection: null,
    budget: m.budget,
    genres: m.genre_ids.map((id) => genreList(lang).find((g) => g.id === id)),
    homepage: '',
    imdb_id: null,
    origin_country: [m.original_language === 'vi' ? 'VN' : 'US'],
    production_companies: m.company_ids.map((id) => companyBrief(companyById.get(id))),
    production_countries: [...new Set(m.company_ids.map((id) => companyById.get(id).origin_country))].map((iso) => ({ iso_3166_1: iso, name: iso })),
    revenue: m.revenue,
    runtime: m.runtime,
    spoken_languages: [{ english_name: m.original_language === 'vi' ? 'Vietnamese' : 'English', iso_639_1: m.original_language, name: m.original_language === 'vi' ? 'Tiếng Việt' : 'English' }],
    status: m.release_offset_days > 0 ? 'Post Production' : 'Released',
    tagline: m.tagline[lang],
  };
};

export const personDetails = (p, lang) => ({
  adult: false, also_known_as: p.also_known_as, biography: p.biography[lang], birthday: p.birthday, deathday: p.deathday,
  gender: p.gender, homepage: null, id: p.id, imdb_id: null, known_for_department: p.known_for_department, name: p.name,
  place_of_birth: p.place_of_birth, popularity: p.popularity, profile_path: p.has_profile ? image('profile', p.palette, p.id) : null,
});

export const personMovieCredits = (p, lang) => ({
  cast: movies.flatMap((m) => m.cast.filter((c) => c.person_id === p.id).map((c) => ({ ...movieListItem(m, lang), character: c.character[lang], credit_id: creditId(m.id, p.id), order: c.order }))),
  crew: movies.flatMap((m) => m.crew.filter((c) => c.person_id === p.id).map((c) => ({ ...movieListItem(m, lang), credit_id: creditId(p.id, m.id), department: c.department, job: c.job }))),
  id: p.id,
});

export const companyDetails = (c) => ({
  description: c.description, headquarters: c.headquarters, homepage: c.homepage, id: c.id,
  logo_path: c.has_logo ? image('logo', c.palette, c.id) : null, name: c.name, origin_country: c.origin_country, parent_company: null,
});
