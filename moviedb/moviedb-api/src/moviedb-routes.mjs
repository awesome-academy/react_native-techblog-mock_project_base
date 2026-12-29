// TMDB v3 routes served by the mock (GET only). Paths, parameters, paging and errors follow TMDB.
import { MockHttpError, foldText, intParam, json, raw } from '../../../_shared/mock-api-kit/http-mock-server.mjs';
import { placeholderPng } from '../../../_shared/mock-api-kit/placeholder-png-images.mjs';
import { PALETTE } from '../../../_shared/mock-api-kit/seeded-random.mjs';
import {
  companyById, companyDetails, genreList, langOf, movieById, movieCredits, movieDetails, movieListItem, movieVideos, movies,
  personById, personDetails, personMovieCredits,
} from './moviedb-response-views.mjs';

const PAGE_SIZE = 20;
const tmdbError = (status, code, message) => new MockHttpError(status, { status_code: code, status_message: message, success: false });
export const notFound = () => tmdbError(404, 34, 'The resource you requested could not be found.');

function page(url, list, lang, extra = {}) {
  const p = intParam(url, 'page', 1);
  if (!Number.isInteger(p) || p < 1 || p > 500) throw tmdbError(400, 22, 'Invalid page: Pages start at 1 and max at 500. They are expected to be an integer.');
  return json({
    ...extra,
    page: p,
    results: list.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE).map((m) => movieListItem(m, lang)),
    total_pages: Math.ceil(list.length / PAGE_SIZE),
    total_results: list.length,
  });
}

const byPopularity = (a, b) => b.popularity - a.popularity;
const datesRange = (from, to) => ({ dates: { maximum: offsetDate(to), minimum: offsetDate(from) } });
const offsetDate = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

const LISTS = {
  popular: () => [movies.filter((m) => m.release_offset_days <= 0).sort(byPopularity)],
  now_playing: () => [movies.filter((m) => m.release_offset_days <= 0 && m.release_offset_days >= -45).sort(byPopularity), datesRange(-45, 0)],
  upcoming: () => [movies.filter((m) => m.release_offset_days > 0).sort(byPopularity), datesRange(1, 90)],
  top_rated: () => [movies.filter((m) => m.vote_count >= 50).sort((a, b) => b.vote_average - a.vote_average || b.vote_count - a.vote_count)],
};

const SORTS = {
  'popularity.desc': byPopularity, 'popularity.asc': (a, b) => -byPopularity(a, b),
  'vote_average.desc': (a, b) => b.vote_average - a.vote_average, 'vote_average.asc': (a, b) => a.vote_average - b.vote_average,
  'primary_release_date.desc': (a, b) => b.release_offset_days - a.release_offset_days,
  'primary_release_date.asc': (a, b) => a.release_offset_days - b.release_offset_days,
  'title.asc': (a, b) => a.title.en.localeCompare(b.title.en), 'title.desc': (a, b) => b.title.en.localeCompare(a.title.en),
};

const idsFilter = (value, ids) => {
  if (!value) return true;
  return value.includes('|') ? value.split('|').some((v) => ids.includes(Number(v))) : value.split(',').every((v) => ids.includes(Number(v)));
};

const found = (map, id) => {
  const v = map.get(Number(id));
  if (!v) throw notFound();
  return v;
};

const IMAGE_RATIO = { poster: 1.5, profile: 1.5, backdrop: 9 / 16, logo: 1 / 3 };
const IMAGE_MOTIF = { poster: 'circle', profile: 'person', backdrop: 'circle', logo: 'book' };

export function registerMovieDbRoutes(router) {
  router.add('/3/configuration', ({ base }) => json({
    images: {
      base_url: `${base}/t/p/`, secure_base_url: `${base}/t/p/`,
      backdrop_sizes: ['w300', 'w780', 'w1280', 'original'], logo_sizes: ['w45', 'w92', 'w154', 'w185', 'w300', 'w500', 'original'],
      poster_sizes: ['w92', 'w154', 'w185', 'w342', 'w500', 'w780', 'original'], profile_sizes: ['w45', 'w185', 'h632', 'original'],
      still_sizes: ['w92', 'w185', 'w300', 'original'],
    },
    change_keys: [],
  }));
  router.add('/3/genre/movie/list', ({ url }) => json({ genres: genreList(langOf(url)) }));
  router.add('/3/movie/:list(popular|now_playing|upcoming|top_rated)', ({ url, params }) => {
    const [list, extra] = LISTS[params.list]();
    return page(url, list, langOf(url), extra);
  });
  router.add('/3/search/movie', ({ url }) => {
    const q = foldText(url.searchParams.get('query') ?? '').trim();
    const year = url.searchParams.get('primary_release_year') || url.searchParams.get('year');
    const list = q ? movies.filter((m) => (foldText(m.title.en).includes(q) || foldText(m.title.vi).includes(q)) && (!year || m.release_date.startsWith(year))) : [];
    return page(url, [...list].sort(byPopularity), langOf(url));
  });
  router.add('/3/discover/movie', ({ url }) => {
    const sort = SORTS[url.searchParams.get('sort_by') ?? 'popularity.desc'] ?? byPopularity;
    const list = movies.filter((m) => idsFilter(url.searchParams.get('with_genres'), m.genre_ids) && idsFilter(url.searchParams.get('with_companies'), m.company_ids));
    return page(url, [...list].sort(sort), langOf(url));
  });
  router.add('/3/movie/:id/credits', ({ url, params }) => json(movieCredits(found(movieById, params.id), langOf(url))));
  router.add('/3/movie/:id/videos', ({ url, params }) => json(movieVideos(found(movieById, params.id), videoLangs(url))));
  router.add('/3/movie/:id', ({ url, params }) => {
    const m = found(movieById, params.id);
    const lang = langOf(url);
    const append = (url.searchParams.get('append_to_response') ?? '').split(',');
    return json({
      ...movieDetails(m, lang),
      ...(append.includes('credits') ? { credits: movieCredits(m, lang) } : {}),
      ...(append.includes('videos') ? { videos: movieVideos(m, videoLangs(url)) } : {}),
    });
  });
  router.add('/3/person/:id/movie_credits', ({ url, params }) => json(personMovieCredits(found(personById, params.id), langOf(url))));
  router.add('/3/person/:id', ({ url, params }) => json(personDetails(found(personById, params.id), langOf(url))));
  router.add('/3/company/:id', ({ params }) => json(companyDetails(found(companyById, params.id))));
  router.add('/t/p/:size/:file', ({ params }) => {
    const m = params.file.match(/^(poster|backdrop|profile|logo)-(\d+)-\d+\.png$/);
    if (!m) throw notFound();
    const width = params.size === 'original' ? 780 : Number(params.size.slice(1)) || 342;
    const w = params.size.startsWith('h') ? width / IMAGE_RATIO[m[1]] : width;
    const [a, b] = PALETTE[Number(m[2]) % PALETTE.length];
    return raw(placeholderPng(w, w * IMAGE_RATIO[m[1]], a, b, IMAGE_MOTIF[m[1]]), 'image/png');
  }, { asset: true });
}

function videoLangs(url) {
  const extra = (url.searchParams.get('include_video_language') ?? '').split(',').map((s) => s.trim().slice(0, 2)).filter(Boolean);
  return [...new Set([langOf(url), ...extra])];
}
