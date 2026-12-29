// Keys this mock names differently from TMDB, so its format is its own (see docs/response-fields.md).
export const MOVIEDB_KEY_RENAMES = {
  total_pages: 'page_count', total_results: 'result_count', vote_average: 'rating', vote_count: 'rating_count',
  release_date: 'released_on', poster_path: 'poster', backdrop_path: 'backdrop', profile_path: 'photo', logo_path: 'logo',
  original_title: 'title_original', genre_ids: 'genre_refs', overview: 'summary', known_for_department: 'main_department',
  production_companies: 'studios', place_of_birth: 'birthplace', status_code: 'error_code', status_message: 'error_message',
};
