# OfficeFix API

Backend Trainer cấp sẵn cho **Mock Project React Native**, đề **OfficeFix: báo và xử lý sự cố văn phòng**. Học viên làm app di động và gọi API này. Được sửa hoặc mở rộng backend nếu thiết kế của bạn cần: ghi thay đổi vào `docs/api.md`, làm trong pull request riêng có test. Thấy lỗi API thì báo Trainer.

- Chỉ dùng module có sẵn của Node.js, **không cần `npm install`**.
- Dữ liệu lưu ở `data/db.json`, ảnh lưu ở `data/uploads/`; tắt server dữ liệu vẫn còn. Lần chạy đầu tiên nạp dữ liệu mẫu từ `seed.json`.
- Tài liệu endpoint: [docs/api.md](docs/api.md).

## Chạy trên máy học viên

Cần Node.js 22 trở lên (khuyên dùng 24 LTS, cùng bản với tutorial).

```bash
npm start            # http://localhost:4000/api/v1, độ trễ 300 ms
npm run start:test   # độ trễ 0, bật POST /api/v1/__reset để đưa dữ liệu về ban đầu
curl -s localhost:4000/api/v1/health
```

Server nghe trên mọi địa chỉ mạng của máy, mỗi request in một dòng log. Cách đặt `EXPO_PUBLIC_API_URL` trong app:

| Nơi chạy app | Địa chỉ API |
|---|---|
| Điện thoại thật cùng Wi-Fi | `http://<IP LAN của máy tính>:4000/api/v1` |
| Máy ảo Android | `http://10.0.2.2:4000/api/v1` |
| Máy ảo iOS (macOS) | `http://localhost:4000/api/v1` |
| Bản cài thử (Mốc 4) | URL server Trainer cấp |

Muốn xóa hết dữ liệu đã tạo và quay về dữ liệu mẫu: tắt server, xóa thư mục `data/`, chạy lại.

## Tài khoản mẫu

| Email | Vai trò | Ghi chú |
|---|---|---|
| `an@officefix.dev` | employee | Phòng Kinh doanh |
| `binh@officefix.dev` | employee | Phòng Nhân sự |
| `cuong@officefix.dev` | technician | Hành chính · IT |
| `dung@officefix.dev` | technician | Hành chính · Cơ điện |
| `hai@officefix.dev` | admin | Hành chính |

Cả 5 tài khoản dùng chung mật khẩu demo khai báo ở `DEMO_PASSWORD` trong `src/config.mjs` (đổi được bằng biến `API_DEMO_PASSWORD`). Mật khẩu này chỉ để học.

Mã QR dán ở các phòng là chuỗi `code` của vị trí (`OF-A-501` … `OF-A-6WC`, xem `GET /locations`). Để thử quét QR, tạo mã QR từ các chuỗi này bằng một trang tạo QR bất kỳ.

## Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `4000` | Cổng server |
| `API_DELAY_MS` | `300` | Độ trễ giả lập; đặt `2000` để thấy rõ trạng thái đang tải |
| `API_FAIL_RATE` | `0` | Tỉ lệ request trả 503 ngẫu nhiên (0–1), dùng để thử xử lý lỗi và thử lại |
| `API_ACCESS_TTL_SEC` | `3600` | Thời hạn access token; đặt `30` để thử luồng token hết hạn |
| `API_REFRESH_TTL_SEC` | `604800` | Thời hạn refresh token (7 ngày) |
| `API_JWT_SECRET` | khóa dev | Khóa ký token; **bắt buộc đổi khi chạy trên server** |
| `API_DEMO_PASSWORD` | xem `src/config.mjs` | Mật khẩu chung của tài khoản mẫu |
| `API_PUBLIC_URL` | — | URL công khai của server (ví dụ `https://officefix.example.com`), dùng để tạo URL ảnh khi chạy sau reverse proxy |
| `API_CORS_ORIGIN` | `*` | Origin được phép khi gọi từ trình duyệt (Expo web) |
| `API_ALLOW_RESET` | — | Đặt `1` để bật `POST /api/v1/__reset` |
| `API_DATA_DIR` | `./data` | Thư mục lưu dữ liệu và ảnh |

## Triển khai cho Mốc 4 (Trainer)

Bản cài thử trên điện thoại cần gọi API qua Internet. Trên VPS có Docker:

```bash
API_JWT_SECRET='<chuỗi ngẫu nhiên>' API_PUBLIC_URL='https://<tên miền>' docker compose up -d --build
docker compose logs -f
```

Dữ liệu nằm trong volume `officefix-data`. Nên đặt server sau reverse proxy có HTTPS: bản build release trên Android và iOS mặc định chặn kết nối `http://` không mã hóa.

## Kiểm thử

```bash
npm test
```

Bộ test chạy server trên cổng ngẫu nhiên với thư mục dữ liệu tạm, kiểm tra quyền theo vai trò, luồng trạng thái, kiểm tra dữ liệu, chống tạo trùng, upload ảnh và thống kê.
