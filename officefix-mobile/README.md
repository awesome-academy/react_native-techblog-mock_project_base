# OfficeFix Mobile

App React Native của Mock Project **OfficeFix: báo và xử lý sự cố văn phòng**. Thư mục này ban đầu chỉ có README; bạn tự khởi tạo dự án theo hướng dẫn bên dưới.

- Đề bài, yêu cầu Base/Advanced và bàn giao theo mốc: [../README.md](../README.md)
- Tài liệu API: [../officefix-api/docs/api.md](../officefix-api/docs/api.md)
- Thiết kế UI/UX tham khảo: [../design/officefix/README.md](../design/officefix/README.md)

## 1. Chạy backend trên máy

```bash
cd ../officefix-api
npm start            # không cần npm install
```

Tài khoản mẫu và cách đổi độ trễ, tỉ lệ lỗi, thời hạn token: xem [../officefix-api/README.md](../officefix-api/README.md).

## 2. Khởi tạo dự án Expo vào thư mục này

`create-expo-app` chỉ khởi tạo vào thư mục trống, nên tạm chuyển README này ra ngoài rồi đưa lại:

```bash
cd officefix-mobile
mv README.md ../README.officefix-mobile.md
npx create-expo-app@latest . --template blank-typescript@sdk-59   # giữ đúng Expo SDK 59
mv ../README.officefix-mobile.md README.md
npx expo install expo-router expo-secure-store   # và các thư viện khác khi cần; luôn dùng npx expo install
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
3. Chạy `npx expo start`, mở bằng Expo Go hoặc máy ảo, gọi thử `GET /health`. Expo Go trên App Store/Google Play chỉ chạy SDK mới nhất; khi kho đã lên SDK mới hơn, điện thoại Android và máy ảo cài Expo Go bản SDK 59 tại expo.dev/go (máy ảo thì `npx expo start` tự cài), iPhone thật dùng máy ảo Android hoặc development build.
4. Commit đầu tiên, mở pull request khởi tạo.

## 3. Quy ước làm việc

- Spec viết trước khi sinh code, đặt trong `document/` theo quy chuẩn thư mục spec GitHub của Sun*. Spec là đầu vào cho AI ở mọi mốc.
- Mỗi task một nhánh, một pull request; tên nhánh và commit theo git-flow của công ty. Mô tả pull request ghi rõ phần nào AI sinh ra và bạn đã kiểm tra những gì.
- Pull request chỉ gửi Trainer review khi CI (lint, typecheck, test) xanh.
- Không commit `.env.local`, token, khóa bí mật. Biến `EXPO_PUBLIC_*` nằm trong bản cài nên không đặt khóa bí mật vào đó.
- Được sửa hoặc mở rộng backend `officefix-api` khi thiết kế cần: pull request riêng, có test, cập nhật `docs/api.md`. Lỗi API thì báo Trainer.

## 4. Cấu trúc gợi ý

```
document/            spec, thiết kế màn hình, ánh xạ màn hình ↔ API
src/app/             route của Expo Router
src/components/      component dùng chung
src/features/        theo chức năng: auth, tickets, notifications, profile
src/lib/api.ts       lớp gọi API có kiểu và xử lý lỗi
src/store/           store Zustand
src/theme/           màu, khoảng cách, chế độ sáng/tối
__tests__/ hoặc *.test.tsx
```

Cấu trúc này chỉ là gợi ý; ghi lại lựa chọn của bạn trong spec ở Mốc 1.
