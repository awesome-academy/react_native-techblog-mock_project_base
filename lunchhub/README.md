# Mock Project React Native: LunchHub

Đề Mock Project của chương trình tech stack React Native: làm app di động **LunchHub** để nhân viên đặt suất ăn trưa ở văn phòng, bếp chuẩn bị và giao suất, bộ phận Hành chính lên thực đơn.

| Thư mục | Nội dung | Ai làm |
|---|---|---|
| [lunchhub-api/](lunchhub-api/) | Backend và tài liệu API ([docs/api.md](lunchhub-api/docs/api.md)) | Trainer cấp sẵn; học viên được sửa, mở rộng khi cần |
| [lunchhub-mobile/](lunchhub-mobile/) | App React Native của học viên; ban đầu chỉ có README | Học viên tự khởi tạo và phát triển |

Đề này **không kèm thiết kế màn hình**. Bạn tự phân tích yêu cầu, tự quyết định có những màn nào, điều hướng ra sao, bố cục thế nào, rồi ghi lại trong spec ở Mốc 1.

## 1. Bối cảnh

Công ty có khoảng 150 người, ăn trưa do một bếp bên ngoài nấu và mang tới. Hiện Hành chính gửi thực đơn qua chat, nhân viên đăng ký bằng bảng tính trước 10 giờ sáng. Bếp không biết chính xác mỗi món cần bao nhiêu suất, người đăng ký muộn vẫn được ghi thêm, cuối tháng Hành chính đối chiếu số suất bằng tay và hay lệch. LunchHub gom việc này về một app:

- **Nhân viên** (`employee`) xem thực đơn theo ngày, đặt một suất mỗi ngày trước giờ chốt, đổi món hoặc hủy khi chưa tới giờ chốt, đưa mã QR cho bếp khi nhận suất, đánh giá món sau khi ăn. Mỗi người có số suất công ty trả mỗi tháng; hết thì không đặt được nữa. App không có thanh toán.
- **Bếp** (`kitchen`, nhân viên của nhà cung cấp suất ăn) xem số suất cần nấu theo từng món kèm ghi chú, báo suất đã sẵn sàng, quét mã QR để giao suất đúng người.
- **Quản trị** (`admin`, bộ phận Hành chính) quản lý danh sách món, soạn thực đơn từng ngày với số suất tối đa cho mỗi món, công bố thực đơn, xem thống kê theo tháng.

Quy tắc nghiệp vụ (giờ chốt, một suất mỗi ngày, hết suất, hạn mức tháng, nhận suất bằng QR), luồng trạng thái suất đặt, quyền của từng vai trò và mọi endpoint nằm trong [tài liệu API](lunchhub-api/docs/api.md).

**Được tùy biến backend.** Nếu thiết kế của bạn cần thêm hoặc đổi API (ví dụ món yêu thích, đặt trước cả tuần, đặt hộ đồng nghiệp), bạn được sửa và mở rộng `lunchhub-api`, với điều kiện: ghi thay đổi vào `lunchhub-api/docs/api.md` (mục "Thay đổi so với bản gốc"), làm trong pull request riêng, tách khỏi code app, và có test trong `lunchhub-api/test/`. Thấy lỗi API thì báo Trainer.

## 2. Yêu cầu chức năng

### Base (bắt buộc)

| Mã | Chức năng | Vai trò |
|---|---|---|
| F01 | Đăng nhập, đăng xuất; giữ phiên khi mở lại app; hết phiên thì về màn đăng nhập | Tất cả |
| F02 | Thực đơn theo ngày trong tuần: chọn ngày, xem món kèm ảnh, nhãn (chay, cay…), chất gây dị ứng, số suất còn lại, món đã hết; thấy giờ chốt và thực đơn còn mở hay đã chốt; lọc theo nhãn, ẩn món có chất gây dị ứng mình chọn; kéo để làm mới | Tất cả |
| F03 | Chi tiết món: mô tả, calo, nhãn, chất gây dị ứng, điểm đánh giá trung bình và nhận xét gần đây | Tất cả |
| F04 | Đặt suất cho một ngày: chọn món, ghi chú cho bếp; hiện lỗi theo từng trường và báo rõ bằng lời dễ hiểu khi quá giờ chốt, đã đặt ngày đó, món hết suất, hết hạn mức tháng | employee |
| F05 | Suất của tôi: danh sách theo ngày, lọc theo trạng thái, cuộn để tải thêm; đổi món, sửa ghi chú, hủy suất khi còn trước giờ chốt; đánh dấu suất bỏ lỡ | employee |
| F06 | Suất hôm nay: trạng thái (đã đặt, sẵn sàng, đã nhận), mã QR nhận suất hiển thị đủ rõ để bếp quét; hạn mức tháng đã dùng và còn lại | employee |
| F07 | Đánh giá món sau khi nhận suất: 1–5 sao kèm nhận xét, mỗi suất một lần | employee |
| F08 | Bếp: tổng hợp số suất theo món của một ngày kèm ghi chú; báo sẵn sàng từng suất hoặc cả một món; giao suất bằng cách nhập mã nhận suất | kitchen |
| F09 | Quản lý món: thêm, sửa tên, mô tả, calo, nhãn, chất gây dị ứng, ảnh chụp hoặc chọn từ thư viện; hiện lỗi theo từng trường | admin |
| F10 | Soạn thực đơn theo ngày: chọn món và số suất tối đa, lưu bản nháp, công bố; không bỏ được món đã có người đặt | admin |
| F11 | Màn thông báo: danh sách, số chưa đọc trên tab, chạm vào thì mở đúng suất hoặc đúng thực đơn, đánh dấu đã đọc | Tất cả |
| F12 | Hồ sơ cá nhân (tên, số điện thoại, ảnh đại diện); giao diện sáng/tối, hiển thị đúng trên điện thoại nhiều kích thước | Tất cả |

### Advanced (MP-Advanced, cần để hoàn thành khóa)

| Mã | Chức năng |
|---|---|
| A01 | Bếp quét mã QR bằng camera để giao suất (`POST /pickups`); xử lý khi từ chối quyền camera, mã không hợp lệ, suất đã nhận, suất không phải của hôm nay |
| A02 | Xem suất hôm nay và mã QR khi mất mạng (lưu trên máy), ghi rõ lần cập nhật cuối; xem lại thực đơn và danh sách suất đã tải |
| A03 | Đặt, đổi, hủy suất khi mạng chập chờn: thao tác vào hàng đợi trên máy, tự gửi khi có mạng lại, không tạo trùng (header `Idempotency-Key`); nếu lúc gửi đã quá giờ chốt thì bỏ khỏi hàng đợi và báo người dùng |
| A04 | Tự làm mới token khi gặp `401 TOKEN_EXPIRED` rồi gửi lại request; refresh thất bại thì về màn đăng nhập |
| A05 | Thông báo cục bộ: nhắc trước giờ chốt khi chưa đặt suất (tự hủy lịch nhắc khi đã đặt), báo khi có thông báo mới (hỏi `GET /notifications?since=` theo chu kỳ khi app đang mở); chạm thông báo thì mở đúng suất (deep link) |
| A06 | Cập nhật lạc quan khi đổi món, hủy suất, bếp báo sẵn sàng; tự hoàn tác và báo lỗi khi API thất bại (ví dụ `409 SOLD_OUT`) |
| A07 | Màn thống kê tháng cho admin (`GET /stats/summary`): suất theo ngày, món được đặt nhiều, đánh giá trung bình, suất bỏ lỡ, mức dùng hạn mức |
| A08 | Hai ngôn ngữ Việt/Anh, kể cả tên nhãn, chất gây dị ứng và định dạng ngày giờ |

## 3. Yêu cầu kỹ thuật

| Mức | Yêu cầu |
|---|---|
| Base | Expo SDK 59 (cùng bản với tutorial, không tự nâng lên SDK mới hơn), TypeScript strict, cài thư viện bằng `npx expo install` |
| Base | Expo Router (tab theo vai trò, stack, modal), deep link `lunchhub://orders/<id>` mở đúng suất |
| Base | Lớp `api.ts` có kiểu cho mọi endpoint, xử lý lỗi tập trung theo dạng lỗi chung của API |
| Base | Token lưu trong SecureStore, không lưu mật khẩu; state dùng chung bằng Zustand |
| Base | Mỗi màn danh sách có trạng thái đang tải, lỗi (có nút thử lại) và rỗng |
| Base | Ngày hôm nay và giờ chốt lấy theo server (`GET /settings`, `cutoffAt`), không tin đồng hồ điện thoại |
| Base | Test bằng jest-expo và React Native Testing Library cho form đặt suất, lớp gọi API và một luồng điều hướng; CI chạy lint, typecheck, test trên mỗi pull request |
| Base | Bản cài thử bằng EAS Build (profile `preview`), cài được trên điện thoại thật, gọi API Trainer cấp |
| Advanced | TanStack Query cho dữ liệu từ server; SQLite hoặc bộ nhớ bền cho hàng đợi offline và suất hôm nay |
| Advanced | Test đường lỗi: API trả 400/401/409/503 (chạy server với `API_FAIL_RATE`), mất mạng, quá giờ chốt (`API_ORDER_CUTOFF`), từ chối quyền camera |
| Advanced | Tối ưu danh sách dài; đo kích thước bundle trước và sau khi thêm thư viện lớn |
| Advanced | Ba môi trường development, preview, production với biến môi trường riêng; EAS Update; Sentry bắt lỗi |

## 4. Bàn giao theo mốc

| Mốc | Nộp |
|---|---|
| Mốc 1 | Link GitHub Project: ticket ở Backlog theo issue template; spec trong `lunchhub-mobile/document/` (danh sách màn hình và bố cục do bạn tự thiết kế, route, cấu trúc component và state, ánh xạ màn hình ↔ chức năng ↔ endpoint, các thay đổi backend dự kiến nếu có) |
| Mốc 2 | Pull request MVP: F01, F02, F04, F06, F08 chạy end-to-end trên điện thoại (nhân viên đặt suất, bếp giao suất bằng mã) |
| Mốc 3 | Pull request hoàn thiện Base và Advanced; báo tỉ lệ task đã xong so với Mốc 1 |
| Mốc 4 | Link bản cài EAS, checklist UAT và kết quả, chạy với API trên server Trainer |
