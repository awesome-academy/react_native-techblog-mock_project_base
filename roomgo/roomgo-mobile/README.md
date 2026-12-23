# RoomGo Mobile

App React Native của Mock Project **RoomGo: đặt phòng họp và check-in bằng QR**. Thư mục này ban đầu chỉ có README; bạn tự phân tích, thiết kế và khởi tạo dự án theo hướng dẫn bên dưới.

- Đề bài, yêu cầu Base/Advanced và bàn giao theo mốc: [../README.md](../README.md)
- Tài liệu API và quy tắc nghiệp vụ: [../roomgo-api/docs/api.md](../roomgo-api/docs/api.md)
- Đề không kèm thiết kế màn hình: bạn tự thiết kế và ghi vào spec ở Mốc 1.

## 1. Chạy backend trên máy

```bash
cd ../roomgo-api
npm start            # không cần npm install
```

Tài khoản mẫu, mã QR của các phòng và cách đổi độ trễ, tỉ lệ lỗi, thời hạn token: xem [../roomgo-api/README.md](../roomgo-api/README.md). Khi làm check-in, chạy `npm run start:test` để dùng `POST /__clock` đặt giờ giả, khỏi phải chờ tới giờ họp.

## 2. Khởi tạo dự án Expo vào thư mục này

`create-expo-app` chỉ khởi tạo vào thư mục trống, nên tạm chuyển README này ra ngoài rồi đưa lại:

```bash
cd roomgo-mobile
mv README.md ../README.roomgo-mobile.md
npx create-expo-app@latest . --template blank-typescript@sdk-59   # giữ đúng Expo SDK 59
mv ../README.roomgo-mobile.md README.md
npx expo install expo-router expo-secure-store expo-camera   # và các thư viện khác khi cần; luôn dùng npx expo install
```

Trên Windows (PowerShell) dùng `Move-Item` thay cho `mv`.

Sau đó:

1. Tạo file `.env.local` (không commit) với địa chỉ API theo nơi chạy app:

   ```bash
   EXPO_PUBLIC_API_URL=http://192.168.1.10:4000/api/v1   # điện thoại thật: IP LAN của máy tính
   # EXPO_PUBLIC_API_URL=http://10.0.2.2:4000/api/v1     # máy ảo Android
   ```

   Thêm file `.env.example` có cùng tên biến (không có giá trị thật) để người khác biết cần cấu hình gì.

2. Bật TypeScript strict trong `tsconfig.json`, thêm script `lint`, `typecheck`, `test` vào `package.json`.
3. Khai báo `scheme: "roomgo"` trong `app.json` để deep link `roomgo://bookings/<id>` hoạt động.
4. Chạy `npx expo start`, mở bằng Expo Go hoặc máy ảo, gọi thử `GET /health`. Expo Go trên App Store/Google Play chỉ chạy SDK mới nhất; khi kho đã lên SDK mới hơn, điện thoại Android và máy ảo cài Expo Go bản SDK 59 tại expo.dev/go (máy ảo thì `npx expo start` tự cài), iPhone thật dùng máy ảo Android hoặc development build.
5. Commit đầu tiên, mở pull request khởi tạo.

## 3. Quy ước làm việc

- Spec viết trước khi sinh code, đặt trong `document/` theo quy chuẩn thư mục spec GitHub của Sun*. Spec là đầu vào cho AI ở mọi mốc.
- Mỗi task một nhánh, một pull request; tên nhánh và commit theo git-flow của công ty. Mô tả pull request ghi rõ phần nào AI sinh ra và bạn đã kiểm tra những gì.
- Pull request chỉ gửi Trainer review khi CI (lint, typecheck, test) xanh.
- Không commit `.env.local`, token, khóa bí mật. Biến `EXPO_PUBLIC_*` nằm trong bản cài nên không đặt khóa bí mật vào đó.
- Được sửa hoặc mở rộng backend `roomgo-api` khi thiết kế cần: pull request riêng, có test, cập nhật `docs/api.md`. Lỗi API thì báo Trainer.

## 4. Cấu trúc gợi ý

```
document/            spec, phân tích yêu cầu, thiết kế màn hình, ánh xạ màn hình ↔ API
src/app/             route của Expo Router
src/components/      component dùng chung
src/features/        theo chức năng: auth, rooms, bookings, check-in, notifications, admin, profile
src/lib/api.ts       lớp gọi API có kiểu và xử lý lỗi
src/lib/time.ts      chuyển đổi giờ Việt Nam ↔ ISO UTC
src/store/           store Zustand
src/theme/           màu, khoảng cách, chế độ sáng/tối
__tests__/ hoặc *.test.tsx
```

Cấu trúc này chỉ là gợi ý; ghi lại lựa chọn của bạn trong spec ở Mốc 1.
