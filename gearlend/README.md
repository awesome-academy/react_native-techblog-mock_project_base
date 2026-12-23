# Mock Project React Native: GearLend

Đề Mock Project của chương trình tech stack React Native: làm app di động **GearLend** để nhân viên mượn thiết bị nội bộ (laptop, màn hình, máy chiếu, điện thoại test), trưởng nhóm duyệt và bộ phận IT cấp phát, thu hồi.

| Thư mục | Nội dung | Ai làm |
|---|---|---|
| [gearlend-api/](gearlend-api/) | Backend và tài liệu API ([docs/api.md](gearlend-api/docs/api.md)) | Trainer cấp sẵn; học viên được sửa, mở rộng khi cần (pull request riêng, có test, cập nhật `docs/api.md`) |
| [gearlend-mobile/](gearlend-mobile/) | App React Native của học viên; ban đầu chỉ có README | Học viên tự phân tích, thiết kế, khởi tạo và phát triển |

Đề này **không kèm thiết kế màn hình**. Bạn tự phân tích yêu cầu, tự quyết định có những màn nào, điều hướng ra sao, bố cục thế nào, rồi ghi lại trong spec ở Mốc 1.

## 1. Bối cảnh

Công ty có khoảng 200 nhân viên, bộ phận IT giữ một kho thiết bị dùng chung: laptop dự phòng, màn hình rời, máy chiếu cho phòng họp và điện thoại để test app. Hiện mọi người xin mượn qua chat, IT ghi vào bảng tính. Hay xảy ra cảnh hai người cùng hẹn một máy trong cùng mấy ngày, máy mượn quá hạn không ai nhắc, lúc trả không ai biết máy hỏng từ khi nào. GearLend gom việc mượn và trả về một app:

- **Nhân viên** (`employee`) tìm thiết bị còn trống theo khoảng ngày, xin mượn, theo dõi phiếu, xin gia hạn một lần khi cần, xem lịch sử mượn của mình.
- **Trưởng nhóm** (`manager`) duyệt hoặc từ chối phiếu của thành viên trong nhóm. Trưởng nhóm cũng mượn được; phiếu tự xin được duyệt luôn.
- **Nhân viên IT** (`it_staff`) bàn giao máy bằng cách quét mã QR dán trên máy và chụp ảnh tình trạng, nhận lại máy (quét mã, ghi tình trạng, mô tả hư hỏng), nhắc người trả trễ, quản lý kho và xem thống kê.

Mỗi thiết bị có mã tài sản (`assetCode`, ví dụ `GL-LAP-001`) in thành mã QR dán trên máy. Luồng trạng thái phiếu, quyền của từng vai trò, quy tắc nghiệp vụ (số ngày mượn tối đa, trùng lịch, giới hạn số phiếu, điều kiện gia hạn) và mọi endpoint nằm trong [tài liệu API](gearlend-api/docs/api.md).

Backend có sẵn đủ cho mọi chức năng dưới đây. Nếu thiết kế của bạn cần thêm dữ liệu hoặc endpoint (ví dụ bình luận trong phiếu, đặt nhiều thiết bị một lần), bạn **được sửa hoặc mở rộng** `gearlend-api`, với điều kiện: ghi thay đổi vào `gearlend-api/docs/api.md`, làm trong pull request riêng, có test đi kèm và `npm test` vẫn xanh.

## 2. Yêu cầu chức năng

### Base (bắt buộc)

| Mã | Chức năng | Vai trò |
|---|---|---|
| F01 | Đăng nhập, đăng xuất; giữ phiên khi mở lại app; hết phiên thì về màn đăng nhập; giao diện theo vai trò | Tất cả |
| F02 | Danh mục thiết bị: lọc theo loại và tình trạng sẵn sàng, tìm theo tên hoặc mã tài sản, kéo để làm mới, cuộn để tải thêm | Tất cả |
| F03 | Chi tiết thiết bị: cấu hình, tình trạng, người đang mượn và hạn trả, các khoảng ngày đã có người đặt | Tất cả |
| F04 | Xin mượn: chọn khoảng ngày, nhập mục đích; kiểm tra ngay trên form (số ngày tối đa theo loại, không chọn ngày quá khứ); hiện lỗi theo từng trường và báo rõ khi trùng lịch (409) | employee, manager |
| F05 | Phiếu của tôi: danh sách theo trạng thái (chờ duyệt, đã duyệt, đang mượn, lịch sử), chi tiết phiếu kèm lịch sử thao tác, đánh dấu phiếu quá hạn và số ngày trễ; hủy phiếu khi còn chờ duyệt hoặc đã duyệt | employee, manager |
| F06 | Duyệt phiếu: danh sách phiếu chờ duyệt của nhóm, duyệt kèm ghi chú hoặc từ chối kèm lý do | manager |
| F07 | Bàn giao: tìm phiếu cần giao (đã duyệt, tới ngày nhận), nhập hoặc quét mã tài sản để xác nhận đúng máy, chụp 1–3 ảnh tình trạng trước khi giao | it_staff |
| F08 | Nhận trả: nhập hoặc quét mã tài sản, chọn tình trạng (tốt, còn dùng được, hư hỏng), chụp 1–3 ảnh, bắt buộc mô tả khi hư hỏng; báo trả trễ | it_staff |
| F09 | Gia hạn một lần: chọn ngày trả mới (tối đa thêm 7 ngày), nhập lý do; chỉ hiện khi phiếu được gia hạn; xử lý khi trùng lịch người sau | employee, manager |
| F10 | Màn thông báo: danh sách, số chưa đọc trên tab, chạm vào thì mở đúng phiếu, đánh dấu đã đọc; gồm cả nhắc sắp đến hạn và quá hạn | Tất cả |
| F11 | Hồ sơ cá nhân: sửa tên, số điện thoại, ảnh đại diện | Tất cả |
| F12 | Giao diện sáng/tối, hiển thị đúng trên điện thoại nhiều kích thước | Tất cả |

### Advanced (MP-Advanced, cần để hoàn thành khóa)

| Mã | Chức năng |
|---|---|
| A01 | Quét mã QR trên thiết bị bằng camera: ở danh mục thì mở chi tiết máy (`GET /devices/by-code/:code`), ở bàn giao và nhận trả thì điền mã tài sản; xử lý khi từ chối quyền camera hoặc mã không thuộc thiết bị nào |
| A02 | Xem phiếu đang mượn và đã duyệt của mình khi mất mạng (dữ liệu tải lần trước, ghi rõ thời điểm cập nhật); thao tác cần mạng thì báo rõ thay vì treo |
| A03 | Xin mượn khi mạng chập chờn: tự gửi lại khi lỗi mạng hoặc 503, không tạo phiếu trùng (header `Idempotency-Key`) |
| A04 | Tự làm mới token khi gặp `401 TOKEN_EXPIRED` rồi gửi lại request; refresh thất bại thì về màn đăng nhập |
| A05 | Thông báo cục bộ khi có thông báo mới (hỏi `GET /notifications?since=` theo chu kỳ khi app đang mở) và nhắc trên máy trước hạn trả một ngày; chạm thông báo thì mở đúng phiếu (deep link) |
| A06 | Cập nhật lạc quan khi duyệt, từ chối, hủy phiếu; tự hoàn tác và báo lỗi khi API thất bại |
| A07 | Kho và thống kê cho IT: lọc thiết bị theo tình trạng, chuyển thiết bị sang bảo trì hoặc hoạt động lại (`PATCH /devices/:id`), màn thống kê (`GET /stats/summary`): số máy đang cho mượn, quá hạn, cần giao hôm nay, thiết bị được mượn nhiều nhất; nhắc trả phiếu quá hạn (`POST /loans/:id/remind`) |
| A08 | Hai ngôn ngữ Việt/Anh, gồm cả định dạng ngày theo ngôn ngữ |

## 3. Yêu cầu kỹ thuật

| Mức | Yêu cầu |
|---|---|
| Base | Expo SDK 59 (cùng bản với tutorial, không tự nâng lên SDK mới hơn), TypeScript strict, cài thư viện bằng `npx expo install` |
| Base | Expo Router (tab theo vai trò, stack, modal), deep link `gearlend://loans/<id>` mở đúng phiếu |
| Base | Lớp `api.ts` có kiểu cho mọi endpoint, xử lý lỗi tập trung theo dạng lỗi chung của API |
| Base | Token lưu trong SecureStore, không lưu mật khẩu; state dùng chung bằng Zustand |
| Base | Mỗi màn danh sách có trạng thái đang tải, lỗi (có nút thử lại) và rỗng |
| Base | Test bằng jest-expo và React Native Testing Library cho form xin mượn (kiểm tra khoảng ngày), lớp gọi API và một luồng điều hướng; CI chạy lint, typecheck, test trên mỗi pull request |
| Base | Bản cài thử bằng EAS Build (profile `preview`), cài được trên điện thoại thật, gọi API Trainer cấp |
| Advanced | TanStack Query cho dữ liệu từ server; SQLite hoặc bộ nhớ bền cho dữ liệu xem khi mất mạng |
| Advanced | Test đường lỗi: API trả 400/401/409/503 (chạy server với `API_FAIL_RATE`), mất mạng, từ chối quyền camera |
| Advanced | Tối ưu danh sách dài; đo kích thước bundle trước và sau khi thêm thư viện lớn |
| Advanced | Ba môi trường development, preview, production với biến môi trường riêng; EAS Update; Sentry bắt lỗi |

## 4. Bàn giao theo mốc

| Mốc | Nộp |
|---|---|
| Mốc 1 | Link GitHub Project: ticket ở Backlog theo issue template; spec trong `gearlend-mobile/document/` (phân tích yêu cầu, danh sách màn hình và route do bạn thiết kế, cấu trúc component và state, ánh xạ màn hình ↔ endpoint, các thay đổi backend dự kiến nếu có) |
| Mốc 2 | Pull request MVP: F01–F05, F07, F08 chạy end-to-end trên điện thoại |
| Mốc 3 | Pull request hoàn thiện Base và Advanced; báo tỉ lệ task đã xong so với Mốc 1 |
| Mốc 4 | Link bản cài EAS, checklist UAT và kết quả, chạy với API trên server Trainer |
