# Mock Project React Native: RoomGo

Đề Mock Project của chương trình tech stack React Native: làm app di động **RoomGo** để nhân viên tìm và đặt phòng họp, check-in bằng mã QR ở cửa phòng, và bộ phận Hành chính quản lý phòng.

| Thư mục | Nội dung | Ai làm |
|---|---|---|
| [roomgo-api/](roomgo-api/) | Backend và tài liệu API ([docs/api.md](roomgo-api/docs/api.md)) | Trainer cấp sẵn; học viên được sửa, mở rộng khi cần (pull request riêng, có test, cập nhật `docs/api.md`) |
| [roomgo-mobile/](roomgo-mobile/) | App React Native của học viên; ban đầu chỉ có README | Học viên tự phân tích, thiết kế, khởi tạo và phát triển |

Đề này **không kèm thiết kế UI/UX**: không có danh sách màn hình, wireframe hay sơ đồ điều hướng. Bạn tự phân tích yêu cầu, tự thiết kế màn hình và luồng, ghi vào spec ở Mốc 1.

## 1. Bối cảnh

Văn phòng ba tầng (tầng 5, 6, 7) có 7 phòng họp, từ buồng gọi điện 2 chỗ tới hội trường 30 chỗ. Hiện nhân viên giữ phòng bằng một bảng tính dùng chung: hay trùng lịch, nhiều người giữ phòng rồi không đến khiến phòng bỏ trống cả buổi, Hành chính không biết phòng nào đang hỏng hay đang bảo trì. RoomGo đưa việc đặt và dùng phòng họp về một app:

- **Nhân viên** (`employee`) tìm phòng trống theo giờ, số người và thiết bị; đặt phòng, mời đồng nghiệp; tới giờ họp thì quét mã QR dán ở cửa phòng để check-in. Không check-in trong 15 phút đầu thì phòng tự được trả cho người khác.
- **Hành chính** (`room_admin`) duyệt lịch ở các phòng cần duyệt (hội trường, phòng ban giám đốc), đặt lịch bảo trì phòng, hủy lịch khi cần và xem thống kê sử dụng phòng, tỉ lệ đặt mà không đến.

Hành chính cũng là nhân viên văn phòng nên vẫn đặt phòng, check-in như mọi người. Quy tắc nghiệp vụ (giờ làm việc, khung check-in, sức chứa, trùng lịch), luồng trạng thái lịch, quyền của từng vai trò và mọi endpoint nằm trong [tài liệu API](roomgo-api/docs/api.md).

Backend Trainer cấp là điểm xuất phát, không phải giới hạn. Nếu thiết kế của bạn cần thêm dữ liệu hay endpoint (ví dụ ảnh phòng, gợi ý giờ trống gần nhất), bạn được sửa hoặc mở rộng `roomgo-api`, với điều kiện: ghi thay đổi vào `roomgo-api/docs/api.md`, làm trong pull request riêng và có test cho phần thêm.

## 2. Yêu cầu chức năng

### Base (bắt buộc)

| Mã | Chức năng | Vai trò |
|---|---|---|
| F01 | Đăng nhập, đăng xuất; giữ phiên khi mở lại app; hết phiên thì về màn đăng nhập | Tất cả |
| F02 | Danh sách phòng: lọc theo tầng, sức chứa, thiết bị; tìm theo tên; xem chi tiết phòng, trạng thái hiện tại và lịch trong một ngày của phòng | Tất cả |
| F03 | Tìm phòng trống theo ngày, khung giờ, số người, thiết bị; chọn một phòng để đặt luôn | Tất cả |
| F04 | Đặt phòng: form có kiểm tra (tiêu đề, giờ bắt đầu và kết thúc, người tham dự tìm theo tên); hiện lỗi theo từng trường mà API trả về; xử lý `409` trùng lịch hoặc phòng bảo trì bằng thông báo dễ hiểu và cách chọn lại | Tất cả |
| F05 | Lịch của tôi: xem theo ngày và theo tuần, gồm cuộc họp mình đặt và được mời; danh sách sắp tới và đã qua có kéo để làm mới, cuộn để tải thêm; phân biệt rõ từng trạng thái | Tất cả |
| F06 | Chi tiết lịch: phòng, giờ, người đặt, người tham dự, trạng thái, lịch sử; người đặt sửa hoặc hủy khi chưa tới giờ họp | Tất cả |
| F07 | Check-in bằng camera quét mã QR ở cửa phòng, trong khung từ 10 phút trước tới 15 phút sau giờ bắt đầu; xử lý khi từ chối quyền camera, mã QR không phải phòng đã đặt, chưa tới giờ hoặc lịch đã bị tự trả phòng; có cách nhập mã phòng bằng tay khi không quét được | Tất cả |
| F08 | Trả phòng sớm khi họp xong trước giờ | Tất cả |
| F09 | Duyệt hoặc từ chối (kèm lý do) lịch ở phòng cần duyệt; hủy lịch của người khác kèm lý do | room_admin |
| F10 | Lịch bảo trì phòng: tạo, xem, xóa; thấy những lịch bị hủy do trùng bảo trì | room_admin |
| F11 | Màn thông báo: danh sách, số chưa đọc trên tab, chạm vào thì mở đúng lịch, đánh dấu đã đọc | Tất cả |
| F12 | Hồ sơ cá nhân: sửa tên, số điện thoại, số phút nhắc trước giờ họp; giao diện sáng/tối; hiển thị đúng trên điện thoại nhiều kích thước | Tất cả |

### Advanced (MP-Advanced, cần để hoàn thành khóa)

| Mã | Chức năng |
|---|---|
| A01 | Đặt phòng lặp hằng tuần 2–8 buổi (`POST /bookings/recurring`): cho người dùng thấy buổi nào bị bỏ qua và vì sao; hủy cả chuỗi các buổi chưa diễn ra |
| A02 | Xem lịch của tôi hôm nay và 7 ngày tới khi mất mạng; cho biết dữ liệu cập nhật lần cuối lúc nào |
| A03 | Thông báo cục bộ nhắc trước giờ họp theo `reminderMinutes`, tự đặt lại khi lịch đổi giờ hoặc bị hủy; chạm thông báo thì mở đúng lịch (deep link) |
| A04 | Tự làm mới token khi gặp `401 TOKEN_EXPIRED` rồi gửi lại request; refresh thất bại thì về màn đăng nhập. Đặt phòng lỗi mạng hoặc `503` thì thử lại với cùng `Idempotency-Key`, không tạo lịch trùng |
| A05 | Hỏi `GET /notifications?since=` theo chu kỳ khi app đang mở, hiện thông báo cục bộ khi lịch được duyệt, bị từ chối, bị hủy hoặc bị tự trả phòng |
| A06 | Cập nhật lạc quan khi hủy lịch, trả phòng sớm, đánh dấu đã đọc; tự hoàn tác và báo lỗi khi API thất bại |
| A07 | Màn thống kê cho room_admin (`GET /stats/summary`): mức sử dụng từng phòng, tỉ lệ đặt mà không đến, chọn khoảng ngày |
| A08 | Hai ngôn ngữ Việt/Anh, kể cả định dạng ngày giờ |

## 3. Yêu cầu kỹ thuật

| Mức | Yêu cầu |
|---|---|
| Base | Expo SDK 59 (cùng bản với tutorial, không tự nâng lên SDK mới hơn), TypeScript strict, cài thư viện bằng `npx expo install` |
| Base | Expo Router (tab theo vai trò, stack, modal), deep link `roomgo://bookings/<id>` mở đúng lịch đặt phòng |
| Base | Lớp `api.ts` có kiểu cho mọi endpoint, xử lý lỗi tập trung theo dạng lỗi chung của API |
| Base | Token lưu trong SecureStore, không lưu mật khẩu; state dùng chung bằng Zustand |
| Base | Mỗi màn danh sách có trạng thái đang tải, lỗi (có nút thử lại) và rỗng |
| Base | Ngày giờ hiển thị theo giờ Việt Nam, gửi lên API dạng ISO 8601 UTC đúng quy tắc tròn 15 phút |
| Base | Test bằng jest-expo và React Native Testing Library cho form đặt phòng, lớp gọi API và một luồng điều hướng; CI chạy lint, typecheck, test trên mỗi pull request |
| Base | Bản cài thử bằng EAS Build (profile `preview`), cài được trên điện thoại thật, gọi API Trainer cấp |
| Advanced | TanStack Query cho dữ liệu từ server; SQLite hoặc bộ nhớ bền cho lịch xem offline |
| Advanced | Test đường lỗi: API trả 400/401/409/503 (chạy server với `API_FAIL_RATE`), mất mạng, từ chối quyền camera và quyền thông báo |
| Advanced | Tối ưu danh sách dài; đo kích thước bundle trước và sau khi thêm thư viện lớn |
| Advanced | Ba môi trường development, preview, production với biến môi trường riêng; EAS Update; Sentry bắt lỗi |

## 4. Bàn giao theo mốc

| Mốc | Nộp |
|---|---|
| Mốc 1 | Link GitHub Project: ticket ở Backlog theo issue template; spec trong `roomgo-mobile/document/` (phân tích yêu cầu, màn hình và luồng do bạn thiết kế, route, cấu trúc component và state, ánh xạ màn hình ↔ endpoint; phần backend định sửa nếu có) |
| Mốc 2 | Pull request MVP: F01–F04, F06, F07 chạy end-to-end trên điện thoại |
| Mốc 3 | Pull request hoàn thiện Base và Advanced; báo tỉ lệ task đã xong so với Mốc 1 |
| Mốc 4 | Link bản cài EAS, checklist UAT và kết quả, chạy với API trên server Trainer |
