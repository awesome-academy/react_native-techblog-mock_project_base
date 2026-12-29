# Movie DB API giả lập

Server chạy trên máy học viên, là nguồn dữ liệu của đề Movie DB. Đường dẫn và tham số theo kiểu TMDB API v3, nhưng **cấu trúc JSON là của riêng server này**: nhiều trường đã đổi tên hoặc bỏ bớt, nên đọc tài liệu của TMDB sẽ không khớp. Danh sách trường của từng endpoint nằm ở [docs/response-fields.md](docs/response-fields.md).

Dữ liệu là **hư cấu**: 40 phim, 40 người, 8 hãng phim, 19 thể loại (tên tiếng Anh và tiếng Việt). Ảnh poster, backdrop, avatar, logo là ảnh PNG do server tự vẽ. Không có nội dung nào lấy từ TMDB.

## Chạy

```bash
cd moviedb/moviedb-api
npm start        # http://localhost:4201
npm test
```

Cách app gọi tới server (máy ảo, máy thật, web) và các biến môi trường: xem [README chung](../../README.md#app-gọi-tới-server-bằng-địa-chỉ-nào).

## Khóa API

Gửi `Authorization: Bearer <chuỗi bất kỳ>` hoặc `?api_key=<chuỗi bất kỳ>`. Thiếu cả hai thì trả 401 (`error_code: 7`). Khóa không được kiểm tra, nhưng app vẫn phải đọc khóa từ biến môi trường như với một khóa thật.

## Endpoint hỗ trợ

| Đường dẫn | Tham số |
|---|---|
| `GET /3/configuration` | `images.base_url` trỏ về chính server này |
| `GET /3/genre/movie/list` | `language` |
| `GET /3/movie/popular`, `/now_playing`, `/upcoming`, `/top_rated` | `page`, `language` |
| `GET /3/search/movie` | `query` (không phân biệt dấu, tìm cả tên Anh và Việt), `year`, `page`, `language` |
| `GET /3/discover/movie` | `with_genres`, `with_companies` (`,` = và, `\|` = hoặc), `sort_by`, `page`, `language` |
| `GET /3/movie/{id}` | `append_to_response=credits,videos`, `include_video_language`, `language` |
| `GET /3/movie/{id}/credits`, `/3/movie/{id}/videos` | `language` |
| `GET /3/person/{id}`, `/3/person/{id}/movie_credits` | `language` |
| `GET /3/company/{id}` | |
| `GET /t/p/{size}/{file}.png` | ảnh, không cần khóa, không có độ trễ |

`language=vi-VN` trả tên phim, tóm tắt, thể loại bằng tiếng Việt; giá trị khác trả tiếng Anh. Mỗi trang 20 kết quả; `page` ngoài 1–500 trả 400 (`error_code: 22`).

## Dữ liệu để thử giao diện

- 12 phim đang chiếu, 8 phim sắp chiếu (điểm 0, chưa có lượt bình chọn), còn lại là phim cũ. Ngày phát hành tính lùi hoặc tiến từ ngày server khởi động, nên danh sách luôn “mới”.
- Có phim không có poster, phim thiếu tóm tắt tiếng Việt, người không có tiểu sử hoặc nơi sinh, người đã mất, hãng không có logo.
- Mã trailer YouTube là mã giả: hiển thị danh sách được, mở ra không xem được.
- Danh sách diễn viên của phim sinh ra từ 40 người, nên tổng số dòng credits nhiều hơn 40.

## Giới hạn

Chỉ có các endpoint trên, chỉ phương thức GET. Không có tài khoản, đánh giá, danh sách yêu thích phía server. Tham số không hỗ trợ thì bị bỏ qua.
