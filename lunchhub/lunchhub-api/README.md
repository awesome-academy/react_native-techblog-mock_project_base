# LunchHub API

Backend Trainer cấp sẵn cho **Mock Project React Native**, đề **LunchHub: đặt suất ăn trưa văn phòng**. Học viên làm app di động và gọi API này. Được sửa hoặc mở rộng backend nếu thiết kế của bạn cần: ghi thay đổi vào `docs/api.md`, làm trong pull request riêng có test. Thấy lỗi API thì báo Trainer.

- Chỉ dùng module có sẵn của Node.js, **không cần `npm install`**.
- Dữ liệu lưu ở `data/db.json`, ảnh lưu ở `data/uploads/`; tắt server dữ liệu vẫn còn. Lần chạy đầu tiên nạp dữ liệu mẫu từ `seed.json`.
- Tài liệu endpoint và quy tắc nghiệp vụ: [docs/api.md](docs/api.md).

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

## Dữ liệu mẫu tính theo ngày chạy server

Ngày trong dữ liệu mẫu không cố định mà tính theo **hôm nay** lúc nạp dữ liệu, nên demo ngày nào cũng chạy:

- Thực đơn từ 3 ngày trước tới 5 ngày sau (kể cả cuối tuần). Từ hôm nay tới 3 ngày sau đã công bố; ngày +4 và +5 còn là bản nháp để admin thử công bố.
- 13 món có ảnh minh họa, nhãn (chay, cay, món nước, ít dầu mỡ) và chất gây dị ứng.
- 12 suất đặt: đã nhận và đã đánh giá ở các ngày trước, một suất bỏ lỡ hôm qua, suất hôm nay ở đủ trạng thái `placed`, `ready`, `picked_up`, suất ngày mai còn sửa được. Món "Cơm gà xào sả ớt" ngày mai chỉ có 1 suất và đã hết.

Dữ liệu được nạp một lần rồi giữ nguyên. Sang ngày khác muốn có lại dữ liệu mẫu mới: tắt server, xóa thư mục `data/`, chạy lại (hoặc gọi `POST /api/v1/__reset` khi chạy `npm run start:test`).

## Thử giờ chốt đặt món

Giờ chốt mặc định là 10:00 theo giờ Việt Nam (`API_ORDER_CUTOFF`, `API_UTC_OFFSET`). Để thấy cả hai phía của giờ chốt mà không phải chờ:

```bash
API_ORDER_CUTOFF=00:00 npm start   # suất hôm nay đã chốt: đặt, sửa, hủy trả 409 ORDER_CLOSED; ngày mai vẫn đặt được
API_ORDER_CUTOFF=23:59 npm start   # hôm nay vẫn còn đặt được tới gần nửa đêm
```

Muốn thử thông báo nhắc giờ chốt (`cutoff_reminder`): đặt `API_ORDER_CUTOFF` khoảng 30 phút sau giờ hiện tại, đăng nhập bằng tài khoản chưa đặt suất hôm nay (`dung`) rồi gọi `GET /notifications`. Trên Windows (PowerShell) đặt biến bằng `$env:API_ORDER_CUTOFF="00:00"; npm start`.

## Tài khoản mẫu

| Email | Vai trò | Ghi chú |
|---|---|---|
| `an@lunchhub.dev` | employee | Phòng Kinh doanh; có suất hôm nay đã sẵn sàng, suất ngày mai còn sửa được |
| `binh@lunchhub.dev` | employee | Phòng Nhân sự; có suất bỏ lỡ hôm qua |
| `chi@lunchhub.dev` | employee | Phòng Kỹ thuật |
| `dung@lunchhub.dev` | employee | Phòng Kế toán; hạn mức chỉ **1 suất/tháng** để thử hết hạn mức; chưa đặt suất nào |
| `hoa@lunchhub.dev` | kitchen | Bếp Cơm Nhà Hoa |
| `khoa@lunchhub.dev` | kitchen | Bếp Cơm Nhà Hoa |
| `hai@lunchhub.dev` | admin | Hành chính |

Cả 7 tài khoản dùng chung mật khẩu demo khai báo ở `DEMO_PASSWORD` trong `src/config.mjs` (đổi được bằng biến `API_DEMO_PASSWORD`). Mật khẩu này chỉ để học.

Mã QR nhận suất là chuỗi `pickupCode` của suất (dạng `LHP-` + 12 ký tự), chỉ người đặt thấy trong `GET /orders/:id`. Để thử quét QR bằng tài khoản bếp, tạo mã QR từ chuỗi này bằng một trang tạo QR bất kỳ, hoặc hiện QR trên app nhân viên ở máy khác.

## Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `4000` | Cổng server |
| `API_DELAY_MS` | `300` | Độ trễ giả lập; đặt `2000` để thấy rõ trạng thái đang tải |
| `API_FAIL_RATE` | `0` | Tỉ lệ request trả 503 ngẫu nhiên (0–1), dùng để thử xử lý lỗi và thử lại |
| `API_ACCESS_TTL_SEC` | `3600` | Thời hạn access token; đặt `30` để thử luồng token hết hạn |
| `API_REFRESH_TTL_SEC` | `604800` | Thời hạn refresh token (7 ngày) |
| `API_ORDER_CUTOFF` | `10:00` | Giờ chốt đặt, sửa, hủy suất của mỗi ngày (`HH:MM`, giờ văn phòng) |
| `API_UTC_OFFSET` | `+07:00` | Múi giờ văn phòng, dùng để tính "hôm nay" và giờ chốt |
| `API_MONTHLY_QUOTA` | `22` | Số suất công ty trả mỗi tháng cho một nhân viên (trừ người có hạn mức riêng trong dữ liệu mẫu) |
| `API_REMINDER_MINUTES` | `60` | Nhắc người chưa đặt trong khoảng bao nhiêu phút trước giờ chốt |
| `API_JWT_SECRET` | khóa dev | Khóa ký token; **bắt buộc đổi khi chạy trên server** |
| `API_DEMO_PASSWORD` | xem `src/config.mjs` | Mật khẩu chung của tài khoản mẫu |
| `API_PUBLIC_URL` | — | URL công khai của server (ví dụ `https://lunchhub.example.com`), dùng để tạo URL ảnh khi chạy sau reverse proxy |
| `API_CORS_ORIGIN` | `*` | Origin được phép khi gọi từ trình duyệt (Expo web) |
| `API_ALLOW_RESET` | — | Đặt `1` để bật `POST /api/v1/__reset` |
| `API_DATA_DIR` | `./data` | Thư mục lưu dữ liệu và ảnh |

## Triển khai cho Mốc 4 (Trainer)

Bản cài thử trên điện thoại cần gọi API qua Internet. Trên VPS có Docker:

```bash
API_JWT_SECRET='<chuỗi ngẫu nhiên>' API_PUBLIC_URL='https://<tên miền>' docker compose up -d --build
docker compose logs -f
```

Dữ liệu nằm trong volume `lunchhub-data`. Server trong container chạy giờ UTC nhưng "hôm nay" và giờ chốt tính theo `API_UTC_OFFSET`, nên không cần chỉnh múi giờ máy chủ. Muốn đưa dữ liệu mẫu về hôm nay trước buổi UAT: `docker compose down -v` rồi chạy lại. Nên đặt server sau reverse proxy có HTTPS: bản build release trên Android và iOS mặc định chặn kết nối `http://` không mã hóa.

## Kiểm thử

```bash
npm test
```

Bộ test chạy server trên cổng ngẫu nhiên với thư mục dữ liệu tạm, kiểm tra đăng nhập và token hết hạn, quyền theo vai trò, giờ chốt, hạn mức, hết suất, chống đặt trùng, nhận suất bằng QR, thực đơn, ảnh, thông báo và thống kê. Thêm hoặc đổi endpoint thì thêm test vào `test/`.
