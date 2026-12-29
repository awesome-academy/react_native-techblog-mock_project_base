# Book Library API giả lập

Server chạy trên máy học viên, là nguồn dữ liệu của đề Book Library, gồm cả ảnh bìa. Đường dẫn và tham số theo kiểu Open Library API, nhưng **cấu trúc JSON là của riêng server này**: nhiều trường đã đổi tên hoặc bỏ bớt, nên đọc tài liệu của Open Library sẽ không khớp. Danh sách trường của từng endpoint nằm ở [docs/response-fields.md](docs/response-fields.md).

Dữ liệu là **hư cấu**: 40 tác phẩm (10 cho mỗi chủ đề `fantasy`, `science`, `history`, `romance`), 16 tác giả, 40 ấn bản. Ảnh bìa và ảnh tác giả là PNG do server tự vẽ. Không có nội dung nào lấy từ Open Library.

## Chạy

```bash
cd booklibrary/booklibrary-api
npm start        # http://localhost:4203
npm test
```

Cách app gọi tới server và các biến môi trường: xem [README chung](../../README.md#app-gọi-tới-server-bằng-địa-chỉ-nào).

Server không cần khóa API.

## Endpoint hỗ trợ

| Đường dẫn | Tham số |
|---|---|
| `GET /search.json` | `q`, `title`, `author`, `fields` (tên trường của server này, ví dụ `key,title,author_names,cover_id`), `sort` (`new`, `old`, `title`), `page`, `limit`, `offset` |
| `GET /subjects/{subject}.json` | `limit` (mặc định 12), `offset` |
| `GET /works/{id}.json` | |
| `GET /works/{id}/editions.json` | `limit`, `offset` |
| `GET /authors/{id}.json` | |
| `GET /authors/{id}/works.json` | `limit`, `offset` |
| `GET /b/id/{cover_id}-{S\|M\|L}.jpg` | ảnh bìa (rộng 60/180/500 px), `default=false` |
| `GET /a/id/{photo_id}-{S\|M\|L}.jpg` | ảnh tác giả |

Đường dẫn ảnh có đuôi `.jpg` nhưng nội dung là PNG; `Image` của React Native hiển thị bình thường. Mã ảnh không tồn tại trả ảnh trong suốt 1×1, thêm `?default=false` thì trả 404.

## Dữ liệu để thử giao diện

- `description` của tác phẩm và `bio` của tác giả có **ba dạng**: chuỗi, object `{ "type": "/type/text", "value": "…" }`, hoặc không có trường. App phải xử lý cả ba.
- Có tác phẩm không có bìa (không có `cover_id`), ấn bản không có số trang hoặc nhà xuất bản, ngày xuất bản nhiều định dạng (`1998`, `March 2003`, `2010-05-01`, `c1921`).
- Tác phẩm *The Island That Drifted North* có 12 ấn bản để thử phân trang và nút “xem tất cả”.
- Tìm không phân biệt dấu: `q=tran minh khue` tìm được sách của tác giả Trần Minh Khuê.
- `q=the` trả **422** (truy vấn quá chung bị chặn), để thử nhánh lỗi tìm kiếm.

## Giới hạn

Chỉ có các endpoint trên, chỉ phương thức GET. Không có ISBN, mượn sách, đọc trực tuyến; trường `availability` luôn báo không mượn được.
