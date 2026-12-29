# Thiết kế giao diện OfficeFix

Đây là bộ thiết kế tham khảo cho app OfficeFix của Mock Project. Bạn được đổi bố cục, màu phụ, biểu tượng hay cách sắp xếp trong từng màn, nhưng phải giữ **luồng màn hình** (đi từ đâu tới đâu, mỗi vai trò thấy gì) và **các quy tắc UX** ở mục 4. Giảng viên chấm theo luồng và quy tắc, không chấm việc giống ảnh từng điểm ảnh.

Mọi dữ liệu trong ảnh lấy từ [seed.json](../../officefix/officefix-api/seed.json) của API: người dùng, phòng `OF-A-501`…, phiếu `SC-0001`…`SC-0008`. Phiếu `SC-0009` là phiếu mới báo trong luồng mẫu. Giờ trên ảnh là giờ Việt Nam, "bây giờ" là 09:41 ngày 22/12/2026, nên `SC-0002` và `SC-0003` đang quá hạn.

Mã nguồn HTML của các màn nằm ở [design/officefix/](../../../design/officefix/) và dùng chung [design system](../../../design-system/) với bài học TechBlog. Sửa HTML rồi chạy lại `design-system/render-screens.cjs` để xuất ảnh mới.

## 1. Tab theo vai trò

Sau khi đăng nhập, app đọc `user.role` và dựng thanh tab tương ứng. Cùng một màn danh sách phiếu, mỗi vai trò thấy một bộ lọc mặc định khác nhau.

| Vai trò | Tab 1 | Tab 2 | Tab 3 | Tab 4 |
|---|---|---|---|---|
| `employee` (nhân viên) | Phiếu của tôi | Thông báo | Tài khoản | |
| `technician` (kỹ thuật viên) | Việc của tôi | Thông báo | Tài khoản | |
| `admin` (Hành chính) | Hàng chờ | Thống kê | Thông báo | Tài khoản |

Tab Thông báo luôn có số chưa đọc. Nút "Báo sự cố" chỉ có ở vai trò nhân viên.

## 2. Sơ đồ route (Expo Router)

```
app/
├── _layout.tsx                 Stack gốc: đọc token trong SecureStore, chưa đăng nhập thì chuyển /login
├── login.tsx                   OF_01, OF_15
├── (tabs)/
│   ├── _layout.tsx             Tabs dựng theo role (bảng mục 1)
│   ├── index.tsx               Phiếu của tôi | Việc của tôi | Hàng chờ        OF_02, OF_03, OF_07, OF_09
│   ├── stats.tsx               Thống kê, chỉ admin (href: null với vai trò khác)  OF_17
│   ├── notifications.tsx       Thông báo                                       OF_10
│   └── account.tsx             Tài khoản                                       OF_11, OF_12
├── tickets/
│   ├── new.tsx                 Báo sự cố (modal)                               OF_04
│   ├── [id].tsx                Chi tiết phiếu, deep link officefix://tickets/<id>   OF_06, OF_07, OF_08
│   └── [id]/edit.tsx           Sửa phiếu khi còn "Mới" (modal)
├── locations.tsx               Chọn vị trí                                     OF_05
├── scan.tsx                    Quét mã QR (modal toàn màn)                     OF_13
└── account/edit.tsx            Sửa hồ sơ                                       OF_11
```

Các bottom sheet và hộp thoại (bộ lọc, chọn danh mục, giao việc, báo đã xử lý, đánh giá, mở lại, từ chối, hủy phiếu, đăng xuất, chọn giao diện) là component nằm trong màn, không phải route riêng.

## 3. Màn hình, chức năng và endpoint

| Ảnh | Màn | Chức năng | Endpoint chính |
|---|---|---|---|
| OF_01 | Đăng nhập | F01 | `POST /auth/login` |
| OF_02 | Phiếu của tôi, bộ lọc, làm mới, tải thêm | F02 | `GET /tickets?status=&categoryId=&priority=&q=&sort=&page=` |
| OF_03 | Đang tải, lỗi, rỗng | F02, yêu cầu kỹ thuật Base | `GET /tickets` |
| OF_04 | Form báo sự cố, ảnh, lỗi từ API | F04 | `POST /uploads`, `POST /tickets` |
| OF_05 | Chọn danh mục, chọn vị trí, gửi xong | F04, F05 | `GET /categories`, `GET /locations` |
| OF_06 | Chi tiết phiếu, lịch sử, bình luận, hủy phiếu | F03, F05, F08 | `GET /tickets/:id`, `GET`/`POST /tickets/:id/comments`, `POST /tickets/:id/status` (`cancelled`) |
| OF_07 | Việc của tôi, nhận xử lý, báo đã xử lý | F06 | `GET /tickets`, `POST /tickets/:id/status` (`in_progress`, `resolved` + `note`) |
| OF_08 | Xác nhận đóng kèm sao, mở lại kèm lý do | F07 | `POST /tickets/:id/status` (`closed` + `rating`, `in_progress` + `note`) |
| OF_09 | Hàng chờ, giao việc, từ chối | F09 | `GET /users?role=technician`, `POST /tickets/:id/assign`, `POST /tickets/:id/status` (`rejected` + `note`) |
| OF_10 | Thông báo | F10 | `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all` |
| OF_11 | Tài khoản, sửa hồ sơ, đăng xuất | F11, F01 | `GET`/`PATCH /me`, `POST /uploads`, `POST /auth/logout` |
| OF_12 | Chế độ tối, chọn giao diện | F12 | — |
| OF_13 | Quét mã QR, từ chối quyền camera | A01 | `GET /locations/by-code/:code` |
| OF_14 | Mất mạng, hàng đợi phiếu | A02, A03 | `POST /tickets` + `Idempotency-Key` |
| OF_15 | Hết phiên, cập nhật lạc quan và hoàn tác | A04, A06 | `POST /auth/refresh`, `POST /tickets/:id/status` |
| OF_16 | Thông báo cục bộ, deep link | A05 | `GET /notifications?since=` |
| OF_17 | Thống kê | A07 | `GET /stats/summary` |
| OF_18 | Tiếng Anh | A08 | — |

## 4. Quy tắc UX phải giữ

1. **Vùng chạm từ 44×44 trở lên** cho mọi nút, ô nhập, chip, hàng danh sách, sao đánh giá. Icon nhỏ thì vẫn bọc trong vùng chạm 44.
2. **Trạng thái luôn có chữ đi kèm màu.** Nhãn trạng thái dùng đúng tên trong tài liệu API: Mới, Đã giao, Đang xử lý, Đã xử lý, Đã đóng, Từ chối, Đã hủy. Quá hạn có cả viền đỏ lẫn chữ "Quá hạn N ngày". Mức ưu tiên: Thấp, Trung bình, Cao, Khẩn cấp.
3. **Mỗi màn có một hành động chính rõ ràng:** nút nền màu thương hiệu, thường dính đáy màn. Hành động phụ là nút viền.
4. **Thao tác phá hủy phải hỏi lại** (hủy phiếu, từ chối phiếu, đăng xuất): hộp thoại ghi rõ hậu quả, nút an toàn bên trái, nút đỏ bên phải ghi đúng tên hành động.
5. **Ghi chú bắt buộc ở đúng chỗ API bắt buộc:** báo đã xử lý, từ chối, mở lại. Để trống thì báo lỗi dưới ô, không âm thầm khóa nút.
6. **Lỗi gắn với trường nào hiện dưới trường đó.** Lỗi 400 có `fields` thì mỗi mục hiện dưới ô tương ứng, `message` lên băng đỏ phía trên. Dữ liệu đã nhập giữ nguyên.
7. **Mọi danh sách có ba trạng thái:** đang tải (khung xương), lỗi (có nút Thử lại), rỗng (nói vì sao rỗng và việc nên làm tiếp).
8. **Không mất dữ liệu khi mạng chập chờn:** báo sự cố lúc mất mạng thì phiếu vào hàng đợi, có nhãn "Chờ gửi"; đổi trạng thái thất bại thì hoàn tác và nói rõ.
9. **Mật khẩu luôn che** (••••••••), app chỉ lưu token trong SecureStore.
10. **Chữ không đặt chiều rộng cứng,** để đổi sang tiếng Anh hay cỡ chữ lớn vẫn không bị cắt.

## 5. Màu và token OfficeFix

OfficeFix dùng chung cấu trúc token với TechBlog trong [design-system/tokens.css](../../../design-system/tokens.css), chỉ đổi màu thương hiệu bằng `data-brand="officefix"`. Khi làm app, chép các giá trị này vào `src/theme/theme.ts` như Bài 3.

| Token | Sáng | Tối | Dùng cho |
|---|---|---|---|
| `primary` | `#0f766e` | `#2dd4bf` | Nút chính, tab đang chọn, chip đã chọn |
| `header` | `#134e4a` | `#042f2e` | Thanh đầu trang |
| `tagBg` / `tagText` | `#ccfbf1` / `#115e59` | `#134e4a` / `#99f6e4` | Nhãn phụ, bình luận của mình |
| `danger` | `#dc2626` | `#f87171` | Lỗi, quá hạn, nút phá hủy |

Nhãn trạng thái dùng cặp nền/chữ `--st-*-bg` / `--st-*-fg` (ví dụ Mới `#e0f2fe` / `#075985`, Đang xử lý `#fef3c7` / `#92400e`); chế độ tối có bộ giá trị riêng trong cùng file. Mức ưu tiên dùng `--pr-low`, `--pr-medium`, `--pr-high`, `--pr-urgent`.

## 6. Các màn hình

### OF_01 Đăng nhập (F01)

![Đăng nhập: bình thường, lỗi theo trường, sai mật khẩu](OF_01-dang-nhap.png)

Lỗi định dạng hiện ngay dưới ô; sai email hoặc mật khẩu hiện chung một băng đỏ, không nói rõ sai cái nào.

### OF_02 Phiếu của tôi (F02)

![Danh sách phiếu của nhân viên, sheet bộ lọc, làm mới và tải thêm](OF_02-phieu-cua-toi.png)

Tìm, lọc nhanh bằng chip, lọc đầy đủ trong sheet; phiếu quá hạn có viền và chữ đỏ.

### OF_03 Đang tải, lỗi, rỗng

![Ba trạng thái của màn danh sách](OF_03-trang-thai-danh-sach.png)

Dùng chung cho mọi màn danh sách của cả ba vai trò.

### OF_04 Báo sự cố (F04)

![Form báo sự cố, thêm ảnh, lỗi từ API](OF_04-bao-su-co.png)

Ảnh tải lên ngay khi chọn, tối đa 3 ảnh; lỗi `fields` của API gắn đúng ô.

### OF_05 Chọn danh mục, vị trí và gửi xong

![Sheet danh mục, màn chọn vị trí, chi tiết phiếu vừa gửi](OF_05-chon-danh-muc-vi-tri-gui-xong.png)

Danh mục ghi kèm thời hạn xử lý; vị trí gom theo tầng, quét QR đặt đầu danh sách.

### OF_06 Chi tiết phiếu (F03, F05, F08)

![Thông tin phiếu, lịch sử và bình luận, hộp thoại hủy phiếu](OF_06-chi-tiet-phieu.png)

Lịch sử mới nhất ở trên, ghi chú hiện nguyên văn; ô bình luận dính đáy.

### OF_07 Kỹ thuật viên xử lý phiếu (F06)

![Việc của tôi, chi tiết phiếu được giao, sheet báo đã xử lý](OF_07-ky-thuat-vien-xu-ly.png)

Danh sách chia theo bước; mỗi trạng thái chỉ một nút chính.

### OF_08 Xác nhận đóng hoặc mở lại (F07)

![Phiếu đã xử lý, đánh giá sao, mở lại kèm lý do](OF_08-xac-nhan-dong-hoac-mo-lai.png)

Ghi chú của kỹ thuật viên đặt đầu màn để người báo quyết định.

### OF_09 Hàng chờ của admin (F09)

![Hàng chờ, sheet giao việc, hộp thoại từ chối](OF_09-admin-hang-cho-giao-tu-choi.png)

Sheet giao việc hiện số việc đang làm của từng kỹ thuật viên (`openTickets`).

### OF_10 Thông báo (F10)

![Thông báo của admin và của nhân viên](OF_10-thong-bao.png)

Dòng chưa đọc có nền nhạt và chấm tròn; chạm vào thì đánh dấu đã đọc và mở phiếu.

### OF_11 Tài khoản (F11)

![Tài khoản, sửa hồ sơ, xác nhận đăng xuất](OF_11-tai-khoan-ho-so.png)

Email do Hành chính quản lý nên chỉ đọc; đăng xuất luôn hỏi lại.

### OF_12 Chế độ tối (F12)

![Danh sách, chi tiết và sheet chọn giao diện ở chế độ tối](OF_12-che-do-toi.png)

Cùng component, chỉ đổi token; mặc định theo cài đặt của máy.

### OF_13 Quét mã QR (A01)

![Đang quét, quét được phòng, từ chối quyền camera](OF_13-quet-ma-qr.png)

Mã không có trong hệ thống thì báo và quét tiếp; từ chối quyền vẫn có lối chọn tay.

### OF_14 Mất mạng (A02, A03)

![Danh sách khi mất mạng có phiếu chờ gửi, có mạng lại thì tự gửi](OF_14-mat-mang-hang-doi.png)

Mỗi phiếu chờ gửi giữ một `Idempotency-Key` nên gửi lại không tạo trùng.

### OF_15 Hết phiên và hoàn tác (A04, A06)

![Đăng nhập lại khi hết phiên, cập nhật lạc quan, hoàn tác khi API lỗi](OF_15-het-phien-va-hoan-tac.png)

Làm mới token chạy ngầm; chỉ khi thất bại mới về màn đăng nhập.

### OF_16 Thông báo cục bộ (A05)

![Thông báo hệ điều hành khi app đang mở](OF_16-thong-bao-cuc-bo.png)

Chạm thông báo mở thẳng phiếu qua deep link `officefix://tickets/4`.

### OF_17 Thống kê (A07)

![Màn thống kê của admin](OF_17-thong-ke-admin.png)

Bốn con số chính và thanh ngang tự vẽ, không cần thư viện biểu đồ.

### OF_18 Hai ngôn ngữ (A08)

![Cùng một màn bằng tiếng Việt và tiếng Anh](OF_18-tieng-anh.png)

Chỉ dịch chữ của app; dữ liệu từ server giữ nguyên.
