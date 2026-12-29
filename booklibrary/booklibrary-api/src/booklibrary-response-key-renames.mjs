// Keys this mock names differently from Open Library, so its format is its own (see docs/response-fields.md).
export const BOOKLIBRARY_KEY_RENAMES = {
  numFound: 'total', num_found: null, numFoundExact: null, documentation_url: null, docs: 'results',
  cover_i: 'cover_id', author_name: 'author_names', author_key: 'author_ids', first_publish_year: 'first_published',
  edition_count: 'editions_total', entries: 'items', size: 'total', work_count: 'works_total', covers: 'cover_ids',
  photos: 'photo_ids', publish_date: 'published', number_of_pages: 'pages', birth_date: 'born', death_date: 'died',
  latest_revision: null, revision: null,
};
