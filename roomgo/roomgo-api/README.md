# RoomGo API

Backend Trainer cấp sẵn cho **Mock Project React Native**, đề **RoomGo: đặt phòng họp và check-in bằng QR**. Học viên làm app di động và gọi API này. Được sửa hoặc mở rộng backend nếu thiết kế của bạn cần: ghi thay đổi vào `docs/api.md`, làm trong pull request riêng có test. Thấy lỗi API thì báo Trainer.

- Chỉ dùng module có sẵn của Node.js, **không cần `npm install`**.
- Dữ liệu lưu ở `data/db.json`; tắt server dữ liệu vẫn còn. Lần chạy đầu tiên nạp dữ liệu mẫu từ `seed.json`, mọi ngày giờ tính theo thời điểm chạy: luôn có một cuộc họp sắp tới giờ check-in, một cuộc họp đang diễn ra, một lịch vừa bị tự trả phòng, lịch hôm qua và tuần tới.
- Tài liệu endpoint và quy tắc nghiệp vụ: [docs/api.md](docs/api.md).

## Chạy trên máy học viên

Cần Node.js 22 trở lên (khuyên dùng 24 LTS, cùng bản với tutorial).

```bash
npm start            # http://localhost:4000/api/v1, độ trễ 300 ms
npm run start:test   # độ trễ 0, bật POST /api/v1/__reset và POST /api/v1/__clock
curl -s localhost:4000/api/v1/health
```

Server nghe trên mọi địa chỉ mạng của máy, mỗi request in một dòng log. Cách đặt `EXPO_PUBLIC_API_URL` trong app:

| Nơi chạy app | Địa chỉ API |
|---|---|
| Điện thoại thật cùng Wi-Fi | `http://<IP LAN của máy tính>:4000/api/v1` |
| Máy ảo Android | `http://10.0.2.2:4000/api/v1` |
| Máy ảo iOS (macOS) | `http://localhost:4000/api/v1` |
| Bản cài thử (Mốc 4) | URL server Trainer cấp |

Dữ liệu mẫu cũ đi sau vài ngày (cuộc họp mẫu đã qua). Muốn có lại dữ liệu mẫu theo giờ hiện tại: tắt server, xóa thư mục `data/`, chạy lại; hoặc chạy `npm run start:test` rồi gọi `curl -X POST localhost:4000/api/v1/__reset`.

## Tài khoản mẫu

| Email | Vai trò | Ghi chú |
|---|---|---|
| `an@roomgo.dev` | employee | Phòng Kinh doanh; có cuộc họp sắp check-in, lịch lặp hằng tuần |
| `binh@roomgo.dev` | employee | Phòng Nhân sự; đang họp (đã check-in) |
| `chi@roomgo.dev` | employee | Phòng Kỹ thuật; có lịch vừa bị tự trả phòng |
| `dung@roomgo.dev` | employee | Phòng Marketing; có lịch bị từ chối |
| `hoa@roomgo.dev` | room_admin | Hành chính |
| `khanh@roomgo.dev` | room_admin | Hành chính |

Cả 6 tài khoản dùng chung mật khẩu demo khai báo ở `DEMO_PASSWORD` trong `src/config.mjs` (đổi được bằng biến `API_DEMO_PASSWORD`). Mật khẩu này chỉ để học.

Mã QR dán ở cửa mỗi phòng là chuỗi `code` của phòng (`RG-5-HALONG`, `RG-5-SAPA`, `RG-5-HUE`, `RG-6-HOIAN`, `RG-6-DALAT`, `RG-6-SAIGON`, `RG-7-MEKONG`; xem `GET /rooms`). Để thử quét QR, tạo mã QR từ các chuỗi này bằng một trang tạo QR bất kỳ, mở trên màn hình khác hoặc in ra.

## Thử check-in và tự trả phòng không cần chờ

Chạy `npm run start:test`, rồi đặt giờ giả cho server:

```bash
curl -X POST localhost:4000/api/v1/__clock -H 'Content-Type: application/json' -d '{"now":"2026-12-24T01:55:00.000Z"}'
curl -X POST localhost:4000/api/v1/__clock -H 'Content-Type: application/json' -d '{"now":null}'   # về giờ thật
```

Giờ giả chỉ ảnh hưởng quy tắc lịch (khung check-in, tự trả phòng, nhắc lịch, "hôm nay"); token vẫn tính hạn theo giờ thật.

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
| `API_CORS_ORIGIN` | `*` | Origin được phép khi gọi từ trình duyệt (Expo web) |
| `API_ALLOW_RESET` | — | Đặt `1` để bật `POST /api/v1/__reset` và `POST /api/v1/__clock` |
| `API_DATA_DIR` | `./data` | Thư mục lưu dữ liệu |

## Triển khai cho Mốc 4 (Trainer)

Bản cài thử trên điện thoại cần gọi API qua Internet. Trên VPS có Docker:

```bash
API_JWT_SECRET='<chuỗi ngẫu nhiên>' docker compose up -d --build
docker compose logs -f
```

Dữ liệu nằm trong volume `roomgo-data`. Trước buổi UAT, muốn có dữ liệu mẫu theo ngày hôm đó thì xóa volume (`docker compose down -v`) rồi chạy lại. Nên đặt server sau reverse proxy có HTTPS: bản build release trên Android và iOS mặc định chặn kết nối `http://` không mã hóa.

## Kiểm thử

```bash
npm test
```

Bộ test chạy server trên cổng ngẫu nhiên với thư mục dữ liệu tạm, kiểm tra đăng nhập và token hết hạn, quyền theo vai trò, tìm phòng trống, kiểm tra dữ liệu theo trường, trùng lịch 409, khung giờ check-in, tự trả phòng, duyệt, bảo trì, đặt lặp, chống tạo trùng, phân trang, thông báo và thống kê.
