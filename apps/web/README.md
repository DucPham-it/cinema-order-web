# Cinema Order Web

SPA React/Vite với React Router, TanStack Query, Auth Context và Booking Context. [Router](src/app/router.jsx) khai báo route công khai và nhóm route theo vai trò. Các [tính năng](src/features) có tài liệu riêng về màn hình, API và kiểm thử.

## Chạy local

Cài Node.js 22.22+ trong dòng 22, sau đó chạy từ thư mục gốc.

```sh
npm ci
npm --prefix apps/web ci
npm --prefix apps/web run dev
```

Mở http://localhost:5173. Vite proxy `/api/v1` và trang benchmark SSR về Core tại `CORE_DEV_ORIGIN` (mặc định `http://localhost:3000`). Để dùng fixture UI, chạy `npm run mock` và đặt `CORE_DEV_ORIGIN=http://localhost:4010`, `VITE_DATA_SOURCE=mock` trong `apps/web/.env`. Xem [mẫu biến môi trường](.env.example).

## Build và kiểm thử

`npm --prefix apps/web run test` chạy Vitest/RTL. `npm --prefix apps/web run build` tạo bản production trong `dist/`. Xem [Playwright](../../tests/e2e/README.md).

Trên Vercel, đặt Root Directory là `apps/web`, Node 22.x và cho phép build đọc thư mục ngoài root để dùng shared Zod schemas. `CORE_API_ORIGIN` là HTTPS origin của Core, dùng cho rewrite API và benchmark SSR. `VITE_GOOGLE_CLIENT_ID` phải khớp `GOOGLE_CLIENT_ID` trên Core khi bật Google Sign-In.
