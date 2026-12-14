# Frontend N5 tuần 2

Từ thư mục gốc với Node 22, chạy `npm ci` và `npm --prefix apps/web ci`. Các lệnh dưới đây dùng PowerShell.

```powershell
# Terminal 1
$env:MOCK_N5_FORMS = '1'
npm run mock
```

```powershell
# Terminal 2
$env:CORE_DEV_ORIGIN = 'http://127.0.0.1:4010'
$env:VITE_DATA_SOURCE = 'mock'
npm --prefix apps/web run dev
```

Chỉ dùng dữ liệu giả. [Hướng dẫn chung](../../README.md) liệt kê tài khoản fixture. Dừng hai tiến trình trước khi chạy Playwright để tránh trùng cổng.

## Các màn hình

- [Auth và hồ sơ](src/features/auth/README.md) bao gồm đổi mật khẩu.
- [Catalog](src/features/catalog/README.md) tìm phim và chọn suất.
- [SeatMap](src/features/seatmap/README.md) giữ và đổi ghế.
- [Admin](src/features/admin/README.md) tạo và đặt lại mật khẩu nhân viên.
- [Operations](src/features/operations/README.md) soát vé bằng văn bản.

## Phần dùng chung

[Router](src/app/router.jsx) tải từng màn theo route, chờ xác định phiên và kiểm tra quyền hiển thị. [Provider](src/app/providers.jsx) quản lý Query cache, người dùng và hold đã xác nhận. Khi phiên thay đổi, xóa cache, hold và ID khách trong RAM. Checkout và Payment do N4 cung cấp.

[Client](src/api/client.js) dùng tiền tố `/api/v1`. Đăng nhập, refresh và đăng xuất qua `POST /auth/{login,refresh,logout}`. Sau refresh, xác minh tài khoản qua `GET /me` trước khi gửi lại request. Nếu khác tài khoản, hủy yêu cầu cũ. Frontend chỉ truy cập API, không kết nối bảng dữ liệu trực tiếp.

## Kiểm thử

- `npm run test:web` chạy Vitest và React Testing Library.
- `npm --prefix apps/web run build` tạo bản production.
- `npm run test:e2e` chạy Playwright mock sau khi cài Chromium bằng `npx playwright install chromium`. Trên máy có Edge có thể đặt `$env:PLAYWRIGHT_CHANNEL='msedge'`.
- [Playwright Compose](../../tests/e2e/README.md) cần DB test và runner N2. Kết quả mock chỉ kiểm tra UI và cách gọi API.
