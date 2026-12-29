# Trường dữ liệu trả về — moviedb-api

Sinh tự động từ response thật của server giả lập (`node _shared/mock-api-kit/write-response-field-docs.mjs`). Mỗi dòng là một trường: đường dẫn JSON và kiểu. `[]` là phần tử của mảng; kiểu có `null` là trường có thể rỗng; trường chỉ có ở một số bản ghi vẫn được liệt kê.

## Cấu hình ảnh

`GET /3/configuration`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.images` | object |
| `$.images.base_url` | string |
| `$.images.secure_base_url` | string |
| `$.images.backdrop_sizes` | array |
| `$.images.backdrop_sizes[]` | string |
| `$.images.logo_sizes` | array |
| `$.images.logo_sizes[]` | string |
| `$.images.poster_sizes` | array |
| `$.images.poster_sizes[]` | string |
| `$.images.profile_sizes` | array |
| `$.images.profile_sizes[]` | string |
| `$.images.still_sizes` | array |
| `$.images.still_sizes[]` | string |
| `$.change_keys` | array |

## Thể loại

`GET /3/genre/movie/list`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.genres` | array |
| `$.genres[]` | object |
| `$.genres[].id` | number |
| `$.genres[].name` | string |

## Danh sách phim (popular, top_rated)

`GET /3/movie/popular`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.page` | number |
| `$.results` | array |
| `$.results[]` | object |
| `$.results[].adult` | boolean |
| `$.results[].backdrop` | null|string |
| `$.results[].genre_refs` | array |
| `$.results[].genre_refs[]` | number |
| `$.results[].id` | number |
| `$.results[].original_language` | string |
| `$.results[].title_original` | string |
| `$.results[].summary` | string |
| `$.results[].popularity` | number |
| `$.results[].poster` | null|string |
| `$.results[].released_on` | string |
| `$.results[].title` | string |
| `$.results[].video` | boolean |
| `$.results[].rating` | number |
| `$.results[].rating_count` | number |
| `$.page_count` | number |
| `$.result_count` | number |

## Danh sách có khoảng ngày (now_playing, upcoming)

`GET /3/movie/now_playing`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.dates` | object |
| `$.dates.maximum` | string |
| `$.dates.minimum` | string |
| `$.page` | number |
| `$.results` | array |
| `$.results[]` | object |
| `$.results[].adult` | boolean |
| `$.results[].backdrop` | null|string |
| `$.results[].genre_refs` | array |
| `$.results[].genre_refs[]` | number |
| `$.results[].id` | number |
| `$.results[].original_language` | string |
| `$.results[].title_original` | string |
| `$.results[].summary` | string |
| `$.results[].popularity` | number |
| `$.results[].poster` | string |
| `$.results[].released_on` | string |
| `$.results[].title` | string |
| `$.results[].video` | boolean |
| `$.results[].rating` | number |
| `$.results[].rating_count` | number |
| `$.page_count` | number |
| `$.result_count` | number |

## Tìm phim

`GET /3/search/movie`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.page` | number |
| `$.results` | array |
| `$.results[]` | object |
| `$.results[].adult` | boolean |
| `$.results[].backdrop` | null|null|string|string|string|string|string|string|string|string|string|string|string|string|string|string|string |
| `$.results[].genre_refs` | array |
| `$.results[].genre_refs[]` | number |
| `$.results[].id` | number |
| `$.results[].original_language` | string |
| `$.results[].title_original` | string |
| `$.results[].summary` | string |
| `$.results[].popularity` | number |
| `$.results[].poster` | null|string|string|string|string|string|string|string|string|string|string|string |
| `$.results[].released_on` | string |
| `$.results[].title` | string |
| `$.results[].video` | boolean |
| `$.results[].rating` | number |
| `$.results[].rating_count` | number |
| `$.page_count` | number |
| `$.result_count` | number |

## Lọc phim

`GET /3/discover/movie`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.page` | number |
| `$.results` | array |
| `$.results[]` | object |
| `$.results[].adult` | boolean |
| `$.results[].backdrop` | null|string|string|string|string |
| `$.results[].genre_refs` | array |
| `$.results[].genre_refs[]` | number |
| `$.results[].id` | number |
| `$.results[].original_language` | string |
| `$.results[].title_original` | string |
| `$.results[].summary` | string |
| `$.results[].popularity` | number |
| `$.results[].poster` | string |
| `$.results[].released_on` | string |
| `$.results[].title` | string |
| `$.results[].video` | boolean |
| `$.results[].rating` | number |
| `$.results[].rating_count` | number |
| `$.page_count` | number |
| `$.result_count` | number |

## Chi tiết phim (kèm credits, videos)

`GET /3/movie/{id}`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.adult` | boolean |
| `$.backdrop` | string |
| `$.id` | number |
| `$.original_language` | string |
| `$.title_original` | string |
| `$.summary` | string |
| `$.popularity` | number |
| `$.poster` | string |
| `$.released_on` | string |
| `$.title` | string |
| `$.video` | boolean |
| `$.rating` | number |
| `$.rating_count` | number |
| `$.belongs_to_collection` | null |
| `$.budget` | number |
| `$.genres` | array |
| `$.genres[]` | object |
| `$.genres[].id` | number |
| `$.genres[].name` | string |
| `$.homepage` | string |
| `$.imdb_id` | null |
| `$.origin_country` | array |
| `$.origin_country[]` | string |
| `$.studios` | array |
| `$.studios[]` | object |
| `$.studios[].id` | number |
| `$.studios[].logo` | string |
| `$.studios[].name` | string |
| `$.studios[].origin_country` | string |
| `$.production_countries` | array |
| `$.production_countries[]` | object |
| `$.production_countries[].iso_3166_1` | string |
| `$.production_countries[].name` | string |
| `$.revenue` | number |
| `$.runtime` | number |
| `$.spoken_languages` | array |
| `$.spoken_languages[]` | object |
| `$.spoken_languages[].english_name` | string |
| `$.spoken_languages[].iso_639_1` | string |
| `$.spoken_languages[].name` | string |
| `$.status` | string |
| `$.tagline` | string |
| `$.credits` | object |
| `$.credits.id` | number |
| `$.credits.cast` | array |
| `$.credits.cast[]` | object |
| `$.credits.cast[].adult` | boolean |
| `$.credits.cast[].gender` | number |
| `$.credits.cast[].id` | number |
| `$.credits.cast[].main_department` | string |
| `$.credits.cast[].name` | string |
| `$.credits.cast[].original_name` | string |
| `$.credits.cast[].popularity` | number |
| `$.credits.cast[].photo` | string |
| `$.credits.cast[].cast_id` | number |
| `$.credits.cast[].character` | string |
| `$.credits.cast[].credit_id` | string |
| `$.credits.cast[].order` | number |
| `$.credits.crew` | array |
| `$.credits.crew[]` | object |
| `$.credits.crew[].adult` | boolean |
| `$.credits.crew[].gender` | number |
| `$.credits.crew[].id` | number |
| `$.credits.crew[].main_department` | string |
| `$.credits.crew[].name` | string |
| `$.credits.crew[].original_name` | string |
| `$.credits.crew[].popularity` | number |
| `$.credits.crew[].photo` | string |
| `$.credits.crew[].credit_id` | string |
| `$.credits.crew[].department` | string |
| `$.credits.crew[].job` | string |
| `$.videos` | object |
| `$.videos.id` | number |
| `$.videos.results` | array |
| `$.videos.results[]` | object |
| `$.videos.results[].iso_639_1` | string |
| `$.videos.results[].iso_3166_1` | string |
| `$.videos.results[].name` | string |
| `$.videos.results[].key` | string |
| `$.videos.results[].site` | string |
| `$.videos.results[].size` | number |
| `$.videos.results[].type` | string |
| `$.videos.results[].official` | boolean |
| `$.videos.results[].published_at` | string |
| `$.videos.results[].id` | string |

## Diễn viên và đoàn phim

`GET /3/movie/{id}/credits`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.id` | number |
| `$.cast` | array |
| `$.cast[]` | object |
| `$.cast[].adult` | boolean |
| `$.cast[].gender` | number |
| `$.cast[].id` | number |
| `$.cast[].main_department` | string |
| `$.cast[].name` | string |
| `$.cast[].original_name` | string |
| `$.cast[].popularity` | number |
| `$.cast[].photo` | string |
| `$.cast[].cast_id` | number |
| `$.cast[].character` | string |
| `$.cast[].credit_id` | string |
| `$.cast[].order` | number |
| `$.crew` | array |
| `$.crew[]` | object |
| `$.crew[].adult` | boolean |
| `$.crew[].gender` | number |
| `$.crew[].id` | number |
| `$.crew[].main_department` | string |
| `$.crew[].name` | string |
| `$.crew[].original_name` | string |
| `$.crew[].popularity` | number |
| `$.crew[].photo` | string |
| `$.crew[].credit_id` | string |
| `$.crew[].department` | string |
| `$.crew[].job` | string |

## Video

`GET /3/movie/{id}/videos`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.id` | number |
| `$.results` | array |
| `$.results[]` | object |
| `$.results[].iso_639_1` | string |
| `$.results[].iso_3166_1` | string |
| `$.results[].name` | string |
| `$.results[].key` | string |
| `$.results[].site` | string |
| `$.results[].size` | number |
| `$.results[].type` | string |
| `$.results[].official` | boolean |
| `$.results[].published_at` | string |
| `$.results[].id` | string |

## Người

`GET /3/person/{id}`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.adult` | boolean |
| `$.also_known_as` | array |
| `$.also_known_as[]` | string |
| `$.biography` | string |
| `$.birthday` | string |
| `$.deathday` | null |
| `$.gender` | number |
| `$.homepage` | null |
| `$.id` | number |
| `$.imdb_id` | null |
| `$.main_department` | string |
| `$.name` | string |
| `$.birthplace` | string |
| `$.popularity` | number |
| `$.photo` | string |

## Phim của một người

`GET /3/person/{id}/movie_credits`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.cast` | array |
| `$.crew` | array |
| `$.crew[]` | object |
| `$.crew[].adult` | boolean |
| `$.crew[].backdrop` | null|string |
| `$.crew[].genre_refs` | array |
| `$.crew[].genre_refs[]` | number |
| `$.crew[].id` | number |
| `$.crew[].original_language` | string |
| `$.crew[].title_original` | string |
| `$.crew[].summary` | string |
| `$.crew[].popularity` | number |
| `$.crew[].poster` | string |
| `$.crew[].released_on` | string |
| `$.crew[].title` | string |
| `$.crew[].video` | boolean |
| `$.crew[].rating` | number |
| `$.crew[].rating_count` | number |
| `$.crew[].credit_id` | string |
| `$.crew[].department` | string |
| `$.crew[].job` | string |
| `$.id` | number |

## Hãng phim

`GET /3/company/{id}`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.description` | string |
| `$.headquarters` | string |
| `$.homepage` | string |
| `$.id` | number |
| `$.logo` | string |
| `$.name` | string |
| `$.origin_country` | string |
| `$.parent_company` | null |
