# GearLend Mobile

App React Native của Mock Project **GearLend: mượn và trả thiết bị nội bộ**. Thư mục này ban đầu chỉ có README; bạn tự phân tích, thiết kế màn hình và khởi tạo dự án theo hướng dẫn bên dưới.

- Đề bài, yêu cầu Base/Advanced và bàn giao theo mốc: [../README.md](../README.md)
- Tài liệu API (vai trò, luồng trạng thái, quy tắc nghiệp vụ, endpoint): [../gearlend-api/docs/api.md](../gearlend-api/docs/api.md)

Đề không kèm thiết kế UI/UX: danh sách màn hình, điều hướng và bố cục là phần bạn tự làm và trình bày trong spec ở Mốc 1.

## 1. Chạy backend trên máy

```bash
cd ../gearlend-api
npm start            # không cần npm install; API ở http://localhost:4100/api/v1
```

Tài khoản mẫu theo từng vai trò và cách đổi độ trễ, tỉ lệ lỗi, thời hạn token: xem [../gearlend-api/README.md](../gearlend-api/README.md). Để thử quét QR, tạo mã QR từ các mã tài sản (`GL-LAP-001`, `GL-PHN-003`…) bằng một trang tạo QR bất kỳ.

## 2. Khởi tạo dự án Expo vào thư mục này

`create-expo-app` chỉ khởi tạo vào thư mục trống, nên tạm chuyển README này ra ngoài rồi đưa lại:

```bash
cd gearlend-mobile
mv README.md ../README.gearlend-mobile.md
npx create-expo-app@latest . --template blank-typescript@sdk-59   # giữ đúng Expo SDK 59
mv ../README.gearlend-mobile.md README.md
npx expo install expo-router expo-secure-store   # và các thư viện khác khi cần; luôn dùng npx expo install
```

Trên Windows (PowerShell) dùng `Move-Item` thay cho `mv`.

Sau đó:

1. Tạo file `.env.local` (không commit) với địa chỉ API theo nơi chạy app:

   ```bash
   EXPO_PUBLIC_API_URL=http://192.168.1.10:4100/api/v1   # điện thoại thật: IP LAN của máy tính
   # EXPO_PUBLIC_API_URL=http://10.0.2.2:4100/api/v1     # máy ảo Android
   ```

   Thêm file `.env.example` có cùng tên biến (không có giá trị thật) để người khác biết cần cấu hình gì.

2. Đặt `scheme` là `gearlend` trong `app.json` để deep link `gearlend://loans/<id>` mở được app.
3. Bật TypeScript strict trong `tsconfig.json`, thêm script `lint`, `typecheck`, `test` vào `package.json`.
4. Chạy `npx expo start`, mở bằng Expo Go hoặc máy ảo, gọi thử `GET /health`. Expo Go trên App Store/Google Play chỉ chạy SDK mới nhất; khi kho đã lên SDK mới hơn, điện thoại Android và máy ảo cài Expo Go bản SDK 59 tại expo.dev/go (máy ảo thì `npx expo start` tự cài), iPhone thật dùng máy ảo Android hoặc development build.
5. Commit đầu tiên, mở pull request khởi tạo.

## 3. Quy ước làm việc

- Spec viết trước khi sinh code, đặt trong `document/` theo quy chuẩn thư mục spec GitHub của Sun*. Spec là đầu vào cho AI ở mọi mốc.
- Mỗi task một nhánh, một pull request; tên nhánh và commit theo git-flow của công ty. Mô tả pull request ghi rõ phần nào AI sinh ra và bạn đã kiểm tra những gì.
- Pull request chỉ gửi Trainer review khi CI (lint, typecheck, test) xanh.
- Không commit `.env.local`, token, khóa bí mật. Biến `EXPO_PUBLIC_*` nằm trong bản cài nên không đặt khóa bí mật vào đó.
- So ngày mượn, ngày trả theo `today` mà `GET /health` trả về, không theo đồng hồ điện thoại.
- Được sửa hoặc mở rộng backend `gearlend-api` khi thiết kế cần: pull request riêng, có test, cập nhật `docs/api.md`. Lỗi API thì báo Trainer.

## 4. Cấu trúc gợi ý

```
document/            spec: phân tích yêu cầu, màn hình, route, ánh xạ màn hình ↔ API
src/app/             route của Expo Router
src/components/      component dùng chung
src/features/        theo chức năng: auth, devices, loans, approvals, handover, notifications, profile
src/lib/api.ts       lớp gọi API có kiểu và xử lý lỗi
src/store/           store Zustand
src/theme/           màu, khoảng cách, chế độ sáng/tối
__tests__/ hoặc *.test.tsx
```

Cấu trúc này chỉ là gợi ý; ghi lại lựa chọn của bạn trong spec ở Mốc 1.
