# Tài liệu GearLend API v1

Base URL: `http://<máy chạy API>:4100/api/v1`. Mọi body gửi lên và trả về là JSON (UTF-8), trừ `POST /uploads`.

## Quy ước chung

- **Xác thực:** gửi header `Authorization: Bearer <accessToken>` cho mọi endpoint trừ `/health`, `/auth/login`, `/auth/refresh`, `/auth/logout` và đường dẫn ảnh `/uploads/<tên file>`.
- **Lỗi:** luôn có dạng

  ```json
  { "error": { "code": "VALIDATION", "message": "Dữ liệu không hợp lệ", "fields": { "endDate": "Máy chiếu mượn tối đa 3 ngày" } } }
  ```

  `fields` chỉ có khi lỗi gắn với trường của form; hiện từng thông báo dưới đúng ô nhập.

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `VALIDATION`, `BAD_JSON`, `BAD_UPLOAD` | Dữ liệu sai; xem `fields` |
| 401 | `UNAUTHORIZED`, `TOKEN_EXPIRED`, `INVALID_CREDENTIALS`, `INVALID_REFRESH_TOKEN` | Chưa đăng nhập, token hết hạn, sai mật khẩu |
| 403 | `FORBIDDEN` | Đúng người đăng nhập nhưng vai trò không được làm thao tác này |
| 404 | `NOT_FOUND` | Không tồn tại, hoặc bạn không được xem phiếu đó |
| 405 | `METHOD_NOT_ALLOWED` | Đường dẫn đúng nhưng sai method |
| 409 | `INVALID_TRANSITION`, `DATE_CONFLICT`, `DEVICE_UNAVAILABLE`, `DEVICE_ON_LOAN`, `LOAN_LIMIT`, `TOO_EARLY`, `EXTENSION_USED`, `LOAN_OVERDUE`, `NOT_OVERDUE` | Thao tác không hợp với trạng thái hiện tại; xem bảng quy tắc bên dưới |
| 413 / 415 | `PAYLOAD_TOO_LARGE` / `UNSUPPORTED_MEDIA_TYPE` | Ảnh quá 5 MB / không phải ảnh |
| 503 | `SERVICE_UNAVAILABLE` | Chỉ xuất hiện khi server bật `API_FAIL_RATE` để thử xử lý lỗi |

- **Phân trang:** `?page=1&pageSize=10` (tối đa 50). Kết quả: `{ "items": [...], "page", "pageSize", "total", "totalPages" }`.
- **Ngày và giờ:** ngày mượn (`startDate`, `endDate`…) là chuỗi `YYYY-MM-DD` theo giờ văn phòng (mặc định UTC+7, đổi bằng `API_TZ_OFFSET_MIN`). Thời điểm (`createdAt`, `handedOverAt`…) là ISO 8601 theo UTC, ví dụ `2026-12-22T01:30:00.000Z`. `GET /health` trả `today` là "hôm nay" theo server; app nên dùng giá trị này khi so ngày.
- **Ảnh:** mọi URL ảnh trả về là URL đầy đủ, hiển thị thẳng bằng `<Image source={{ uri }} />`.
- **Dữ liệu mẫu tính theo ngày chạy:** lần chạy đầu (hoặc sau `POST /__reset`) mọi ngày trong dữ liệu mẫu được tính lệch so với hôm nay, nên luôn có sẵn phiếu chờ duyệt, phiếu nhận máy hôm nay và một phiếu quá hạn.

## Vai trò

| Vai trò | Xem được phiếu | Làm được |
|---|---|---|
| `employee` | Phiếu của mình | Xin mượn, hủy phiếu của mình khi `pending` hoặc `approved`, gia hạn một lần khi đang mượn |
| `manager` (trưởng nhóm) | Phiếu của mình và của thành viên cùng nhóm (`team`) | Như `employee`; duyệt hoặc từ chối phiếu của thành viên nhóm; phiếu tự xin mượn được duyệt luôn; xem người dùng trong nhóm |
| `it_staff` (bộ phận IT) | Mọi phiếu | Bàn giao, nhận trả, hủy phiếu `approved` (ghi lý do), nhắc trả phiếu quá hạn, sửa tình trạng thiết bị, xem thống kê và mọi người dùng. Không tự xin mượn |

Mọi vai trò đều xem được danh mục và thiết bị. Thiết bị `retired` (đã thanh lý) chỉ IT thấy trong danh sách; quét mã vẫn ra.

## Luồng trạng thái phiếu mượn

```
                 ┌──từ chối (trưởng nhóm, ghi lý do)──► rejected
                 │
pending ──duyệt (trưởng nhóm)──► approved ──bàn giao (IT, quét mã + ảnh)──► borrowed ──nhận trả (IT, quét mã + ảnh + tình trạng)──► returned
   │                               │                                         │
   │                               │                                         └── gia hạn 1 lần (người mượn), không đổi trạng thái
   └──hủy (người mượn)──► cancelled ◄──hủy (người mượn, hoặc IT ghi lý do)──┘
```

`isOverdue` là `true` khi phiếu `borrowed` mà `endDate` đã qua (`endDate < today`); `overdueDays` là số ngày trễ.

### Quy tắc nghiệp vụ

| Quy tắc | Lỗi khi vi phạm |
|---|---|
| `startDate` từ hôm nay đến tối đa 60 ngày tới; `endDate` ≥ `startDate` | 400 `fields.startDate` / `fields.endDate` |
| Số ngày mượn (tính cả hai đầu) ≤ `maxLoanDays` của danh mục: Laptop 14, Màn hình 30, Máy chiếu 3, Điện thoại test 7 | 400 `fields.endDate` |
| Thiết bị phải `active` (không bảo trì, không thanh lý) | 409 `DEVICE_UNAVAILABLE` |
| Mỗi người tối đa 3 phiếu đang mở (`pending`, `approved`, `borrowed`) | 409 `LOAN_LIMIT` |
| Khoảng ngày không được chồng lên phiếu `pending`, `approved`, `borrowed` khác của cùng thiết bị | 409 `DATE_CONFLICT` |
| Chỉ duyệt hoặc từ chối phiếu `pending`; không duyệt phiếu đã qua `endDate` | 409 `INVALID_TRANSITION` |
| Bàn giao chỉ từ ngày `startDate`; mã quét phải đúng `assetCode` của thiết bị; 1–3 ảnh tình trạng | 409 `TOO_EARLY`; 400 `fields.assetCode`, `fields.photos` |
| Không bàn giao khi người mượn trước chưa trả thiết bị (phiếu `borrowed` khác của cùng thiết bị) | 409 `DEVICE_UNAVAILABLE` |
| Nhận trả: mã quét đúng, `condition` là `good`, `fair` hoặc `damaged`, 1–3 ảnh; `damaged` bắt buộc `damageNote` | 400 theo trường |
| Trả về `damaged` thì thiết bị tự chuyển `maintenance` | — |
| Gia hạn: chỉ người mượn, phiếu `borrowed`, chưa quá hạn, mỗi phiếu một lần, ngày trả mới sau `endDate` tối đa 7 ngày, không chồng lịch người sau | 403; 409 `INVALID_TRANSITION`, `LOAN_OVERDUE`, `EXTENSION_USED`, `DATE_CONFLICT`; 400 `fields.newEndDate`, `fields.reason` |
| Nhắc trả chỉ cho phiếu đang quá hạn | 409 `NOT_OVERDUE` |
| Không chuyển thiết bị đang được mượn sang `maintenance` hoặc `retired` | 409 `DEVICE_ON_LOAN` |

Thứ tự kiểm tra thường là: quyền (403/404) → trạng thái phiếu (409) → dữ liệu form (400) → điều kiện về ngày, thiết bị và xung đột lịch (409). Riêng `POST /loans` kiểm tra form trước rồi mới tới các lỗi 409.

## Xác thực và tài khoản

| Method | Đường dẫn | Body | Kết quả |
|---|---|---|---|
| POST | `/auth/login` | `{ email, password }` | `{ accessToken, expiresAt, refreshToken, user }` |
| POST | `/auth/refresh` | `{ refreshToken }` | `{ accessToken, expiresAt, user }` |
| POST | `/auth/logout` | `{ refreshToken }` | 204; refresh token hết hiệu lực |
| GET | `/me` | — | `User` |
| PATCH | `/me` | `{ name?, phone?, avatarUrl? }` | `User`; `avatarUrl` lấy từ `POST /uploads` |
| GET | `/users?role=employee` | — | `{ items: User[] }` (manager: chỉ nhóm mình; it_staff: tất cả), mỗi người có thêm `openLoans`, `overdueLoans` |

Access token sống 1 giờ, refresh token 7 ngày. Khi gọi API nhận `401 TOKEN_EXPIRED`, gọi `/auth/refresh` rồi gửi lại request; nếu refresh cũng 401 thì đưa người dùng về màn đăng nhập.

`User`: `{ id, name, email, role, team, phone, avatarUrl }`.

```http
POST /api/v1/auth/login
{ "email": "an@gearlend.dev", "password": "<mật khẩu demo>" }
```

```json
{
  "accessToken": "eyJhbGciOi...",
  "expiresAt": "2026-12-22T03:00:00.000Z",
  "refreshToken": "q8Zx...",
  "user": { "id": 1, "name": "Nguyễn Văn An", "email": "an@gearlend.dev", "role": "employee", "team": "Mobile", "phone": "0901234561", "avatarUrl": null }
}
```

## Danh mục và thiết bị

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/categories` | `{ items: [{ id, name, maxLoanDays, deviceCount }] }` |
| GET | `/devices` | Phân trang, sắp theo `assetCode`. Lọc: `categoryId`, `q` (mã tài sản, tên, hãng, số serial; không phân biệt dấu), `availability` (nhiều giá trị cách nhau dấu phẩy: `available`, `on_loan`, `maintenance`, `retired`), `from` + `to` (chỉ thiết bị còn trống cả khoảng ngày đó) |
| GET | `/devices/:id` | `Device` kèm `bookings` và `loanCount` |
| GET | `/devices/by-code/:code` | Thiết bị ứng với nội dung mã QR dán trên máy, ví dụ `GL-LAP-001` (không phân biệt hoa thường); 404 nếu không có |
| PATCH | `/devices/:id` | (it_staff) `{ status?, condition?, note?, photoUrl? }`; `status`: `active`, `maintenance`, `retired` |

`Device`:

| Trường | Ý nghĩa |
|---|---|
| `id`, `assetCode`, `name`, `brand`, `serialNumber`, `purchasedAt` | Thông tin tài sản; `assetCode` là nội dung mã QR |
| `categoryId`, `category` | `{ id, name, maxLoanDays }` |
| `specs` | Object cấu hình, ví dụ `{ "CPU": "Apple M3 Pro", "RAM": "18 GB" }`; khóa khác nhau theo loại thiết bị |
| `condition` | `good`, `fair`, `damaged` (tình trạng sau lần trả gần nhất) |
| `status` | Do IT đặt: `active`, `maintenance`, `retired` |
| `availability` | Tính sẵn: `available`, `on_loan`, `maintenance`, `retired` |
| `currentLoan` | `null` hoặc `{ id, code, startDate, endDate, isOverdue, borrower: { id, name, team } }` |
| `note`, `photoUrl` | Ghi chú của IT, ảnh thiết bị (có thể `null`) |
| `bookings` (chỉ ở chi tiết) | Lịch đang giữ chỗ: `[{ loanId, code, startDate, endDate, status, borrower }]`, dùng để vẽ lịch và gợi ý ngày trống |
| `loanCount` (chỉ ở chi tiết) | Số lần đã được mượn (đang mượn hoặc đã trả) |

```http
GET /api/v1/devices/by-code/GL-PHN-001
```

```json
{
  "id": 9, "assetCode": "GL-PHN-001", "name": "iPhone 15", "categoryId": 4, "brand": "Apple",
  "serialNumber": "SN009-PHN", "specs": { "Hệ điều hành": "iOS 18", "Màn hình": "6.1\"", "Bộ nhớ": "128 GB" },
  "condition": "good", "status": "active", "note": null, "purchasedAt": "2024-03-15", "photoUrl": null,
  "category": { "id": 4, "name": "Điện thoại test", "maxLoanDays": 7 },
  "availability": "on_loan",
  "currentLoan": { "id": 2, "code": "LN-0002", "startDate": "2026-12-20", "endDate": "2026-12-25", "isOverdue": false, "borrower": { "id": 2, "name": "Trần Thị Bình", "team": "Mobile" } },
  "bookings": [
    { "loanId": 2, "code": "LN-0002", "startDate": "2026-12-20", "endDate": "2026-12-25", "status": "borrowed", "borrower": { "id": 2, "name": "Trần Thị Bình", "team": "Mobile" } },
    { "loanId": 10, "code": "LN-0010", "startDate": "2026-12-30", "endDate": "2027-01-01", "status": "approved", "borrower": { "id": 4, "name": "Phạm Văn Đức", "team": "Mobile" } }
  ],
  "loanCount": 2
}
```

## Phiếu mượn

| Method | Đường dẫn | Ai gọi | Body | Ghi chú |
|---|---|---|---|---|
| GET | `/loans` | Tất cả | — | Phiếu mình được xem. Lọc: `status` (nhiều giá trị cách nhau dấu phẩy), `deviceId`, `borrowerId`, `mine=true` (chỉ phiếu của mình), `overdue=true`, `from` + `to` (phiếu có ngày mượn chạm khoảng đó), `q` (mã phiếu, mục đích, tên hoặc mã thiết bị, tên người mượn; không phân biệt dấu). Sắp xếp `sort=newest` (mặc định), `oldest`, `start`, `end` |
| POST | `/loans` | employee, manager | `LoanInput` | 201 khi tạo mới. Header tùy chọn `Idempotency-Key`: gửi lại cùng key thì nhận 200 và phiếu đã tạo, không tạo trùng |
| GET | `/loans/:id` | Người xem được | — | `Loan` kèm `history` |
| POST | `/loans/:id/approve` | manager cùng nhóm | `{ note? }` | `pending` → `approved` |
| POST | `/loans/:id/reject` | manager cùng nhóm | `{ reason }` 5–500 ký tự | `pending` → `rejected` |
| POST | `/loans/:id/cancel` | người mượn; it_staff | `{ reason? }` (IT bắt buộc, 5–500 ký tự) | Người mượn: `pending`/`approved` → `cancelled`. IT: chỉ `approved` (ví dụ không đến nhận) |
| POST | `/loans/:id/handover` | it_staff | `{ assetCode, photos, note? }` | `approved` → `borrowed` |
| POST | `/loans/:id/return` | it_staff | `{ assetCode, condition, photos, damageNote? }` | `borrowed` → `returned` |
| POST | `/loans/:id/extend` | người mượn | `{ newEndDate, reason }` | Đổi `endDate`, giữ `borrowed` |
| POST | `/loans/:id/remind` | it_staff | — | Gửi thông báo nhắc trả cho người mượn phiếu quá hạn |

Mọi thao tác `POST /loans/:id/...` trả về `Loan` mới nhất kèm `history`. Vai trò sai trả 403; phiếu mình không được xem trả 404 (ví dụ trưởng nhóm Web duyệt phiếu của nhóm Mobile).

`LoanInput`:

| Trường | Kiểu | Ràng buộc |
|---|---|---|
| `deviceId` | number | id trong `/devices` |
| `startDate` | string | `YYYY-MM-DD`, từ hôm nay đến tối đa 60 ngày tới |
| `endDate` | string | `YYYY-MM-DD`, ≥ `startDate`, tổng số ngày ≤ `maxLoanDays` của danh mục |
| `purpose` | string | 5–300 ký tự |

`photos` ở bàn giao và nhận trả: mảng 1–3 phần tử, mỗi phần tử là `path` hoặc `url` nhận từ `POST /uploads`.

`Loan`: `{ id, code, deviceId, borrowerId, startDate, endDate, originalEndDate, purpose, status, approverId, decidedAt, rejectReason, cancelReason, handedOverAt, handedOverById, handoverPhotos, handoverNote, returnedAt, returnedById, returnCondition, returnPhotos, damageNote, extensionCount, lastRemindedAt, createdAt, updatedAt, device, borrower, approver, handedOverBy, returnedBy, durationDays, isOverdue, overdueDays, returnedLate, canExtend, history? }`.

- `device`: `{ id, assetCode, name, categoryId, category, condition, availability }`.
- `approver`, `handedOverBy`, `returnedBy`: `{ id, name, team }` hoặc `null`.
- `originalEndDate`: ngày trả ban đầu nếu đã gia hạn, ngược lại `null`.
- `canExtend`: `true` khi phiếu `borrowed`, chưa gia hạn và chưa quá hạn (vẫn có thể bị 409 `DATE_CONFLICT` nếu người sau đã đặt).
- Mỗi mục `history`: `{ at, actorId, actor, action, fromStatus, toStatus, note }` với `action` là `created`, `approved`, `rejected`, `cancelled`, `handed_over`, `returned`, `extended`, `reminded`.

Ví dụ tạo phiếu:

```http
POST /api/v1/loans
Idempotency-Key: 5f0c1d7e-2b8a-4c55-9d0e-1f2a3b4c5d6e
{ "deviceId": 4, "startDate": "2026-12-23", "endDate": "2027-01-05", "purpose": "Màn hình phụ khi làm việc ở nhà" }
```

```json
{
  "id": 12, "code": "LN-0012", "deviceId": 4, "borrowerId": 1, "startDate": "2026-12-23", "endDate": "2027-01-05",
  "purpose": "Màn hình phụ khi làm việc ở nhà", "status": "pending", "extensionCount": 0, "originalEndDate": null,
  "device": { "id": 4, "assetCode": "GL-MON-001", "name": "Dell UltraSharp U2723QE 27\"", "categoryId": 2, "category": "Màn hình", "condition": "good", "availability": "available" },
  "borrower": { "id": 1, "name": "Nguyễn Văn An", "email": "an@gearlend.dev", "role": "employee", "team": "Mobile", "phone": "0901234561", "avatarUrl": null },
  "approver": null, "durationDays": 14, "isOverdue": false, "overdueDays": 0, "returnedLate": false, "canExtend": false,
  "history": [{ "at": "2026-12-22T03:10:00.000Z", "actorId": 1, "actor": { "id": 1, "name": "Nguyễn Văn An", "team": "Mobile" }, "action": "created", "fromStatus": null, "toStatus": "pending", "note": null }]
}
```

(Ví dụ đã lược bớt các trường `null`.) Trùng lịch:

```json
{ "error": { "code": "DATE_CONFLICT", "message": "Thiết bị đã có lịch mượn từ 2026-12-20 đến 2026-12-25" } }
```

Bàn giao sai mã tài sản và thiếu ảnh:

```http
POST /api/v1/loans/5/handover
{ "assetCode": "GL-PHN-001", "photos": [] }
```

```json
{ "error": { "code": "VALIDATION", "message": "Dữ liệu không hợp lệ", "fields": {
  "assetCode": "Mã GL-PHN-001 không khớp thiết bị của phiếu LN-0005",
  "photos": "Cần 1–3 ảnh tình trạng thiết bị lấy từ POST /uploads" } } }
```

Nhận trả có hư hỏng:

```http
POST /api/v1/loans/1/return
{ "assetCode": "GL-LAP-001", "condition": "damaged", "damageNote": "Màn hình nứt góc trái", "photos": ["/uploads/3f2a....jpg"] }
```

Gia hạn:

```http
POST /api/v1/loans/2/extend
{ "newEndDate": "2026-12-29", "reason": "Khách đổi lịch nghiệm thu" }
```

## Ảnh

`POST /uploads` nhận một trong hai dạng, tối đa 5 MB, ảnh JPEG, PNG, WebP hoặc HEIC:

- `multipart/form-data` với field `file` (cách thường dùng với `FormData` trong React Native):

  ```ts
  const form = new FormData();
  form.append('file', { uri: asset.uri, name: 'photo.jpg', type: 'image/jpeg' } as any);
  await fetch(`${API_URL}/uploads`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
  ```

- Body nhị phân với header `Content-Type: image/jpeg` (hoặc `image/png`…).

Kết quả 201: `{ path, url, size, contentType }`. Gửi `path` (hoặc `url`) vào `photos` khi bàn giao, nhận trả, vào `avatarUrl` của `/me` hay `photoUrl` của thiết bị.

## Thông báo

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/notifications` | `?unread=true`, `?since=<ISO>` để chỉ lấy thông báo mới hơn mốc; kết quả phân trang kèm `unreadCount` |
| POST | `/notifications/:id/read` | Đánh dấu đã đọc |
| POST | `/notifications/read-all` | 204 |

`Notification`: `{ id, userId, loanId, loanCode, type, message, read, createdAt }`.

| `type` | Gửi cho | Khi nào |
|---|---|---|
| `loan_requested` | Trưởng nhóm của người mượn | Có phiếu mới chờ duyệt |
| `loan_approved` | Người mượn, IT | Phiếu được duyệt (IT chuẩn bị máy) |
| `loan_rejected` | Người mượn | Phiếu bị từ chối |
| `loan_cancelled` | Người mượn, trưởng nhóm (và IT nếu phiếu đã duyệt), trừ người hủy | Phiếu bị hủy |
| `handed_over` | Người mượn | IT đã bàn giao |
| `returned` | Người mượn | IT đã nhận lại máy |
| `extended` | Trưởng nhóm, IT | Người mượn gia hạn |
| `due_soon` | Người mượn | Hạn trả là hôm nay hoặc ngày mai (một lần cho mỗi ngày hạn) |
| `overdue` | Người mượn (mỗi ngày một lần, và mỗi lần IT bấm nhắc); IT (một lần cho mỗi phiếu) | Phiếu quá hạn |

Server tạo thông báo nhắc hạn (`due_soon`, `overdue`) khi khởi động và mỗi lần có người gọi `GET /notifications`. Server không gửi push; app tự hỏi `GET /notifications?since=...` theo chu kỳ và hiện thông báo cục bộ.

## Thống kê (it_staff)

`GET /stats/summary`:

```json
{
  "devices": {
    "total": 12,
    "byAvailability": { "available": 9, "on_loan": 2, "maintenance": 1, "retired": 1 },
    "byCategory": [{ "categoryId": 1, "name": "Laptop", "total": 3, "onLoan": 1 }]
  },
  "loans": { "total": 11, "byStatus": { "pending": 2, "approved": 2, "borrowed": 2, "returned": 3, "rejected": 1, "cancelled": 1 } },
  "overdue": 1, "dueToday": 0, "pickupToday": 1, "upcomingWeek": 0,
  "mostBorrowed": [{ "deviceId": 9, "assetCode": "GL-PHN-001", "name": "iPhone 15", "count": 2 }],
  "avgLoanDays": 7, "returnedLate": 1
}
```

`devices.total` không tính thiết bị đã thanh lý. `pickupToday`: phiếu `approved` đã tới ngày nhận. `upcomingWeek`: phiếu `approved` bắt đầu trong 7 ngày tới. `mostBorrowed`: tối đa 5 thiết bị được mượn nhiều nhất (tính phiếu `borrowed` và `returned`). `returnedLate`: số phiếu trả sau `endDate`.

## Khác

- `GET /health` → `{ ok: true, time, today }`, không cần token, không có độ trễ.
- `POST /__reset` → 204, đưa dữ liệu về ban đầu (ngày tính lại theo hôm nay); chỉ có khi server chạy với `API_ALLOW_RESET=1` (`npm run start:test`).
