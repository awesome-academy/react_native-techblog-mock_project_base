# Tài liệu RoomGo API v1

Base URL: `http://<máy chạy API>:4000/api/v1`. Mọi body gửi lên và trả về là JSON (UTF-8).

## Quy ước chung

- **Xác thực:** gửi header `Authorization: Bearer <accessToken>` cho mọi endpoint trừ `/health`, `/auth/login`, `/auth/refresh`, `/auth/logout`.
- **Lỗi:** luôn có dạng

  ```json
  { "error": { "code": "VALIDATION", "message": "Dữ liệu không hợp lệ", "fields": { "startAt": "Giờ bắt đầu phải sau thời điểm hiện tại" } } }
  ```

  `fields` chỉ có khi lỗi gắn với trường của form.

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `VALIDATION`, `BAD_JSON` | Dữ liệu sai; xem `fields` |
| 401 | `UNAUTHORIZED`, `TOKEN_EXPIRED`, `INVALID_CREDENTIALS`, `INVALID_REFRESH_TOKEN` | Chưa đăng nhập, token hết hạn, sai mật khẩu |
| 403 | `FORBIDDEN` | Đúng người đăng nhập nhưng không đủ quyền |
| 404 | `NOT_FOUND` | Không tồn tại, hoặc bạn không được xem lịch đó |
| 405 | `METHOD_NOT_ALLOWED` | Đường dẫn đúng nhưng sai method |
| 409 | `BOOKING_CONFLICT` | Phòng đã có lịch chồng giờ |
| 409 | `ROOM_MAINTENANCE` | Phòng có lịch bảo trì chồng giờ |
| 409 | `INVALID_TRANSITION` | Thao tác không hợp với trạng thái hiện tại, hoặc cuộc họp đã bắt đầu |
| 409 | `CHECK_IN_NOT_OPEN` | Check-in sớm hơn 10 phút trước giờ bắt đầu |
| 503 | `SERVICE_UNAVAILABLE` | Chỉ xuất hiện khi server bật `API_FAIL_RATE` để thử xử lý lỗi |

- **Phân trang:** `?page=1&pageSize=10` (tối đa 50). Kết quả: `{ "items": [...], "page", "pageSize", "total", "totalPages" }`.
- **Thời gian:** gửi và nhận chuỗi ISO 8601 theo UTC, ví dụ `2026-12-24T02:00:00.000Z` (= 09:00 giờ Việt Nam). Văn phòng dùng múi giờ `Asia/Ho_Chi_Minh` (UTC+7); tham số ngày `date`, `from`, `to` có dạng `YYYY-MM-DD` theo giờ Việt Nam.
- **Dữ liệu mẫu theo ngày chạy:** lần chạy đầu (hoặc sau `POST /__reset`), mọi lịch mẫu được đặt quanh thời điểm hiện tại: có cuộc họp sắp check-in được, cuộc họp đang diễn ra, lịch của hôm qua và tuần tới.

## Quy tắc nghiệp vụ

`GET /config` trả các con số dưới đây để app không phải viết cứng.

| Quy tắc | Giá trị |
|---|---|
| Giờ làm việc | 07:00–20:00; cuộc họp bắt đầu và kết thúc trong cùng ngày, trong giờ làm việc |
| Bước thời gian | Giờ bắt đầu và kết thúc tròn 15 phút (09:00, 09:15…) |
| Thời lượng | 15–240 phút |
| Đặt trước | Giờ bắt đầu sau hiện tại, tối đa 60 ngày tới |
| Sức chứa | Người đặt + `attendeeIds` không vượt `capacity` của phòng |
| Trùng lịch | Hai lịch cùng phòng không được chồng giờ (sát giờ như 10:00–11:00 và 11:00–12:00 thì được). Lịch ở `pending`, `confirmed`, `checked_in` và lịch bảo trì đều giữ chỗ |
| Check-in | Người đặt hoặc người tham dự quét mã QR ở cửa phòng, từ **10 phút trước** đến **15 phút sau** giờ bắt đầu |
| Tự trả phòng | Quá 15 phút sau giờ bắt đầu mà chưa ai check-in thì lịch chuyển `no_show`, phòng trống lại |
| Sửa, hủy | Chỉ khi lịch ở `pending` hoặc `confirmed` và chưa tới giờ bắt đầu |
| Nhắc lịch | Server tạo thông báo `reminder` cho từng người tham gia theo `reminderMinutes` của người đó (0 là tắt) |
| Đặt lặp | Lặp hằng tuần 2–8 buổi; buổi nào trùng lịch thì bỏ qua và trả lý do |

## Vai trò và trạng thái lịch đặt phòng

| Vai trò | Xem được | Làm được |
|---|---|---|
| `employee` | Phòng, lịch trong ngày của phòng; lịch mình đặt hoặc được mời | Đặt, sửa, hủy lịch của mình; check-in, trả phòng sớm lịch mình tham gia; đặt lặp |
| `room_admin` (Hành chính) | Như trên, thêm mọi lịch (`scope=all`) | Như nhân viên, thêm: duyệt hoặc từ chối lịch chờ duyệt, hủy lịch của người khác (ghi lý do), tạo và xóa lịch bảo trì, xem thống kê |

Phòng có `requiresApproval: true` (hội trường Sài Gòn, phòng Mê Kông) thì lịch mới ở `pending`, chờ Hành chính duyệt.

```
               ┌──duyệt (room_admin)──► confirmed ──check-in (QR, trong khung giờ)──► checked_in ──trả phòng sớm hoặc hết giờ──► completed
tạo ──► pending┤                          │   │
 (phòng cần    ├──từ chối (room_admin, lý do)──► rejected       └──quá 15 phút chưa check-in (server)──► no_show
  duyệt)       └──tới giờ mà chưa duyệt (server)──► expired
tạo (phòng thường) ──► confirmed
pending, confirmed ──hủy (người đặt; room_admin phải ghi lý do; hoặc trùng lịch bảo trì)──► cancelled
```

Server tự chuyển trạng thái (`no_show`, `expired`, `completed`) và tạo thông báo nhắc lịch mỗi khi có request, nên app chỉ cần tải lại dữ liệu.

## Xác thực và tài khoản

| Method | Đường dẫn | Body | Kết quả |
|---|---|---|---|
| POST | `/auth/login` | `{ email, password }` | `{ accessToken, expiresAt, refreshToken, user }` |
| POST | `/auth/refresh` | `{ refreshToken }` | `{ accessToken, expiresAt, user }` |
| POST | `/auth/logout` | `{ refreshToken }` | 204; refresh token hết hiệu lực |
| GET | `/me` | — | `Me` |
| PATCH | `/me` | `{ name?, phone?, reminderMinutes? }` | `Me`; `reminderMinutes` nhận 0, 5, 10, 15, 30 |
| GET | `/users?q=` | — | `{ items: User[] }`, tối đa 20 người, tìm theo tên hoặc email không phân biệt dấu (dùng để mời người tham dự) |

Access token sống 1 giờ, refresh token 7 ngày. Khi gọi API nhận `401 TOKEN_EXPIRED`, gọi `/auth/refresh` rồi gửi lại request; nếu refresh cũng 401 thì đưa người dùng về màn đăng nhập.

`User`: `{ id, name, email, role, department, phone }`. `Me` = `User` + `reminderMinutes`.

```json
// POST /auth/login → 200
{
  "accessToken": "eyJhbGciOi...", "expiresAt": "2026-12-22T03:00:00.000Z", "refreshToken": "q8Zk...",
  "user": { "id": 1, "name": "Nguyễn Văn An", "email": "an@roomgo.dev", "role": "employee", "department": "Phòng Kinh doanh", "phone": "0901234561", "reminderMinutes": 15 }
}
```

## Cấu hình và phòng

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/config` | Quy tắc nghiệp vụ ở bảng trên, danh sách thiết bị `equipment: [{ code, name }]`, `floors`, `serverTime` |
| GET | `/rooms` | Lọc: `floor`, `capacity` (sức chứa tối thiểu), `equipment` (nhiều mã cách nhau dấu phẩy, phòng phải có đủ), `q` (tên hoặc mã) |
| GET | `/rooms/available?startAt=&endAt=` | Phòng trống trong khung giờ; nhận thêm các bộ lọc như `/rooms`. `startAt`, `endAt` kiểm tra như khi đặt phòng (400 kèm `fields`) |
| GET | `/rooms/:id` | `Room` |
| GET | `/rooms/:id/schedule?date=YYYY-MM-DD` | Lịch của phòng trong ngày (mặc định hôm nay): `{ date, room, workingHours, items: ScheduleItem[] }` |
| GET | `/rooms/by-code/:code` | Phòng ứng với nội dung mã QR dán ở cửa (ví dụ `RG-5-HALONG`, không phân biệt hoa thường) kèm `current` và `next` (cuộc họp đang diễn ra và kế tiếp); 404 nếu mã không thuộc phòng nào |

`Room`: `{ id, code, name, floor, capacity, equipment, requiresApproval, description, currentStatus }`, `currentStatus` là `free`, `in_use` hoặc `maintenance`.
Mã thiết bị: `projector`, `tv`, `whiteboard`, `video_conf`, `speakerphone`.

`ScheduleItem`: `{ type: "booking", id, code, title, startAt, endAt, status, organizer: { id, name } }` hoặc `{ type: "maintenance", id, title, startAt, endAt }`. Lịch đã trả phòng sớm có `endAt` là giờ trả phòng.

```json
// GET /rooms/by-code/RG-5-HALONG → 200
{
  "id": 1, "code": "RG-5-HALONG", "name": "Hạ Long", "floor": 5, "capacity": 6, "equipment": ["tv", "whiteboard"],
  "requiresApproval": false, "description": "Phòng họp nhỏ cạnh khu Kinh doanh", "currentStatus": "free",
  "current": null,
  "next": { "type": "booking", "id": 6, "code": "BK-0006", "title": "Daily stand-up", "startAt": "2026-12-22T02:15:00.000Z", "endAt": "2026-12-22T03:15:00.000Z", "status": "confirmed", "organizer": { "id": 1, "name": "Nguyễn Văn An" } }
}
```

## Lịch đặt phòng

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/bookings` | Mặc định lịch mình đặt hoặc được mời. `role=organizer` hoặc `attendee` để tách; `scope=all` xem mọi lịch (chỉ `room_admin`, người khác 403). Lọc: `status` (nhiều giá trị cách nhau dấu phẩy), `roomId`, `from`, `to` (`YYYY-MM-DD`, tính theo ngày bắt đầu). Sắp xếp: `sort=soonest` (mặc định, sớm trước) hoặc `latest`. Có phân trang |
| POST | `/bookings` | Body `BookingInput`. 201 khi tạo mới. Header tùy chọn `Idempotency-Key`: gửi lại cùng key thì nhận 200 và lịch đã tạo, không tạo trùng |
| GET | `/bookings/:id` | `Booking` kèm `history` |
| PATCH | `/bookings/:id` | Một phần `BookingInput`; chỉ người đặt, khi lịch còn `pending`/`confirmed` và chưa tới giờ. Đổi phòng hoặc giờ ở phòng cần duyệt thì lịch về `pending` |
| POST | `/bookings/:id/cancel` | `{ reason? }`. Người đặt hủy được, lý do tùy chọn; `room_admin` hủy lịch người khác phải có `reason` 3–200 ký tự. Người tham dự hủy thì 403 |
| POST | `/bookings/:id/check-in` | `{ roomCode }` là nội dung mã QR quét ở cửa. Mã sai phòng: 400 `fields.roomCode`. Sớm hơn 10 phút: 409 `CHECK_IN_NOT_OPEN`. Quá 15 phút thì lịch đã thành `no_show`: 409 `INVALID_TRANSITION`. Lịch đã `checked_in` thì trả 200 như cũ (gọi lại không lỗi) |
| POST | `/bookings/:id/check-out` | Trả phòng sớm khi đang họp: `checked_in` → `completed`, ghi `checkedOutAt`, phần thời gian còn lại trống cho người khác đặt |
| POST | `/bookings/:id/approve` | `room_admin`; lịch `pending` → `confirmed` |
| POST | `/bookings/:id/reject` | `room_admin`; `{ reason }` 3–200 ký tự; `pending` → `rejected` |
| POST | `/bookings/recurring` | `BookingInput` + `weeks` (2–8). 201 `{ seriesId, created: Booking[], skipped: [{ startAt, endAt, code, message }] }`; 409 `BOOKING_CONFLICT` nếu không buổi nào đặt được |
| POST | `/booking-series/:id/cancel` | `{ reason? }`; người đặt hủy mọi buổi chưa diễn ra của chuỗi. 200 `{ seriesId, cancelledBookingIds }` |

`BookingInput`:

| Trường | Kiểu | Ràng buộc |
|---|---|---|
| `roomId` | number | id trong `/rooms` |
| `title` | string | 3–100 ký tự |
| `note` | string \| null | Tối đa 500 ký tự |
| `startAt`, `endAt` | string ISO | Theo bảng quy tắc nghiệp vụ |
| `attendeeIds` | number[] | id trong `/users`, không gồm chính mình; tổng số người không vượt sức chứa |

`Booking`: `{ id, code, roomId, room, title, note, organizerId, organizer, attendeeIds, attendees, startAt, endAt, status, seriesId, checkedInAt, checkedInBy, checkedOutAt, cancelReason, cancelledBy, rejectReason, createdAt, updatedAt, checkInOpensAt, checkInClosesAt, canCheckIn, history? }`.
`canCheckIn` là `true` khi người đang đăng nhập check-in được ngay lúc này. Mỗi mục `history`: `{ at, actorId, actor, action, fromStatus, toStatus, note }` với `action` là `created`, `updated`, `approved`, `rejected`, `cancelled`, `checked_in`, `checked_out`, `completed`, `no_show`, `expired`; `actorId` là `null` khi server tự chuyển.

```json
// POST /bookings
{ "roomId": 1, "title": "Họp nhóm dự án", "startAt": "2026-12-26T02:00:00.000Z", "endAt": "2026-12-26T03:00:00.000Z", "attendeeIds": [3] }
// → 201
{
  "id": 17, "code": "BK-0017", "roomId": 1, "room": { "id": 1, "code": "RG-5-HALONG", "name": "Hạ Long", "floor": 5, "capacity": 6 },
  "title": "Họp nhóm dự án", "note": null, "organizerId": 1, "organizer": { "id": 1, "name": "Nguyễn Văn An", "department": "Phòng Kinh doanh" },
  "attendeeIds": [3], "attendees": [{ "id": 3, "name": "Lê Minh Chi", "department": "Phòng Kỹ thuật" }],
  "startAt": "2026-12-26T02:00:00.000Z", "endAt": "2026-12-26T03:00:00.000Z", "status": "confirmed", "seriesId": null,
  "checkedInAt": null, "checkedInBy": null, "checkedOutAt": null, "cancelReason": null, "cancelledBy": null, "rejectReason": null,
  "createdAt": "2026-12-22T02:05:00.000Z", "updatedAt": "2026-12-22T02:05:00.000Z",
  "checkInOpensAt": "2026-12-26T01:50:00.000Z", "checkInClosesAt": "2026-12-26T02:15:00.000Z", "canCheckIn": false,
  "history": [{ "at": "2026-12-22T02:05:00.000Z", "actorId": 1, "actor": { "id": 1, "name": "Nguyễn Văn An", "department": "Phòng Kinh doanh" }, "action": "created", "fromStatus": null, "toStatus": "confirmed", "note": null }]
}
// Trùng lịch → 409
{ "error": { "code": "BOOKING_CONFLICT", "message": "Phòng đã có lịch 10:00–11:00 ngày 2026-12-24" } }
// Check-in sớm → 409
{ "error": { "code": "CHECK_IN_NOT_OPEN", "message": "Chưa tới giờ check-in, mở lúc 08:50" } }
```

## Lịch bảo trì

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/maintenance` | `?roomId=`; mặc định chỉ lịch chưa kết thúc, `includePast=true` để xem cả lịch cũ. `{ items: Maintenance[] }` |
| POST | `/maintenance` | `room_admin`; `{ roomId, startAt, endAt, reason }` (`endAt` sau `startAt` và sau hiện tại, `reason` 3–200 ký tự). Mọi lịch `pending`/`confirmed` chưa bắt đầu chồng giờ bị hủy, người liên quan nhận thông báo. 201 `Maintenance` + `cancelledBookingIds` |
| DELETE | `/maintenance/:id` | `room_admin`; 204. Lịch đã bị hủy không tự khôi phục |

`Maintenance`: `{ id, roomId, startAt, endAt, reason, createdBy, createdAt }`.

## Thông báo

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/notifications` | `?unread=true`, `?since=<ISO>` để chỉ lấy thông báo mới hơn mốc; kết quả phân trang kèm `unreadCount` |
| POST | `/notifications/:id/read` | Đánh dấu đã đọc |
| POST | `/notifications/read-all` | 204 |

`Notification`: `{ id, userId, bookingId, bookingCode, type, message, read, createdAt }`.

| `type` | Gửi cho | Khi nào |
|---|---|---|
| `booking_requested` | `room_admin` | Có lịch mới (hoặc vừa sửa) ở phòng cần duyệt |
| `approved`, `rejected` | Người đặt | Hành chính duyệt hoặc từ chối |
| `invited` | Người được mời | Được thêm vào lịch |
| `updated` | Người tham dự | Lịch đổi phòng hoặc giờ |
| `cancelled` | Người đặt và người tham dự, trừ người thao tác | Lịch bị hủy (kể cả do bảo trì) |
| `reminder` | Từng người tham gia | Còn `reminderMinutes` phút tới giờ họp |
| `no_show` | Người đặt | Lịch bị tự trả phòng |
| `expired` | Người đặt | Lịch chờ duyệt quá giờ bắt đầu |

Server không gửi push; app tự hỏi `GET /notifications?since=...` theo chu kỳ và hiện thông báo cục bộ.

## Thống kê (room_admin)

`GET /stats/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` (mặc định 7 ngày gần nhất tính tới hôm nay, tối đa 92 ngày) →

```json
{
  "from": "2026-12-16", "to": "2026-12-22", "totalBookings": 9,
  "byStatus": { "pending": 1, "confirmed": 2, "checked_in": 1, "completed": 2, "cancelled": 1, "rejected": 0, "no_show": 2, "expired": 0 },
  "noShowRate": 0.4,
  "rooms": [{ "roomId": 1, "code": "RG-5-HALONG", "name": "Hạ Long", "bookings": 3, "noShows": 0, "usedHours": 1, "utilization": 0.01 }]
}
```

`noShowRate` = `no_show` / (`no_show` + `checked_in` + `completed`), `null` khi chưa có lịch nào tới giờ. `usedHours` cộng giờ thực dùng của lịch đã check-in; `utilization` = `usedHours` / (13 giờ làm việc × số ngày).

## Khác

- `GET /health` → `{ ok: true, time }`, không cần token, không có độ trễ.
- `POST /__reset` → 204, đưa dữ liệu về ban đầu (lịch mẫu tính lại theo giờ hiện tại); chỉ có khi server chạy với `API_ALLOW_RESET=1` (`npm run start:test`).
- `POST /__clock` → `{ now: "<ISO>" }` đặt giờ giả cho quy tắc lịch (khung check-in, tự trả phòng, nhắc lịch), `{ now: null }` để về giờ thật; trả `{ now, offsetMinutes }`. Chỉ có khi `API_ALLOW_RESET=1`. Dùng để thử check-in và no-show mà không phải chờ. Token vẫn tính hạn theo giờ thật.
