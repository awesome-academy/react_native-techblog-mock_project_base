# Mock Project React Native: OfficeFix

Đề Mock Project của chương trình tech stack React Native: làm app di động **OfficeFix** để nhân viên báo sự cố cơ sở vật chất văn phòng và bộ phận Hành chính xử lý.

| Thư mục | Nội dung | Ai làm |
|---|---|---|
| [officefix-api/](officefix-api/) | Backend và tài liệu API ([docs/api.md](officefix-api/docs/api.md)) | Trainer cấp sẵn; học viên được sửa, mở rộng khi cần (pull request riêng, có test, cập nhật `docs/api.md`) |
| [design/officefix/](design/officefix/README.md) | Thiết kế UI/UX tham khảo: 18 màn theo vai trò, sơ đồ điều hướng, ánh xạ màn hình ↔ chức năng ↔ API | Trainer cấp sẵn |
| [officefix-mobile/](officefix-mobile/) | App React Native của học viên; ban đầu chỉ có README | Học viên tự khởi tạo và phát triển |

## 1. Bối cảnh

Văn phòng hai tầng (Tòa A, tầng 5 và 6) hay gặp sự cố nhỏ: đèn hỏng, mạng chập chờn, điều hòa không mát, vòi nước rò. Hiện nhân viên báo qua chat, Hành chính dễ sót việc và không biết việc nào quá hạn. OfficeFix gom việc báo và xử lý sự cố về một app:

- **Nhân viên** (`employee`) chụp ảnh, quét mã QR dán ở phòng để chọn đúng vị trí, gửi phiếu sự cố và theo dõi tới khi xong.
- **Kỹ thuật viên** (`technician`) nhận phiếu được giao, cập nhật tiến độ, trao đổi với người báo.
- **Quản trị** (`admin`, bộ phận Hành chính) duyệt phiếu mới, giao cho kỹ thuật viên, từ chối phiếu không thuộc phạm vi, xem thống kê.

Luồng trạng thái, quyền của từng vai trò và mọi endpoint nằm trong [tài liệu API](officefix-api/docs/api.md). Thiết kế màn hình tham khảo nằm trong [design/officefix/](design/officefix/README.md); bạn được đổi bố cục nhưng phải giữ luồng và quy tắc UX.

## 2. Yêu cầu chức năng

### Base (bắt buộc)

| Mã | Chức năng | Vai trò |
|---|---|---|
| F01 | Đăng nhập, đăng xuất; giữ phiên khi mở lại app; hết phiên thì về màn đăng nhập | Tất cả |
| F02 | Danh sách phiếu: lọc theo trạng thái, danh mục, mức ưu tiên; tìm theo mã hoặc tiêu đề; kéo để làm mới; cuộn để tải thêm; đánh dấu phiếu quá hạn | Tất cả |
| F03 | Chi tiết phiếu: thông tin, ảnh, vị trí, người báo, người xử lý, lịch sử trạng thái | Tất cả |
| F04 | Báo sự cố: form có kiểm tra (tiêu đề, mô tả, danh mục, vị trí, mức ưu tiên), đính kèm tối đa 3 ảnh chụp hoặc chọn từ thư viện; hiện lỗi theo từng trường mà API trả về | employee |
| F05 | Sửa hoặc hủy phiếu khi còn ở trạng thái Mới | employee |
| F06 | Kỹ thuật viên nhận xử lý, báo đã xử lý kèm ghi chú | technician |
| F07 | Người báo xác nhận đóng phiếu kèm đánh giá 1–5 sao, hoặc mở lại kèm lý do | employee |
| F08 | Bình luận trong phiếu | Tất cả |
| F09 | Giao hoặc giao lại phiếu cho kỹ thuật viên (thấy số việc đang làm của từng người); từ chối phiếu kèm lý do | admin |
| F10 | Màn thông báo: danh sách, số chưa đọc trên tab, chạm vào thì mở đúng phiếu, đánh dấu đã đọc | Tất cả |
| F11 | Hồ sơ cá nhân: sửa tên, số điện thoại, ảnh đại diện | Tất cả |
| F12 | Giao diện sáng/tối, hiển thị đúng trên điện thoại nhiều kích thước | Tất cả |

### Advanced (MP-Advanced, cần để hoàn thành khóa)

| Mã | Chức năng |
|---|---|
| A01 | Quét mã QR ở phòng bằng camera để điền vị trí (`GET /locations/by-code/:code`); xử lý khi từ chối quyền camera hoặc mã không hợp lệ |
| A02 | Báo sự cố khi mất mạng: phiếu vào hàng đợi trên máy, tự gửi khi có mạng lại, không tạo trùng (header `Idempotency-Key`) |
| A03 | Xem lại danh sách phiếu đã tải khi mất mạng |
| A04 | Tự làm mới token khi gặp `401 TOKEN_EXPIRED` rồi gửi lại request; refresh thất bại thì về màn đăng nhập |
| A05 | Thông báo cục bộ khi có thông báo mới (hỏi `GET /notifications?since=` theo chu kỳ khi app đang mở); chạm thông báo thì mở đúng phiếu (deep link) |
| A06 | Cập nhật lạc quan khi đổi trạng thái hoặc bình luận, tự hoàn tác và báo lỗi khi API thất bại |
| A07 | Màn thống kê cho admin (`GET /stats/summary`) |
| A08 | Hai ngôn ngữ Việt/Anh |

## 3. Yêu cầu kỹ thuật

| Mức | Yêu cầu |
|---|---|
| Base | Expo SDK 59 (cùng bản với tutorial, không tự nâng lên SDK mới hơn), TypeScript strict, cài thư viện bằng `npx expo install` |
| Base | Expo Router (tab theo vai trò, stack, modal), deep link `officefix://tickets/<id>` mở đúng phiếu |
| Base | Lớp `api.ts` có kiểu cho mọi endpoint, xử lý lỗi tập trung theo dạng lỗi chung của API |
| Base | Token lưu trong SecureStore, không lưu mật khẩu; state dùng chung bằng Zustand |
| Base | Mỗi màn danh sách có trạng thái đang tải, lỗi (có nút thử lại) và rỗng |
| Base | Test bằng jest-expo và React Native Testing Library cho form báo sự cố, lớp gọi API và một luồng điều hướng; CI chạy lint, typecheck, test trên mỗi pull request |
| Base | Bản cài thử bằng EAS Build (profile `preview`), cài được trên điện thoại thật, gọi API Trainer cấp |
| Advanced | TanStack Query cho dữ liệu từ server; SQLite hoặc bộ nhớ bền cho hàng đợi offline |
| Advanced | Test đường lỗi: API trả 400/401/409/503 (chạy server với `API_FAIL_RATE`), mất mạng, từ chối quyền camera |
| Advanced | Tối ưu danh sách dài; đo kích thước bundle trước và sau khi thêm thư viện lớn |
| Advanced | Ba môi trường development, preview, production với biến môi trường riêng; EAS Update; Sentry bắt lỗi |

## 4. Bàn giao theo mốc

| Mốc | Nộp |
|---|---|
| Mốc 1 | Link GitHub Project: ticket ở Backlog theo issue template; spec trong `officefix-mobile/document/` (màn hình, route, cấu trúc component và state, ánh xạ màn hình ↔ endpoint) |
| Mốc 2 | Pull request MVP: F01–F04, F06, F07 chạy end-to-end trên điện thoại |
| Mốc 3 | Pull request hoàn thiện Base và Advanced; báo tỉ lệ task đã xong so với Mốc 1 |
| Mốc 4 | Link bản cài EAS, checklist UAT và kết quả, chạy với API trên server Trainer |
