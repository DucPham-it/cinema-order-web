
# Cinema Order Web — Frontend

Frontend của hệ thống Cinema Order Web, sử dụng React và Vite,
giao tiếp với Core API thông qua REST API.

## 1. Cài đặt

Yêu cầu Node.js 22.x.

Từ thư mục gốc repository:

```bash
npm ci
npm --prefix apps/web ci
```

## 2. Chạy với Mock API

Terminal 1:

```powershell
$env:MOCK_N5_FORMS = '1'
npm run mock
```

Terminal 2:

```powershell
$env:CORE_DEV_ORIGIN = 'http://127.0.0.1:4010'
$env:VITE_DATA_SOURCE = 'mock'

npm --prefix apps/web run dev
```

Chỉ sử dụng dữ liệu giả.

[Hướng dẫn chung](../../README.md) liệt kê tài khoản fixture.

Dừng hai tiến trình trước khi chạy Playwright để tránh
trùng cổng.

Mock API không thực hiện xác thực Google thật, truy vấn
PostgreSQL hoặc xử lý nghiệp vụ thực tế.

## 3. Chạy với Core API

Chuẩn bị database và cấu hình Core Service theo hướng dẫn
trong repository.

Terminal 1:

```powershell
npm run dev:api
```

Terminal 2:

```powershell
$env:CORE_DEV_ORIGIN = 'http://127.0.0.1:3000'
$env:VITE_DATA_SOURCE = 'api'

npm --prefix apps/web run dev
```

Frontend truy cập Core thông qua same-origin proxy `/api/v1`.

## 4. Cấu hình môi trường

Sử dụng `apps/web/.env.example` làm mẫu để tạo
`apps/web/.env`.

| Biến | Mục đích |
|---|---|
| VITE_API_BASE_URL | Địa chỉ API, mặc định /api/v1 |
| VITE_DATA_SOURCE | Nguồn dữ liệu api hoặc mock |
| VITE_GOOGLE_CLIENT_ID | Google OAuth Web Client ID |

Chỉ sử dụng thông tin công khai trong biến VITE_*.

Không đưa password, private key, API secret, Google Client
Secret hoặc Access Token vào frontend environment.

## 5. Các màn hình

- [Auth và hồ sơ](src/features/auth/README.md): đăng ký,
  đăng nhập, Google Sign-In, xác thực email, quên mật khẩu,
  thay đổi mật khẩu và hồ sơ cá nhân.
- [Catalog](src/features/catalog/README.md): tìm phim,
  xem danh mục và chọn suất chiếu.
- [SeatMap](src/features/seatmap/README.md): chọn ghế,
  giữ ghế và thay đổi ghế.
- Checkout: xác nhận đặt vé và chọn combo.
- Payment: thanh toán và theo dõi trạng thái giao dịch.
- Booking History: xem lịch sử đặt vé.
- Booking Lookup: tra cứu đơn bằng mã đặt chỗ.
- [Admin](src/features/admin/README.md): quản lý danh mục,
  tài khoản và mật khẩu nhân viên.
- [Operations](src/features/operations/README.md): quản lý
  nghiệp vụ tại rạp và soát vé bằng mã văn bản.
- Reports: xem báo cáo doanh thu theo quyền truy cập.

## 6. Phần dùng chung

[Router](src/app/router.jsx) tải từng màn hình theo route,
chờ xác định phiên và kiểm tra quyền hiển thị.

[Provider](src/app/providers.jsx) quản lý Query cache,
người dùng và hold đã được xác nhận.

Khi phiên thay đổi, xóa cache, hold và ID khách trong RAM.

Checkout và Payment do N4 cung cấp.

[API Client](src/api/client.js) sử dụng tiền tố `/api/v1`.

Các chức năng đăng nhập:

- POST /auth/login
- POST /auth/google/challenge
- POST /auth/google
- POST /auth/refresh
- POST /auth/logout

Sau refresh, frontend xác minh tài khoản qua GET /me
trước khi gửi lại request. Nếu khác tài khoản, hủy yêu cầu cũ.

Access Token chỉ được lưu trong memory.

Refresh Token được trình duyệt quản lý bằng HttpOnly cookie.

Frontend chỉ truy cập API, không kết nối trực tiếp database.

## 7. Google Sign-In

Frontend sử dụng `@react-oauth/google` để tích hợp
Google Identity Services.

Google Sign-In chỉ hỗ trợ Customer.

### 7.1. Cấu hình Google Cloud

1. Tạo OAuth Client ID loại Web application.
2. Cấu hình Authorized JavaScript origins.
3. Thêm origin frontend local hoặc production.
4. Cấu hình Branding và Audience.
5. Sao chép Client ID vào cấu hình Frontend và Core API.

Ví dụ origin local:

```text
http://localhost
http://localhost:5173
```

### 7.2. Cấu hình Frontend

Trong `apps/web/.env`:

```env
VITE_GOOGLE_CLIENT_ID=
```

Giá trị phải khớp GOOGLE_CLIENT_ID của Core API.

Khi không cấu hình Client ID, nút Google Sign-In không
được hiển thị. Đăng nhập bằng mật khẩu vẫn hoạt động.

### 7.3. Luồng đăng nhập

1. Trang login yêu cầu challenge từ Core API.
2. Core trả nonce và thiết lập challenge cookie.
3. Frontend truyền nonce vào Google Sign-In.
4. Người dùng chọn tài khoản Google.
5. Google trả credential chứa ID Token.
6. Frontend gửi credential đến POST /auth/google.
7. Core xác minh ID Token và consume challenge.
8. Core tìm hoặc tạo Customer và tạo phiên.
9. Frontend nhận Access JWT và User DTO.
10. Chuyển người dùng đến màn hình phù hợp.

Challenge có thời hạn 5 phút và chỉ được sử dụng một lần.

Nếu challenge hết hạn hoặc không hợp lệ, frontend yêu cầu
challenge mới trước khi người dùng thử lại.

Không tự động liên kết Google với tài khoản có email
trùng nhưng chưa được liên kết.

### 7.4. Quản lý phiên Google

Google Login sử dụng chung cơ chế quản lý phiên với
đăng nhập bằng email và mật khẩu:

- Access JWT.
- Refresh Cookie.
- Refresh Token rotation.
- GET /me.
- Logout.
- Session revocation.

Không lưu Google ID Token vào localStorage.

Không sử dụng Google Access Token để gọi Core API.

## 8. Kiểm thử

Chạy toàn bộ Frontend test từ thư mục gốc:

```bash
npm run test:web
```

Chạy riêng Google Login test:

```bash
npm --prefix apps/web run test -- src/features/auth/google-login.test.jsx
```

Các bộ kiểm thử sử dụng Vitest và React Testing Library.

Google Login test sử dụng Google SDK giả lập để kiểm tra:

- Hiển thị nút Google Sign-In.
- Cấp nonce challenge.
- Đăng nhập thành công.
- Xử lý challenge lỗi.
- Thử lại với challenge mới.
- Xử lý email trùng.
- Xử lý lỗi Google SDK.
- Không ảnh hưởng đăng nhập mật khẩu.

### Playwright

Cài Chromium:

```bash
npx playwright install chromium
```

Chạy:

```bash
npm run test:e2e
```

Trên máy có Edge có thể đặt:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'msedge'
```

[Playwright Compose](../../tests/e2e/README.md) yêu cầu
database test và runner N2.

Kết quả mock chỉ kiểm tra UI và cách gọi API,
không thay thế kiểm thử tích hợp nghiệp vụ thực tế.

## 9. Production Build

```bash
npm --prefix apps/web run build
```

Kết quả build mặc định nằm trong `apps/web/dist`.

Không commit thư mục build vào repository.

Kiểm tra secret:

```bash
npm run check:secrets
```

## 10. Deployment

Frontend được triển khai trên Vercel.

- Root Directory: apps/web.
- Cài dependency từ package-lock.json.
- Build bằng npm run build.
- Đặt `CORE_API_ORIGIN` cho từng môi trường Vercel trước khi build. `apps/web/vercel.ts` cần origin HTTPS của Core không có đường dẫn hoặc dấu `/` cuối.
- Giữ same-origin routing cho /api/v1.
- Cấu hình VITE_GOOGLE_CLIENT_ID nếu bật Google Sign-In.
- Rebuild frontend sau khi thay đổi biến môi trường.
- Thêm origin HTTPS production vào Google OAuth Client.

Tham chiếu:

- [Configuration](../../docs/runbooks/configuration.md)
- [Cloud Readiness](../../docs/runbooks/n5-cloud-readiness.md)
- [Deployment](../../docs/runbooks/deploy-free-and-email.md)
- [Auth Module](../../services/api/src/modules/auth/README.md)
