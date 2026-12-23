# Tài liệu OfficeFix API v1

Base URL: `http://<máy chạy API>:4000/api/v1`. Mọi body gửi lên và trả về là JSON (UTF-8), trừ `POST /uploads`.

## Quy ước chung

- **Xác thực:** gửi header `Authorization: Bearer <accessToken>` cho mọi endpoint trừ `/health`, `/auth/login`, `/auth/refresh`, `/auth/logout` và đường dẫn ảnh `/uploads/<tên file>`.
- **Lỗi:** luôn có dạng

  ```json
  { "error": { "code": "VALIDATION", "message": "Dữ liệu không hợp lệ", "fields": { "title": "Tiêu đề phải dài 5–120 ký tự" } } }
  ```

  `fields` chỉ có khi lỗi gắn với trường của form.

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `VALIDATION`, `BAD_JSON`, `BAD_UPLOAD` | Dữ liệu sai; xem `fields` |
| 401 | `UNAUTHORIZED`, `TOKEN_EXPIRED`, `INVALID_CREDENTIALS`, `INVALID_REFRESH_TOKEN` | Chưa đăng nhập, token hết hạn, sai mật khẩu |
| 403 | `FORBIDDEN` | Đúng người đăng nhập nhưng không đủ quyền |
| 404 | `NOT_FOUND` | Không tồn tại, hoặc bạn không được xem phiếu đó |
| 409 | `INVALID_TRANSITION`, `TICKET_CLOSED` | Thao tác không hợp với trạng thái hiện tại của phiếu |
| 413 / 415 | `PAYLOAD_TOO_LARGE` / `UNSUPPORTED_MEDIA_TYPE` | Ảnh quá 5 MB / không phải ảnh |
| 503 | `SERVICE_UNAVAILABLE` | Chỉ xuất hiện khi server bật `API_FAIL_RATE` để thử xử lý lỗi |

- **Phân trang:** `?page=1&pageSize=10` (tối đa 50). Kết quả: `{ "items": [...], "page", "pageSize", "total", "totalPages" }`.
- **Thời gian:** chuỗi ISO 8601 theo UTC, ví dụ `2026-12-22T01:30:00.000Z`.
- **Ảnh:** mọi URL ảnh trả về là URL đầy đủ, hiển thị thẳng bằng `<Image source={{ uri }} />`.

## Vai trò và trạng thái phiếu

| Vai trò | Xem được | Làm được |
|---|---|---|
| `employee` | Phiếu mình báo | Báo sự cố, sửa/hủy phiếu khi còn `new`, xác nhận đóng hoặc mở lại, bình luận |
| `technician` | Phiếu được giao cho mình | Nhận xử lý, báo đã xử lý, bình luận |
| `admin` | Mọi phiếu | Giao phiếu, từ chối phiếu, xem thống kê và danh sách người dùng |

```
new ──giao (admin)──► assigned ──nhận (kỹ thuật viên)──► in_progress ──xong (kỹ thuật viên, ghi chú)──► resolved ──xác nhận (người báo)──► closed
 │                       ▲                                    ▲                                             │
 │                       └── giao lại (admin)                 └──────── mở lại (người báo, ghi lý do) ◄──────┘
 ├──hủy (người báo)──► cancelled
 └──từ chối (admin, ghi lý do)──► rejected
```

Hạn xử lý `dueAt` = lúc tạo + `slaHours` của danh mục (mức `urgent` còn một nửa). `isOverdue` là `true` khi phiếu còn ở `new`, `assigned`, `in_progress` mà đã quá `dueAt`.

## Xác thực và tài khoản

| Method | Đường dẫn | Body | Kết quả |
|---|---|---|---|
| POST | `/auth/login` | `{ email, password }` | `{ accessToken, expiresAt, refreshToken, user }` |
| POST | `/auth/refresh` | `{ refreshToken }` | `{ accessToken, expiresAt, user }` |
| POST | `/auth/logout` | `{ refreshToken }` | 204; refresh token hết hiệu lực |
| GET | `/me` | — | `User` |
| PATCH | `/me` | `{ name?, phone?, avatarUrl? }` | `User`; `avatarUrl` lấy từ `POST /uploads` |
| GET | `/users?role=technician` | — | `{ items: User[] }` (admin), mỗi người có thêm `openTickets` |

Access token sống 1 giờ, refresh token 7 ngày. Khi gọi API nhận `401 TOKEN_EXPIRED`, gọi `/auth/refresh` rồi gửi lại request; nếu refresh cũng 401 thì đưa người dùng về màn đăng nhập.

`User`: `{ id, name, email, role, department, phone, avatarUrl }`.

## Danh mục và vị trí

| Method | Đường dẫn | Kết quả |
|---|---|---|
| GET | `/categories` | `{ items: [{ id, name, slaHours }] }` |
| GET | `/locations` | `{ items: [{ id, code, name, building, floor }] }` |
| GET | `/locations/by-code/:code` | Vị trí ứng với nội dung mã QR dán ở phòng, ví dụ `OF-A-503`; 404 nếu không có |

## Phiếu sự cố

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/tickets` | Lọc: `status` (nhiều giá trị cách nhau dấu phẩy), `categoryId`, `locationId`, `priority`, `assigneeId`, `overdue=true`, `q` (tìm theo mã, tiêu đề, mô tả, không phân biệt dấu). Sắp xếp: `sort=newest` (mặc định), `oldest`, `priority`, `due` |
| POST | `/tickets` | Body `TicketInput`. 201 khi tạo mới. Header tùy chọn `Idempotency-Key`: gửi lại cùng key thì nhận 200 và phiếu đã tạo, không tạo trùng |
| GET | `/tickets/:id` | `Ticket` kèm `history` |
| PATCH | `/tickets/:id` | Một phần `TicketInput`; chỉ người báo, khi phiếu còn `new` |
| POST | `/tickets/:id/assign` | `{ assigneeId }` (admin; phiếu `new` hoặc `assigned`) |
| POST | `/tickets/:id/status` | `{ status, note?, rating? }` với `status` là `in_progress`, `resolved`, `closed`, `cancelled`, `rejected`. Bắt buộc `note` khi `resolved`, `rejected` và khi mở lại. `rating` 1–5 chỉ dùng khi `closed` |
| GET | `/tickets/:id/comments` | `{ items: Comment[] }` cũ trước, mới sau |
| POST | `/tickets/:id/comments` | `{ content }` 1–1000 ký tự; 409 `TICKET_CLOSED` khi phiếu đã đóng, hủy hoặc bị từ chối |

`TicketInput`:

| Trường | Kiểu | Ràng buộc |
|---|---|---|
| `title` | string | 5–120 ký tự |
| `description` | string | 10–2000 ký tự |
| `categoryId` | number | id trong `/categories` |
| `locationId` | number | id trong `/locations` |
| `priority` | string | `low`, `medium` (mặc định), `high`, `urgent` |
| `photos` | string[] | Tối đa 3 ảnh, mỗi phần tử là `path` hoặc `url` nhận từ `POST /uploads` |

`Ticket`: `{ id, code, title, description, categoryId, locationId, priority, status, photos, reporterId, assigneeId, createdAt, updatedAt, dueAt, resolvedAt, closedAt, rating, ratingComment, rejectReason, category, location, reporter, assignee, isOverdue, commentCount, history? }`.
Mỗi mục `history`: `{ at, actorId, actor, action, fromStatus, toStatus, note }` với `action` là `created`, `assigned`, `in_progress`, `resolved`, `reopened`, `closed`, `cancelled`, `rejected`.

`Comment`: `{ id, ticketId, authorId, author, content, createdAt }`.

## Ảnh

`POST /uploads` nhận một trong hai dạng, tối đa 5 MB, ảnh JPEG, PNG, WebP hoặc HEIC:

- `multipart/form-data` với field `file` (cách thường dùng với `FormData` trong React Native):

  ```ts
  const form = new FormData();
  form.append('file', { uri: asset.uri, name: 'photo.jpg', type: 'image/jpeg' } as any);
  await fetch(`${API_URL}/uploads`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
  ```

- Body nhị phân với header `Content-Type: image/jpeg` (hoặc `image/png`…).

Kết quả 201: `{ path, url, size, contentType }`. Gửi `path` (hoặc `url`) vào `photos` của phiếu hay `avatarUrl` của `/me`.

## Thông báo

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/notifications` | `?unread=true`, `?since=<ISO>` để chỉ lấy thông báo mới hơn mốc; kết quả phân trang kèm `unreadCount` |
| POST | `/notifications/:id/read` | Đánh dấu đã đọc |
| POST | `/notifications/read-all` | 204 |

Server tạo thông báo khi: có phiếu mới (gửi admin), phiếu được giao (gửi kỹ thuật viên và người báo), phiếu đổi trạng thái hoặc có bình luận (gửi những người liên quan, trừ người thao tác). `type`: `created`, `assigned`, `status_changed`, `commented`. Server không gửi push; app tự hỏi `GET /notifications?since=...` theo chu kỳ và hiện thông báo cục bộ.

## Thống kê (admin)

`GET /stats/summary` → `{ total, byStatus, byCategory, overdue, avgResolutionHours, avgRating }`.

## Khác

- `GET /health` → `{ ok: true, time }`, không cần token, không có độ trễ.
- `POST /__reset` → 204, đưa dữ liệu về ban đầu; chỉ có khi server chạy với `API_ALLOW_RESET=1` (`npm run start:test`).
