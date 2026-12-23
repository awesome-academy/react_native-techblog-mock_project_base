# Mock Project React Native

Giai đoạn thực hành tổng hợp của chương trình tech stack React Native. Mỗi học viên làm **một đề** (tự chọn hoặc theo đề Trainer giao): một app di động React Native hoàn chỉnh, gọi backend có sẵn, đi từ phân tích yêu cầu tới bản cài thử, bàn giao theo 4 mốc.

| Đề | Nghiệp vụ | Vai trò | Thư mục |
|---|---|---|---|
| OfficeFix | Báo và xử lý sự cố văn phòng | `employee`, `technician`, `admin` | [officefix/](officefix/README.md) |
| RoomGo | Đặt phòng họp, check-in bằng QR | `employee`, `room_admin` | [roomgo/](roomgo/README.md) |
| LunchHub | Đặt suất ăn trưa văn phòng | `employee`, `kitchen`, `admin` | [lunchhub/](lunchhub/README.md) |
| GearLend | Mượn và trả thiết bị nội bộ | `employee`, `manager`, `it_staff` | [gearlend/](gearlend/README.md) |

Tóm tắt cả 4 đề trong một file: [danh-sach-de-mock-project.md](danh-sach-de-mock-project.md).

## Cấu trúc mỗi đề

Mỗi đề nằm trong một thư mục riêng, cùng một cách sắp xếp:

```text
<đề>/
├─ README.md        đề bài: bối cảnh, chức năng Base/Advanced, yêu cầu kỹ thuật, bàn giao theo mốc
├─ <đề>-api/        backend Trainer cấp sẵn: server, tài liệu API (docs/api.md), dữ liệu mẫu, test, Docker
└─ <đề>-mobile/     app của học viên; ban đầu chỉ có README hướng dẫn khởi tạo
```

## Quy định chung

- Đề **chỉ có yêu cầu và backend**, không kèm thiết kế màn hình. Bạn tự phân tích, tự thiết kế màn hình, điều hướng và luồng, ghi vào spec ở Mốc 1.
- Backend là điểm xuất phát. Thiết kế cần thêm dữ liệu hay endpoint thì được sửa hoặc mở rộng `<đề>-api`: ghi thay đổi vào `docs/api.md`, làm trong pull request riêng và có test. Thấy lỗi API thì báo Trainer.
- Phiên bản dùng chung với tutorial: **Expo SDK 59** (React Native 0.89), **Node.js 24 LTS**. Tạo dự án bằng `npx create-expo-app@latest . --template blank-typescript@sdk-59`, cài thư viện bằng `npx expo install`, không tự nâng SDK.

## Chạy backend

Backend chỉ dùng module có sẵn của Node.js, không cần `npm install`:

```bash
cd <đề>/<đề>-api
npm start      # OfficeFix, RoomGo, LunchHub: cổng 4000; GearLend: cổng 4100
npm test
```

Tài khoản mẫu, biến môi trường (độ trễ, tỉ lệ lỗi, thời hạn token) và cách chạy bằng Docker cho server Mốc 4 nằm trong `README.md` của từng backend.
