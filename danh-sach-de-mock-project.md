# Mock Project React Native: Danh sách đề

Chọn một đề trong danh sách (hoặc làm đề Trainer giao). Cả 4 đề cùng một khung: app di động React Native gọi backend Trainer cấp sẵn, nhiều vai trò, có yêu cầu Base (bắt buộc) và Advanced (cần để hoàn thành khóa), bàn giao theo 4 mốc.

Đề **chỉ có yêu cầu**, không kèm thiết kế màn hình. Bạn tự phân tích yêu cầu, tự thiết kế màn hình, điều hướng và luồng, ghi lại trong spec ở Mốc 1.

Backend Trainer cấp là điểm xuất phát. Nếu thiết kế của bạn cần thêm dữ liệu hoặc endpoint, bạn được sửa hoặc mở rộng backend của đề, với điều kiện: ghi thay đổi vào `docs/api.md` của backend, làm trong pull request riêng và có test cho phần thêm. Thấy lỗi API thì báo Trainer.

## 1. Tổng quan các đề

<!-- widths: 1500,2500,2300,3300 -->
| Đề | Nghiệp vụ | Vai trò | Điểm khó riêng của đề |
|---|---|---|---|
| OfficeFix | Báo và xử lý sự cố văn phòng | `employee`, `technician`, `admin` | Chụp ảnh, quét QR vị trí, hàng đợi offline |
| RoomGo | Đặt phòng họp, check-in bằng QR | `employee`, `room_admin` | Lịch theo ngày/tuần, khung giờ check-in, đặt lặp hằng tuần, nhắc giờ họp |
| LunchHub | Đặt suất ăn trưa văn phòng | `employee`, `kitchen`, `admin` | Giờ chốt, hạn mức tháng, mã QR nhận suất, nhắc trước giờ chốt |
| GearLend | Mượn và trả thiết bị nội bộ | `employee`, `manager`, `it_staff` | Trùng lịch theo khoảng ngày, quét QR tài sản, ảnh tình trạng máy, quá hạn |

Cả 4 đề nằm trong repo [react_native-techblog-mock_project_base](https://github.com/awesome-academy/react_native-techblog-mock_project_base), mỗi đề một thư mục (`officefix/`, `roomgo/`, `lunchhub/`, `gearlend/`) gồm `README.md` (đề đầy đủ) và:

- Thư mục `<đề>-api`: backend chạy bằng `npm start` (không cần cài thêm thư viện), tài liệu API `docs/api.md`, dữ liệu mẫu, tài khoản mẫu, test, Docker để chạy trên server ở Mốc 4.
- Thư mục `<đề>-mobile`: ban đầu chỉ có README hướng dẫn khởi tạo dự án Expo và quy ước làm việc.

## 2. Yêu cầu chung cho mọi đề

#### Yêu cầu kỹ thuật

<!-- widths: 1300,8300 -->
| Mức | Yêu cầu |
|---|---|
| Base | Expo SDK 59 (cùng bản với tutorial, không tự nâng lên SDK mới hơn), TypeScript strict, cài thư viện bằng `npx expo install` |
| Base | Expo Router (tab theo vai trò, stack, modal), deep link theo đề (ví dụ `officefix://tickets/<id>`) mở đúng màn chi tiết |
| Base | Lớp `api.ts` có kiểu cho mọi endpoint, xử lý lỗi tập trung theo dạng lỗi chung của API |
| Base | Token lưu trong SecureStore, không lưu mật khẩu; state dùng chung bằng Zustand |
| Base | Mỗi màn danh sách có trạng thái đang tải, lỗi (có nút thử lại) và rỗng |
| Base | Test bằng jest-expo và React Native Testing Library cho form nhập chính của đề (ví dụ form báo sự cố của OfficeFix), lớp gọi API và một luồng điều hướng; CI chạy lint, typecheck, test trên mỗi pull request |
| Base | Bản cài thử bằng EAS Build (profile `preview`), cài được trên điện thoại thật, gọi API Trainer cấp |
| Advanced | TanStack Query cho dữ liệu từ server; SQLite hoặc bộ nhớ bền cho hàng đợi offline |
| Advanced | Test đường lỗi: API trả 400/401/409/503 (chạy server với `API_FAIL_RATE`), mất mạng, từ chối quyền camera |
| Advanced | Tối ưu danh sách dài; đo kích thước bundle trước và sau khi thêm thư viện lớn |
| Advanced | Ba môi trường development, preview, production với biến môi trường riêng; EAS Update; Sentry bắt lỗi |

#### Bàn giao theo mốc

<!-- widths: 1300,8300 -->
| Mốc | Nộp |
|---|---|
| Mốc 1 | Link GitHub Project: ticket ở Backlog theo issue template; spec trong `<đề>-mobile/document/` (màn hình, route, cấu trúc component và state, ánh xạ màn hình ↔ endpoint) |
| Mốc 2 | Pull request MVP: các chức năng ghi ở mục MVP của từng đề, chạy end-to-end trên điện thoại |
| Mốc 3 | Pull request hoàn thiện Base và Advanced; báo tỉ lệ task đã xong so với Mốc 1 |
| Mốc 4 | Link bản cài EAS, checklist UAT và kết quả, chạy với API trên server Trainer |

## 3. Đề OfficeFix: Báo và xử lý sự cố văn phòng

#### Bối cảnh

Văn phòng hai tầng (Tòa A, tầng 5 và 6) hay gặp sự cố nhỏ: đèn hỏng, mạng chập chờn, điều hòa không mát, vòi nước rò. Hiện nhân viên báo qua chat, Hành chính dễ sót việc và không biết việc nào quá hạn. OfficeFix gom việc báo và xử lý sự cố về một app:

- **Nhân viên** (`employee`) chụp ảnh, quét mã QR dán ở phòng để chọn đúng vị trí, gửi phiếu sự cố và theo dõi tới khi xong.
- **Kỹ thuật viên** (`technician`) nhận phiếu được giao, cập nhật tiến độ, trao đổi với người báo.
- **Quản trị** (`admin`, bộ phận Hành chính) duyệt phiếu mới, giao cho kỹ thuật viên, từ chối phiếu không thuộc phạm vi, xem thống kê.

Luồng trạng thái, quyền của từng vai trò và mọi endpoint nằm trong tài liệu API.

#### Base (bắt buộc)

<!-- widths: 900,6900,1800 -->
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

#### Advanced (MP-Advanced, cần để hoàn thành khóa)

<!-- widths: 900,8700 -->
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

**MVP ở Mốc 2:** F01–F04, F06, F07. **Deep link:** `officefix://tickets/<id>`. **Backend:** thư mục `officefix-api`, tài liệu API ở `officefix-api/docs/api.md`.

## 4. Đề RoomGo: Đặt phòng họp, check-in bằng QR

#### Bối cảnh

Văn phòng ba tầng (tầng 5, 6, 7) có 7 phòng họp, từ buồng gọi điện 2 chỗ tới hội trường 30 chỗ. Hiện nhân viên giữ phòng bằng một bảng tính dùng chung: hay trùng lịch, nhiều người giữ phòng rồi không đến khiến phòng bỏ trống cả buổi, Hành chính không biết phòng nào đang hỏng hay đang bảo trì. RoomGo đưa việc đặt và dùng phòng họp về một app:

- **Nhân viên** (`employee`) tìm phòng trống theo giờ, số người và thiết bị; đặt phòng, mời đồng nghiệp; tới giờ họp thì quét mã QR dán ở cửa phòng để check-in. Không check-in trong 15 phút đầu thì phòng tự được trả cho người khác.
- **Hành chính** (`room_admin`) duyệt lịch ở các phòng cần duyệt (hội trường, phòng ban giám đốc), đặt lịch bảo trì phòng, hủy lịch khi cần và xem thống kê sử dụng phòng, tỉ lệ đặt mà không đến.

Hành chính cũng là nhân viên văn phòng nên vẫn đặt phòng, check-in như mọi người. Quy tắc nghiệp vụ (giờ làm việc, khung check-in, sức chứa, trùng lịch), luồng trạng thái lịch, quyền của từng vai trò và mọi endpoint nằm trong tài liệu API.


#### Base (bắt buộc)

<!-- widths: 900,6900,1800 -->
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

#### Advanced (MP-Advanced, cần để hoàn thành khóa)

<!-- widths: 900,8700 -->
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

**MVP ở Mốc 2:** F01–F04, F06, F07. **Deep link:** `roomgo://bookings/<id>`. **Backend:** thư mục `roomgo-api`, tài liệu API ở `roomgo-api/docs/api.md`.

## 5. Đề LunchHub: Đặt suất ăn trưa văn phòng

#### Bối cảnh

Công ty có khoảng 150 người, ăn trưa do một bếp bên ngoài nấu và mang tới. Hiện Hành chính gửi thực đơn qua chat, nhân viên đăng ký bằng bảng tính trước 10 giờ sáng. Bếp không biết chính xác mỗi món cần bao nhiêu suất, người đăng ký muộn vẫn được ghi thêm, cuối tháng Hành chính đối chiếu số suất bằng tay và hay lệch. LunchHub gom việc này về một app:

- **Nhân viên** (`employee`) xem thực đơn theo ngày, đặt một suất mỗi ngày trước giờ chốt, đổi món hoặc hủy khi chưa tới giờ chốt, đưa mã QR cho bếp khi nhận suất, đánh giá món sau khi ăn. Mỗi người có số suất công ty trả mỗi tháng; hết thì không đặt được nữa. App không có thanh toán.
- **Bếp** (`kitchen`, nhân viên của nhà cung cấp suất ăn) xem số suất cần nấu theo từng món kèm ghi chú, báo suất đã sẵn sàng, quét mã QR để giao suất đúng người.
- **Quản trị** (`admin`, bộ phận Hành chính) quản lý danh sách món, soạn thực đơn từng ngày với số suất tối đa cho mỗi món, công bố thực đơn, xem thống kê theo tháng.

Quy tắc nghiệp vụ (giờ chốt, một suất mỗi ngày, hết suất, hạn mức tháng, nhận suất bằng QR), luồng trạng thái suất đặt, quyền của từng vai trò và mọi endpoint nằm trong tài liệu API.


#### Base (bắt buộc)

<!-- widths: 900,6900,1800 -->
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

#### Advanced (MP-Advanced, cần để hoàn thành khóa)

<!-- widths: 900,8700 -->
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

**MVP ở Mốc 2:** F01, F02, F04, F06, F08. **Deep link:** `lunchhub://orders/<id>`. **Backend:** thư mục `lunchhub-api`, tài liệu API ở `lunchhub-api/docs/api.md`.

## 6. Đề GearLend: Mượn và trả thiết bị nội bộ

#### Bối cảnh

Công ty có khoảng 200 nhân viên, bộ phận IT giữ một kho thiết bị dùng chung: laptop dự phòng, màn hình rời, máy chiếu cho phòng họp và điện thoại để test app. Hiện mọi người xin mượn qua chat, IT ghi vào bảng tính. Hay xảy ra cảnh hai người cùng hẹn một máy trong cùng mấy ngày, máy mượn quá hạn không ai nhắc, lúc trả không ai biết máy hỏng từ khi nào. GearLend gom việc mượn và trả về một app:

- **Nhân viên** (`employee`) tìm thiết bị còn trống theo khoảng ngày, xin mượn, theo dõi phiếu, xin gia hạn một lần khi cần, xem lịch sử mượn của mình.
- **Trưởng nhóm** (`manager`) duyệt hoặc từ chối phiếu của thành viên trong nhóm. Trưởng nhóm cũng mượn được; phiếu tự xin được duyệt luôn.
- **Nhân viên IT** (`it_staff`) bàn giao máy bằng cách quét mã QR dán trên máy và chụp ảnh tình trạng, nhận lại máy (quét mã, ghi tình trạng, mô tả hư hỏng), nhắc người trả trễ, quản lý kho và xem thống kê.

Mỗi thiết bị có mã tài sản (`assetCode`, ví dụ `GL-LAP-001`) in thành mã QR dán trên máy. Luồng trạng thái phiếu, quyền của từng vai trò, quy tắc nghiệp vụ (số ngày mượn tối đa, trùng lịch, giới hạn số phiếu, điều kiện gia hạn) và mọi endpoint nằm trong tài liệu API.


#### Base (bắt buộc)

<!-- widths: 900,6900,1800 -->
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

#### Advanced (MP-Advanced, cần để hoàn thành khóa)

<!-- widths: 900,8700 -->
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

**MVP ở Mốc 2:** F01–F05, F07, F08. **Deep link:** `gearlend://loans/<id>`. **Backend:** thư mục `gearlend-api`, tài liệu API ở `gearlend-api/docs/api.md`.