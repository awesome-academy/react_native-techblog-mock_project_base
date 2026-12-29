# Weather API giả lập

Server chạy trên máy học viên, là nguồn dữ liệu của đề Weather: thời tiết hiện tại, dự báo 5 ngày theo mốc 3 giờ và tìm địa điểm. Đường dẫn và tham số theo kiểu OpenWeather (Current Weather, 5 Day / 3 Hour Forecast, Geocoding), nhưng **cấu trúc JSON là của riêng server này**: nhiều trường đã đổi tên hoặc bỏ bớt, nên đọc tài liệu của OpenWeather sẽ không khớp. Danh sách trường của từng endpoint nằm ở [docs/response-fields.md](docs/response-fields.md).

Danh sách 40 thành phố (tên, tọa độ, múi giờ, dân số) là thông tin công khai. **Thời tiết là mô phỏng**, không phải số đo thật: tính từ vĩ độ, mùa, giờ địa phương và một số ngẫu nhiên cố định cho mỗi khung 3 giờ. Cùng nơi, cùng khung giờ thì luôn ra cùng kết quả. Icon thời tiết là PNG do server tự vẽ.

## Chạy

```bash
cd weather/weather-api
npm start        # http://localhost:4204
npm test
```

Cách app gọi tới server và các biến môi trường: xem [README chung](../../README.md#app-gọi-tới-server-bằng-địa-chỉ-nào).

## Khóa API

Gửi `?appid=<chuỗi bất kỳ>`. Thiếu thì trả 401.

## Endpoint hỗ trợ

| Đường dẫn | Tham số |
|---|---|
| `GET /data/2.5/weather` | `lat` + `lon`, hoặc `q` (`City`, `City,CC`, `City,State,CC`), hoặc `id`; `units`, `lang` |
| `GET /data/2.5/forecast` | như trên, thêm `cnt` (tối đa 40) |
| `GET /geo/1.0/direct` | `q` (khớp phần đầu tên, không phân biệt dấu: gõ `han` ra Hanoi), `limit` (tối đa 5) |
| `GET /geo/1.0/reverse` | `lat`, `lon`, `limit` |
| `GET /img/wn/{icon}@2x.png` | icon 100 px (`@4x` 200 px, không hậu tố 50 px), không cần khóa |

`units`: `standard` (Kelvin, mặc định), `metric` (°C, m/s), `imperial` (°F, mph). `lang=vi` trả mô tả tiếng Việt, còn lại tiếng Anh. Kết quả tìm địa điểm luôn có `names.vi` và `names.en`.

## Dữ liệu để thử giao diện

- Tên trùng ở nhiều nước: `San Jose` (Mỹ, Costa Rica), `Kingston` (Canada, Jamaica), để thử màn chọn kết quả.
- Thành phố trải đủ múi giờ, kể cả lệch nửa giờ (`New Delhi`, +5:30) và hai bán cầu, để thử hiển thị giờ địa phương theo `utc_offset` (giây).
- Đủ các kiểu thời tiết: nắng, mây, mưa, dông, tuyết (thành phố lạnh), sương mù; icon ngày `d` và đêm `n` theo giờ mặt trời mọc/lặn.
- Tọa độ ngoài biển xa trả `name: ""`.

## Lỗi

| Trường hợp | Mã | Thân lỗi |
|---|---|---|
| Thiếu `appid` | 401 | `{"code":401,"message":"Invalid API key. …"}` |
| Không có `q`, `id`, `lat/lon` | 400 | `{"code":"400","message":"Nothing to geocode"}` |
| Vĩ độ, kinh độ sai | 400 | `wrong latitude`, `wrong longitude` |
| Thành phố không có trong danh sách | 404 | `{"code":"404","message":"city not found"}` |
| Ép lỗi `X-Mock-Fail: 429` | 429 | thông báo vượt giới hạn gọi |

## Giới hạn

Chỉ có 40 thành phố cho tìm theo tên; theo tọa độ thì nơi nào cũng có thời tiết. Không có One Call, bản đồ, chất lượng không khí.
