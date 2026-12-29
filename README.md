# Mock Project React Native — API giả lập

Mock Project là giai đoạn thực hành tổng hợp của chương trình tech stack React Native. Mỗi học viên làm **một trong bốn đề**, tức là một ứng dụng di động React Native (TypeScript, Expo) hoàn chỉnh. Đề bài, chức năng và tiêu chí nghiệm thu nằm trong file *Danh sách đề tài Mock Project* và *Manual Mock Project* do Trainer cấp.

Repo này chứa **server API giả lập** cho bốn đề. Server chạy ngay trên máy học viên, không cần Internet, nên mạng chặn API bên ngoài cũng không ảnh hưởng. Đây là nguồn dữ liệu duy nhất của đề, không dùng API thật trên Internet.

| Đề | Server | Cổng | Khóa API gửi ở đâu |
|---|---|---|---|
| Movie DB | [moviedb/moviedb-api](moviedb/moviedb-api/README.md) | 4201 | header `Authorization: Bearer <khóa>` |
| CryptoCurrency | [crypto/crypto-api](crypto/crypto-api/README.md) | 4202 | header `x-access-token: <khóa>` |
| Book Library | [booklibrary/booklibrary-api](booklibrary/booklibrary-api/README.md) | 4203 | không cần khóa |
| Weather | [weather/weather-api](weather/weather-api/README.md) | 4204 | tham số `appid=<khóa>` |

Đường dẫn và tham số đặt theo kiểu một API công khai quen thuộc, nhưng **cấu trúc JSON là của riêng từng server**: nhiều trường đã đổi tên hoặc bỏ bớt. Vì vậy đừng dựa vào tài liệu API trên Internet. Danh sách trường của từng endpoint nằm trong `docs/response-fields.md` của mỗi server. Dữ liệu là hư cấu, tối đa 40 bản ghi mỗi loại; ảnh, icon do server tự vẽ.

## Chạy server

Cần Node.js 22 trở lên (chương trình dùng Node.js 24 LTS). Server chỉ dùng module có sẵn của Node.js, không cần `npm install`.

```bash
cd weather/weather-api   # thư mục server của đề mình
npm start
npm test
```

Kiểm tra nhanh: mở `http://localhost:<cổng>/health` trên trình duyệt.

## App gọi tới server bằng địa chỉ nào

| App chạy trên | Base URL |
|---|---|
| Máy ảo Android | `http://10.0.2.2:<cổng>` |
| Máy ảo iOS, Expo web | `http://localhost:<cổng>` |
| Điện thoại thật (Expo Go) cùng Wi-Fi với máy tính | `http://<IP LAN của máy tính>:<cổng>`; mở cổng trong tường lửa nếu gọi không tới |

Đặt base URL và khóa API trong file `.env` (ví dụ `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_API_KEY`), không viết cứng trong code và không commit `.env`. Server nhận **khóa là chuỗi bất kỳ khác rỗng**, nhưng thiếu khóa vẫn trả 401 để app xử lý nhánh lỗi.

Ảnh và icon cũng do server trả, cùng cổng. URL ảnh trong response lấy theo địa chỉ app đã gọi, nên máy ảo Android gọi `10.0.2.2` thì URL ảnh cũng là `10.0.2.2`.

Server dùng HTTP thường. Expo Go cho phép gọi HTTP; nếu build bản cài riêng cho Android (release build) thì phải bật `usesCleartextTraffic` qua gói `expo-build-properties` mới gọi được.

## Biến môi trường và ép lỗi

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | theo bảng trên | cổng server |
| `API_DELAY_MS` | `300` | độ trễ mỗi request, để thấy trạng thái đang tải |
| `API_FAIL_RATE` | `0` | tỉ lệ request ngẫu nhiên trả 503 (ví dụ `0.2`) |
| `API_PUBLIC_URL` | lấy theo `Host` của request | địa chỉ gốc ghi vào URL ảnh, chỉ cần khi đi qua proxy hoặc tunnel |

Gửi header `X-Mock-Fail: <mã lỗi>` (ví dụ `401`, `429`, `500`, `503`) để server trả đúng lỗi đó. Ảnh và icon không có độ trễ, không cần khóa, không bị ép lỗi.

Thấy server trả sai hoặc thiếu dữ liệu cho chức năng của đề thì báo Trainer, không tự sửa server.

## Dành cho người bảo trì

- `contracts/*.shape.json`: cấu trúc response (chỉ tên trường và kiểu) mà `npm test` dùng để kiểm mọi endpoint.
- `src/*-response-key-renames.mjs`: bảng đổi tên trường của từng server, dùng chung cho server và contract.
- `data/` sinh lại bằng `npm run generate-data` (Movie DB, CryptoCurrency, Book Library); kết quả luôn giống nhau.
- Đổi dữ liệu hoặc tên trường thì chạy lại `node _shared/mock-api-kit/write-response-field-docs.mjs` từ thư mục gốc repo để cập nhật `docs/response-fields.md`.
