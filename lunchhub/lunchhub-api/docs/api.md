# Tài liệu LunchHub API v1

Base URL: `http://<máy chạy API>:4000/api/v1`. Mọi body gửi lên và trả về là JSON (UTF-8), trừ `POST /uploads`.

Học viên được sửa hoặc mở rộng API khi thiết kế cần. Mọi thay đổi phải ghi vào file này (thêm mục "Thay đổi so với bản gốc" ở cuối), làm trong pull request riêng và có test trong `test/`.

## Quy ước chung

- **Xác thực:** gửi header `Authorization: Bearer <accessToken>` cho mọi endpoint trừ `/health`, `/auth/login`, `/auth/refresh`, `/auth/logout` và đường dẫn ảnh `/uploads/<tên file>`.
- **Lỗi:** luôn có dạng

  ```json
  { "error": { "code": "VALIDATION", "message": "Dữ liệu không hợp lệ", "fields": { "dishId": "Chọn một món" } } }
  ```

  `fields` chỉ có khi lỗi gắn với trường của form.

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `VALIDATION`, `BAD_JSON`, `BAD_UPLOAD` | Dữ liệu sai; xem `fields` |
| 401 | `UNAUTHORIZED`, `TOKEN_EXPIRED`, `INVALID_CREDENTIALS`, `INVALID_REFRESH_TOKEN` | Chưa đăng nhập, token hết hạn, sai mật khẩu |
| 403 | `FORBIDDEN` | Đúng người đăng nhập nhưng vai trò không được làm thao tác này |
| 404 | `NOT_FOUND` | Không tồn tại, hoặc bạn không được xem (suất của người khác, thực đơn nháp) |
| 409 | `MENU_NOT_PUBLISHED` | Thực đơn ngày đó chưa công bố |
| 409 | `ORDER_CLOSED` | Đã quá giờ chốt của ngày đó: không đặt, sửa, hủy được nữa |
| 409 | `ALREADY_ORDERED` | Đã có một suất (chưa hủy) cho ngày đó |
| 409 | `SOLD_OUT` | Món đã hết suất |
| 409 | `QUOTA_EXCEEDED` | Đã dùng hết số suất công ty trả trong tháng |
| 409 | `WRONG_DAY` | Bếp thao tác trên suất không phải của hôm nay |
| 409 | `ALREADY_PICKED_UP`, `ALREADY_RATED` | Suất đã nhận rồi / đã đánh giá rồi |
| 409 | `INVALID_TRANSITION`, `MENU_LOCKED` | Thao tác không hợp với trạng thái hiện tại / sửa thực đơn của ngày đã qua |
| 413 / 415 | `PAYLOAD_TOO_LARGE` / `UNSUPPORTED_MEDIA_TYPE` | Ảnh quá 5 MB / không phải ảnh |
| 503 | `SERVICE_UNAVAILABLE` | Chỉ xuất hiện khi server bật `API_FAIL_RATE` để thử xử lý lỗi |

- **Phân trang:** `?page=1&pageSize=10` (tối đa 50). Kết quả: `{ "items": [...], "page", "pageSize", "total", "totalPages" }`.
- **Thời gian:** mốc thời gian là chuỗi ISO 8601 theo UTC, ví dụ `2026-12-22T03:00:00.000Z`. **Ngày ăn** (`date`) là chuỗi `YYYY-MM-DD` theo giờ văn phòng (`API_UTC_OFFSET`, mặc định `+07:00`). Tháng là `YYYY-MM`.
- **Ảnh:** mọi URL ảnh trả về là URL đầy đủ, hiển thị thẳng bằng `<Image source={{ uri }} />`.

## Vai trò

| Vai trò | Xem được | Làm được |
|---|---|---|
| `employee` (nhân viên) | Thực đơn đã công bố, món ăn, suất của mình, hạn mức của mình | Đặt, đổi món, hủy suất trước giờ chốt; đánh giá món sau khi nhận |
| `kitchen` (bếp, nhà cung cấp) | Thực đơn đã công bố, món ăn, mọi suất (không thấy `pickupCode`), tổng hợp theo món | Báo suất sẵn sàng, quét mã QR để giao suất |
| `admin` (Hành chính) | Mọi thứ, kể cả thực đơn nháp; mọi suất (không thấy `pickupCode`) | Quản lý món, soạn và công bố thực đơn, xem thống kê và danh sách người dùng |

## Quy tắc nghiệp vụ

- **Thực đơn theo ngày:** mỗi ngày một thực đơn gồm 1–10 món, mỗi món có `stock` (số suất tối đa). Thực đơn mới tạo ở trạng thái `draft`, admin công bố thì thành `published`; nhân viên và bếp chỉ thấy thực đơn `published`.
- **Giờ chốt:** đặt, đổi món, hủy chỉ được trước `API_ORDER_CUTOFF` (mặc định `10:00`) **của chính ngày ăn**. `cutoffAt` trong thực đơn và suất đặt là mốc này theo UTC. `isOrderOpen` = thực đơn đã công bố và chưa tới giờ chốt.
- **Một suất mỗi ngày:** mỗi nhân viên có tối đa một suất chưa hủy cho mỗi ngày. Muốn đổi món thì sửa suất đã đặt.
- **Hết suất:** món hết khi số suất chưa hủy của món đó trong ngày bằng `stock`.
- **Hạn mức tháng:** mỗi nhân viên có số suất công ty trả mỗi tháng (`API_MONTHLY_QUOTA`, mặc định 22; tài khoản `dung` chỉ có 1 để thử). Suất chưa hủy tính vào tháng của ngày ăn. Hủy suất thì được trả lại hạn mức. Không có thanh toán: hết hạn mức thì không đặt được.
- **Nhận suất:** mỗi suất có `pickupCode` (chỉ người đặt thấy). App nhân viên hiển thị mã này dưới dạng QR; bếp quét và gửi lên `POST /pickups`. Chỉ nhận được suất của hôm nay.
- **Bỏ lỡ:** suất của ngày đã qua mà vẫn `placed` hoặc `ready` có `isMissed: true`.
- **Đánh giá:** sau khi nhận suất, người đặt chấm 1–5 sao kèm nhận xét, mỗi suất một lần. Điểm trung bình hiện ở món (`avgRating`, `ratingCount`).

### Trạng thái suất đặt

```
placed ──bếp báo sẵn sàng──► ready ──bếp quét QR──► picked_up ──người đặt đánh giá (tùy chọn)
  │  └───────────────bếp quét QR (chưa báo sẵn sàng)────────────►┘
  └──người đặt hủy (trước giờ chốt)──► cancelled
```

## Xác thực và tài khoản

| Method | Đường dẫn | Body | Kết quả |
|---|---|---|---|
| POST | `/auth/login` | `{ email, password }` | `{ accessToken, expiresAt, refreshToken, user }` |
| POST | `/auth/refresh` | `{ refreshToken }` | `{ accessToken, expiresAt, user }` |
| POST | `/auth/logout` | `{ refreshToken }` | 204; refresh token hết hiệu lực |
| GET | `/me` | — | `User` |
| PATCH | `/me` | `{ name?, phone?, avatarUrl? }` | `User`; `name` 2–60 ký tự, `phone` 10–11 số bắt đầu bằng 0, `avatarUrl` lấy từ `POST /uploads` |
| GET | `/me/quota?month=YYYY-MM` | — | `{ month, limit, used, remaining }` (employee; mặc định tháng hiện tại) |
| GET | `/users?role=employee` | — | `{ items: User[] }` (admin); nhân viên có thêm `quota` của tháng hiện tại |

Access token sống 1 giờ, refresh token 7 ngày. Khi gọi API nhận `401 TOKEN_EXPIRED`, gọi `/auth/refresh` rồi gửi lại request; nếu refresh cũng 401 thì đưa người dùng về màn đăng nhập.

`User`: `{ id, name, email, role, department, phone, avatarUrl }`.

```http
POST /auth/login
{ "email": "an@lunchhub.dev", "password": "<mật khẩu demo>" }

200
{ "accessToken": "eyJ...", "expiresAt": "2026-12-22T02:00:00.000Z", "refreshToken": "q3J...",
  "user": { "id": 1, "name": "Nguyễn Văn An", "email": "an@lunchhub.dev", "role": "employee", "department": "Phòng Kinh doanh", "phone": "0901234561", "avatarUrl": null } }
```

## Cấu hình chung

`GET /settings` → cấu hình app cần biết:

```json
{ "today": "2026-12-22", "orderCutoff": "10:00", "utcOffset": "+07:00", "reminderMinutesBefore": 60, "defaultMonthlyQuota": 22,
  "tags": [{ "id": "chay", "label": "Món chay" }, { "id": "cay", "label": "Cay" }, { "id": "mon-nuoc", "label": "Món nước" }, { "id": "it-dau-mo", "label": "Ít dầu mỡ" }],
  "allergens": [{ "id": "dau-phong", "label": "Đậu phộng" }, { "id": "hai-san", "label": "Hải sản" }, { "id": "sua", "label": "Sữa" }, { "id": "gluten", "label": "Gluten" }, { "id": "trung", "label": "Trứng" }, { "id": "dau-nanh", "label": "Đậu nành" }],
  "orderStatuses": ["placed", "ready", "picked_up", "cancelled"] }
```

`today` là ngày hiện tại theo giờ văn phòng của server; app nên dùng nó thay cho đồng hồ điện thoại khi chọn ngày đặt.

## Món ăn

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/dishes` | Phân trang. Lọc: `q` (tên, mô tả, không phân biệt dấu), `tag`, `excludeAllergens=hai-san,dau-nanh` (bỏ món có chất gây dị ứng này) |
| GET | `/dishes/:id` | `Dish` kèm `reviews`: 10 đánh giá mới nhất `{ orderId, stars, comment, userName, ratedAt }` |
| POST | `/dishes` | admin. Body `DishInput`; 201 |
| PATCH | `/dishes/:id` | admin. Một phần `DishInput` |

`DishInput`:

| Trường | Kiểu | Ràng buộc |
|---|---|---|
| `name` | string | 3–80 ký tự, bắt buộc khi tạo |
| `description` | string | Tối đa 500 ký tự |
| `tags` | string[] | Giá trị trong `tags` của `/settings` |
| `allergens` | string[] | Giá trị trong `allergens` của `/settings` |
| `calories` | number \| null | Số nguyên 0–2000 |
| `photoUrl` | string \| null | `path` hoặc `url` nhận từ `POST /uploads` |

`Dish`: `{ id, name, description, tags, allergens, calories, photoUrl, avgRating, ratingCount }`.

## Thực đơn

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/menus?from=&to=` | `{ from, to, items: Menu[] }` sắp theo ngày. Mặc định `from` = hôm nay, `to` = `from` + 6 ngày; tối đa 31 ngày. Không phân trang |
| GET | `/menus/:date` | `Menu`; 404 nếu không có, hoặc là bản nháp mà bạn không phải admin |
| PUT | `/menus/:date` | admin. `{ items: [{ dishId, stock }] }`, 1–10 món, `stock` 1–500. Tạo mới (201, `draft`) hoặc thay danh sách món (200). Không bỏ được món đã có người đặt, không đặt `stock` nhỏ hơn số đã đặt (400, `fields.items`). Ngày đã qua: 409 `MENU_LOCKED` |
| POST | `/menus/:date/publish` | admin. `draft` → `published`, gửi thông báo `menu_published` cho mọi nhân viên. Đã công bố rồi: 409 `INVALID_TRANSITION` |

`Menu`:

```json
{ "id": 5, "date": "2026-12-23", "status": "published", "publishedAt": "2026-12-20T03:00:00.000Z",
  "cutoffAt": "2026-12-23T03:00:00.000Z", "isOrderOpen": true,
  "items": [{ "dishId": 13, "stock": 1, "ordered": 1, "remaining": 0, "soldOut": true, "dish": { "id": 13, "name": "Cơm gà xào sả ớt", "...": "Dish" } }],
  "myOrder": { "id": 12, "code": "LH-0012", "dishId": 2, "status": "placed" } }
```

`myOrder` chỉ có khi người gọi là nhân viên (`null` nếu chưa đặt ngày đó).

## Suất đặt

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/orders` | Nhân viên: suất của mình; bếp và admin: mọi suất. Phân trang. Lọc: `date`, `from`, `to`, `status` (nhiều giá trị cách nhau dấu phẩy), `dishId`, `userId`, `missed=true`, `q` (mã suất, tên người đặt, tên món; không phân biệt dấu). Sắp xếp: `sort=newest` (mặc định, ngày ăn mới trước) hoặc `oldest` |
| POST | `/orders` | employee. Body `{ date, dishId, note? }`; 201. Header tùy chọn `Idempotency-Key`: gửi lại cùng key thì nhận 200 và suất đã tạo, không tạo trùng |
| GET | `/orders/:id` | `Order` |
| PATCH | `/orders/:id` | Người đặt. `{ dishId?, note? }`; chỉ khi `placed` và trước giờ chốt |
| POST | `/orders/:id/cancel` | Người đặt; chỉ khi `placed` và trước giờ chốt |
| POST | `/orders/:id/rating` | Người đặt. `{ stars, comment? }`, `stars` 1–5, `comment` tối đa 300 ký tự; chỉ khi `picked_up`, mỗi suất một lần |

`POST /orders` kiểm tra theo thứ tự: dữ liệu (400) → `Idempotency-Key` → `MENU_NOT_PUBLISHED` → `ORDER_CLOSED` → `ALREADY_ORDERED` → món có trong thực đơn (400 `fields.dishId`) → `SOLD_OUT` → `QUOTA_EXCEEDED`. `note` tối đa 200 ký tự, ví dụ "Ít cơm".

```http
POST /orders
Idempotency-Key: 6f1c2a9e-0d1b-4a52-9d7e-2b0c1f3a4e55
{ "date": "2026-12-23", "dishId": 4, "note": "Ít bánh phở" }

201
{ "id": 13, "code": "LH-0013", "userId": 3, "date": "2026-12-23", "dishId": 4, "note": "Ít bánh phở", "status": "placed",
  "pickupCode": "LHP-9F2A61C04B7E", "createdAt": "2026-12-22T01:12:00.000Z", "updatedAt": "2026-12-22T01:12:00.000Z",
  "readyAt": null, "pickedUpAt": null, "cancelledAt": null, "rating": null, "ratingComment": null, "ratedAt": null,
  "user": { "id": 3, "name": "Lê Minh Chi", "...": "User" },
  "dish": { "id": 4, "name": "Phở bò tái", "photoUrl": "http://.../uploads/dish-4.png", "tags": ["mon-nuoc"], "allergens": [] },
  "cutoffAt": "2026-12-23T03:00:00.000Z", "canModify": true, "isMissed": false }
```

```json
{ "error": { "code": "ORDER_CLOSED", "message": "Đã quá giờ chốt đặt món (10:00 ngày 2026-12-22)" } }
```

`Order`: như ví dụ trên. `pickupCode` chỉ có khi người gọi là người đặt. `canModify` = `placed` và chưa tới giờ chốt.

## Bếp

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/kitchen/summary?date=` | kitchen, admin. Mặc định hôm nay |
| POST | `/orders/:id/ready` | kitchen. Suất hôm nay đang `placed` → `ready`; gửi thông báo `order_ready` cho người đặt. Suất ngày khác: 409 `WRONG_DAY` |
| POST | `/kitchen/mark-ready` | kitchen. `{ dishId? }`: mọi suất `placed` của hôm nay (hoặc của một món) → `ready`. Kết quả `{ date, updated, orderIds }` |
| POST | `/pickups` | kitchen. `{ code }` là nội dung QR (`pickupCode`). Suất `placed` hoặc `ready` của hôm nay → `picked_up`, trả `Order`. Mã không có: 404; suất ngày khác: 409 `WRONG_DAY`; đã nhận: 409 `ALREADY_PICKED_UP`; đã hủy: 409 `INVALID_TRANSITION` |

```json
GET /kitchen/summary
{ "date": "2026-12-22", "menuStatus": "published", "cutoffAt": "2026-12-22T03:00:00.000Z", "isOrderOpen": false,
  "totals": { "orders": 3, "placed": 1, "ready": 1, "pickedUp": 1 },
  "dishes": [{ "dishId": 3, "name": "Bún bò Huế", "stock": 25, "ordered": 1, "remaining": 24, "placed": 0, "ready": 1, "pickedUp": 0,
               "notes": [{ "orderId": 4, "code": "LH-0004", "note": "Ít hành" }] }] }
```

`totals` và các số đếm không tính suất đã hủy.

## Ảnh

`POST /uploads` nhận một trong hai dạng, tối đa 5 MB, ảnh JPEG, PNG, WebP hoặc HEIC:

- `multipart/form-data` với field `file` (cách thường dùng với `FormData` trong React Native):

  ```ts
  const form = new FormData();
  form.append('file', { uri: asset.uri, name: 'photo.jpg', type: 'image/jpeg' } as any);
  await fetch(`${API_URL}/uploads`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
  ```

- Body nhị phân với header `Content-Type: image/jpeg` (hoặc `image/png`…).

Kết quả 201: `{ path, url, size, contentType }`. Gửi `path` (hoặc `url`) vào `photoUrl` của món hay `avatarUrl` của `/me`. Ảnh món trong dữ liệu mẫu là ảnh minh họa server tự sinh (`/uploads/dish-<id>.png`).

## Thông báo

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/notifications` | `?unread=true`, `?since=<ISO>` để chỉ lấy thông báo mới hơn mốc; kết quả phân trang kèm `unreadCount` |
| POST | `/notifications/:id/read` | Đánh dấu đã đọc |
| POST | `/notifications/read-all` | 204 |

`Notification`: `{ id, userId, type, message, orderId, date, read, createdAt }`.

| `type` | Gửi cho | Khi nào | Mở gì |
|---|---|---|---|
| `menu_published` | Mọi nhân viên | Admin công bố thực đơn | Thực đơn ngày `date` |
| `order_ready` | Người đặt | Bếp báo suất sẵn sàng | Suất `orderId` |
| `cutoff_reminder` | Nhân viên chưa đặt suất hôm nay | Lần đầu gọi `GET /notifications` trong khoảng `API_REMINDER_MINUTES` (mặc định 60) phút trước giờ chốt, khi thực đơn hôm nay đã công bố; mỗi ngày một lần | Thực đơn hôm nay |

Server không gửi push; app tự hỏi `GET /notifications?since=...` theo chu kỳ và hiện thông báo cục bộ.

## Thống kê (admin)

`GET /stats/summary?month=YYYY-MM` (mặc định tháng hiện tại):

```json
{ "month": "2026-12", "totalOrders": 11, "byStatus": { "placed": 4, "ready": 1, "picked_up": 6, "cancelled": 1 }, "missed": 1,
  "byDish": [{ "dishId": 1, "name": "Cơm gà xối mỡ", "count": 2, "avgRating": 5, "ratingCount": 1 }],
  "byDate": [{ "date": "2026-12-19", "count": 1 }],
  "avgRating": 4, "ratingCount": 4,
  "quota": { "employees": 4, "totalLimit": 67, "used": 11, "avgUsedPerEmployee": 2.8 } }
```

`totalOrders`, `byDish`, `byDate`, `quota.used` không tính suất đã hủy.

## Khác

- `GET /health` → `{ ok: true, time }`, không cần token, không có độ trễ.
- `POST /__reset` → 204, đưa dữ liệu về ban đầu (ngày tính lại theo hôm nay); chỉ có khi server chạy với `API_ALLOW_RESET=1` (`npm run start:test`).

## Thay đổi so với bản gốc

Chưa có. Khi sửa hoặc mở rộng API, ghi ở đây: ngày, pull request, endpoint hoặc quy tắc đã đổi, lý do.
