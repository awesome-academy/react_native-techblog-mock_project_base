# Trường dữ liệu trả về — booklibrary-api

Sinh tự động từ response thật của server giả lập (`node _shared/mock-api-kit/write-response-field-docs.mjs`). Mỗi dòng là một trường: đường dẫn JSON và kiểu. `[]` là phần tử của mảng; kiểu có `null` là trường có thể rỗng; trường chỉ có ở một số bản ghi vẫn được liệt kê.

## Tìm sách

`GET /search.json`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.total` | number |
| `$.start` | number |
| `$.q` | string |
| `$.offset` | null |
| `$.results` | array |
| `$.results[]` | object |
| `$.results[].key` | string |
| `$.results[].type` | string |
| `$.results[].title` | string |
| `$.results[].author_names` | array |
| `$.results[].author_names[]` | string |
| `$.results[].author_ids` | array |
| `$.results[].author_ids[]` | string |
| `$.results[].cover_id` | number |
| `$.results[].cover_edition_key` | string |
| `$.results[].first_published` | number |
| `$.results[].editions_total` | number |
| `$.results[].language` | array |
| `$.results[].language[]` | string |
| `$.results[].subject` | array |
| `$.results[].subject[]` | string |
| `$.results[].has_fulltext` | boolean |
| `$.results[].ebook_access` | string |
| `$.results[].public_scan_b` | boolean |

## Sách theo chủ đề

`GET /subjects/{subject}.json`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.key` | string |
| `$.name` | string |
| `$.subject_type` | string |
| `$.solr_query` | string |
| `$.works_total` | number |
| `$.works` | array |
| `$.works[]` | object |
| `$.works[].key` | string |
| `$.works[].title` | string |
| `$.works[].editions_total` | number |
| `$.works[].cover_id` | null|number|number|number|number|number|number |
| `$.works[].cover_edition_key` | null|string|string|string|string|string|string |
| `$.works[].subject` | array |
| `$.works[].subject[]` | string |
| `$.works[].ia_collection` | array |
| `$.works[].printdisabled` | boolean |
| `$.works[].lending_edition` | null |
| `$.works[].lending_identifier` | null |
| `$.works[].authors` | array |
| `$.works[].authors[]` | object |
| `$.works[].authors[].key` | string |
| `$.works[].authors[].name` | string |
| `$.works[].first_published` | number |
| `$.works[].ia` | null |
| `$.works[].public_scan` | boolean |
| `$.works[].has_fulltext` | boolean |
| `$.works[].availability` | object |
| `$.works[].availability.status` | string |
| `$.works[].availability.available_to_browse` | boolean |
| `$.works[].availability.available_to_borrow` | boolean |
| `$.works[].availability.available_to_waitlist` | boolean |
| `$.works[].availability.is_printdisabled` | boolean |
| `$.works[].availability.is_readable` | boolean |
| `$.works[].availability.is_lendable` | boolean |
| `$.works[].availability.is_previewable` | boolean |
| `$.works[].availability.identifier` | null |
| `$.works[].availability.isbn` | null |
| `$.works[].availability.oclc` | null |
| `$.works[].availability.openlibrary_work` | string |
| `$.works[].availability.openlibrary_edition` | string |
| `$.works[].availability.last_loan_date` | null |
| `$.works[].availability.num_waitlist` | null |
| `$.works[].availability.last_waitlist_date` | null |
| `$.works[].availability.is_restricted` | boolean |
| `$.works[].availability.is_browseable` | boolean |
| `$.works[].availability.__src__` | string |

## Tác phẩm

`GET /works/{id}.json`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.title` | string |
| `$.key` | string |
| `$.authors` | array |
| `$.authors[]` | object |
| `$.authors[].author` | object |
| `$.authors[].author.key` | string |
| `$.authors[].type` | object |
| `$.authors[].type.key` | string |
| `$.type` | object |
| `$.type.key` | string |
| `$.description` | object|string |
| `$.description.type` | string |
| `$.description.value` | string |
| `$.cover_ids` | array |
| `$.cover_ids[]` | number |
| `$.subjects` | array |
| `$.subjects[]` | string |
| `$.first_publish_date` | string |
| `$.created` | object |
| `$.created.type` | string |
| `$.created.value` | string |
| `$.last_modified` | object |
| `$.last_modified.type` | string |
| `$.last_modified.value` | string |

## Ấn bản của tác phẩm

`GET /works/{id}/editions.json`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.links` | object |
| `$.links.self` | string |
| `$.links.work` | string |
| `$.total` | number |
| `$.items` | array |
| `$.items[]` | object |
| `$.items[].type` | object |
| `$.items[].type.key` | string |
| `$.items[].title` | string |
| `$.items[].key` | string |
| `$.items[].works` | array |
| `$.items[].works[]` | object |
| `$.items[].works[].key` | string |
| `$.items[].authors` | array |
| `$.items[].authors[]` | object |
| `$.items[].authors[].key` | string |
| `$.items[].publishers` | array |
| `$.items[].publishers[]` | string |
| `$.items[].published` | string |
| `$.items[].pages` | number |
| `$.items[].languages` | array |
| `$.items[].languages[]` | object |
| `$.items[].languages[].key` | string |
| `$.items[].cover_ids` | array |
| `$.items[].cover_ids[]` | number |
| `$.items[].created` | object |
| `$.items[].created.type` | string |
| `$.items[].created.value` | string |
| `$.items[].last_modified` | object |
| `$.items[].last_modified.type` | string |
| `$.items[].last_modified.value` | string |

## Tác giả

`GET /authors/{id}.json`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.key` | string |
| `$.name` | string |
| `$.personal_name` | string |
| `$.born` | string |
| `$.bio` | object|string |
| `$.bio.type` | string |
| `$.bio.value` | string |
| `$.photo_ids` | array |
| `$.photo_ids[]` | number |
| `$.alternate_names` | array |
| `$.source_records` | array |
| `$.type` | object |
| `$.type.key` | string |
| `$.created` | object |
| `$.created.type` | string |
| `$.created.value` | string |
| `$.last_modified` | object |
| `$.last_modified.type` | string |
| `$.last_modified.value` | string |
| `$.died` | string |

## Tác phẩm của tác giả

`GET /authors/{id}/works.json`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.links` | object |
| `$.links.self` | string |
| `$.links.author` | string |
| `$.links.next` | string |
| `$.total` | number |
| `$.items` | array |
| `$.items[]` | object |
| `$.items[].title` | string |
| `$.items[].key` | string |
| `$.items[].authors` | array |
| `$.items[].authors[]` | object |
| `$.items[].authors[].author` | object |
| `$.items[].authors[].author.key` | string |
| `$.items[].authors[].type` | object |
| `$.items[].authors[].type.key` | string |
| `$.items[].type` | object |
| `$.items[].type.key` | string |
| `$.items[].description` | object|string |
| `$.items[].description.type` | string |
| `$.items[].description.value` | string |
| `$.items[].cover_ids` | array |
| `$.items[].cover_ids[]` | number |
| `$.items[].subjects` | array |
| `$.items[].subjects[]` | string |
| `$.items[].first_publish_date` | string |
| `$.items[].created` | object |
| `$.items[].created.type` | string |
| `$.items[].created.value` | string |
| `$.items[].last_modified` | object |
| `$.items[].last_modified.type` | string |
| `$.items[].last_modified.value` | string |

## Lỗi truy vấn bị chặn (422)

`GET /search.json`

| Trường | Kiểu |
|---|---|
| `$` | object |
| `$.detail` | array |
| `$.detail[]` | object |
| `$.detail[].type` | string |
| `$.detail[].loc` | array |
| `$.detail[].loc[]` | string |
| `$.detail[].msg` | string |
| `$.detail[].input` | string |
| `$.detail[].ctx` | object |
| `$.detail[].ctx.error` | object |
