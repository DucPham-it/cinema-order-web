# Core API Service

## 1. Chức năng

Core API là dịch vụ nghiệp vụ trung tâm của hệ thống Cinema Ticket Booking System, được xây dựng bằng Node.js 22, Express 5, PostgreSQL 17 và Knex 3.

Core chịu trách nhiệm:

- Xác thực, quản lý tài khoản và phân quyền người dùng.
- Quản lý phim, thể loại, rạp, phòng chiếu và sơ đồ ghế.
- Quản lý suất chiếu, bảng giá và combo.
- Giữ ghế, đặt vé, quản lý đơn và hủy vé.
- Điều phối thanh toán và hoàn tiền thông qua Payment Service.
- Phát hành vé điện tử và soát vé QR.
- Điều phối gửi email thông qua Notification Service.
- Thống kê doanh thu và tỷ lệ lấp đầy.

Core giao tiếp với Payment và Notification thông qua API liên dịch vụ, không truy cập trực tiếp schema database của các dịch vụ khác.

### 1.1. Các module

| Module | Chức năng |
|---|---|
| [Auth](src/modules/auth/README.md) | Xác thực, quản lý phiên đăng nhập và phân quyền. |
| [Users](src/modules/users/README.md) | Quản lý hồ sơ và tài khoản. |
| [Catalog](src/modules/catalog/README.md) | Quản lý phim, thể loại, rạp, phòng, ghế, giá và combo. |
| [Showtimes](src/modules/showtimes/README.md) | Quản lý lịch chiếu và vận hành suất chiếu. |
| [Booking](src/modules/booking/README.md) | Giữ ghế, đặt vé, điều phối thanh toán và hủy đơn. |
| [Tickets](src/modules/tickets/README.md) | Phát hành vé điện tử và soát vé QR. |
| [Reporting](src/modules/reporting/README.md) | Báo cáo doanh thu và tỷ lệ lấp đầy. |

Các module được tổ chức theo kiến trúc `routes → service → repository`.

## 2. API

Các API nghiệp vụ sử dụng prefix `/api/v1`.

| Nhóm API | Phạm vi |
|---|---|
| Authentication | Đăng ký, xác thực email, đăng nhập, refresh, logout và reset mật khẩu. |
| Users | Hồ sơ cá nhân và Admin tạo Staff/Manager trực tiếp với mật khẩu ban đầu bcrypt, tài khoản active ngay (không activation). |
| Catalog | Phim, thể loại, rạp, phòng, ghế, bảng giá và combo. |
| Showtimes | Lịch chiếu, trạng thái suất chiếu và kho ghế. |
| Booking | Giữ ghế, đặt vé, thanh toán, tra cứu và hủy đơn. |
| Tickets | Vé điện tử và soát vé QR. |
| Reporting | Báo cáo doanh thu và tỷ lệ lấp đầy. |


### Trạng thái triển khai hiện tại

- **Đã triển khai:** JWT access middleware, phân quyền role/cinema scope, Core HTTP security, credential HMAC helpers và tích hợp bảo vệ Catalog Admin/Showtime Operations.
- **Đã triển khai nhưng chưa tích hợp endpoint nghiệp vụ:** Check-in account limiter `createCheckInLimiter()`.
- **Chưa triển khai trong PR hiện tại:** Register, Email Verification, Login, Refresh, Logout, Password Reset, `/me`, quản lý Admin Users và đổi mật khẩu.

Các endpoint Auth/Users được liệt kê trong OpenAPI Contract là đặc tả mục tiêu, không đồng nghĩa đã có implementation trong Core.

Các API nghiệp vụ Auth/Users sẽ được triển khai trong PR tiếp theo.


Request, response, validation, quyền truy cập, HTTP status và error code được định nghĩa trong:

- [Core OpenAPI](../../contracts/openapi.core.json).
- [API Contract](../../docs/design/api-contract.md).
- [Yêu cầu bắt buộc và tiêu chí nghiệm thu](../../docs/design/yeu-cau-bat-buoc-va-nghiem-thu.md).

Các địa chỉ khi chạy Core local:

| Địa chỉ | Mục đích |
|---|---|
| `http://localhost:3000/api/v1` | Core API. |
| `http://localhost:3000/health` | Kiểm tra trạng thái dịch vụ. |
| `http://localhost:3000/docs/` | Swagger UI. |
| `http://localhost:3000/openapi.json` | OpenAPI của các endpoint đã triển khai. |
| `http://localhost:4010/api/v1` | Core Mock API. |

Swagger của Core thật chỉ công bố các endpoint đã triển khai. Contract đầy đủ được lưu tại `contracts/openapi.core.json`.

## 3. Database ownership

Core sở hữu dữ liệu nghiệp vụ trong schema `cinema_core` thuộc PostgreSQL.

Các nhóm bảng theo Database Contract:

| Nhóm nghiệp vụ | Bảng dữ liệu |
|---|---|
| Auth và Users | `users`, `refresh_sessions`, `email_tokens` |
| Catalog | `movies`, `genres`, `movie_genres`, `cinemas`, `auditoriums`, `seats`, `price_rules`, `combos` |
| Showtimes và kho ghế | `showtimes`, `showtime_seats` |
| Booking | `seat_holds`, `bookings`, `booking_seats`, `booking_combos` |
| Điều phối thanh toán | `payment_attempts`, `processed_payment_events` |
| Tickets | `tickets`, `ticket_check_ins` |
| Tích hợp liên dịch vụ | `outbox_events` |

Reporting khai thác dữ liệu nghiệp vụ thuộc Core để tổng hợp báo cáo.

### 3.1. Nguyên tắc dữ liệu

- Core chỉ truy cập dữ liệu thuộc schema `cinema_core`.
- Không thực hiện foreign key hoặc SQL join xuyên dịch vụ.
- Sử dụng Knex để truy vấn và quản lý migration.
- Các thao tác cần bảo đảm tính nhất quán dữ liệu phải sử dụng transaction.
- Không lưu mật khẩu hoặc credential bí mật dưới dạng plaintext.
- Không sử dụng database production để kiểm thử.

Tham chiếu:

- [Database Contract](../../docs/design/database-contract.md).
- [Baseline Schema](../../database/001_init_schema.sql).
- [Seed Data](../../database/seed.sql).

Schema starter hiện tại là baseline. Schema đích được hoàn thiện thông qua migration trong các tuần triển khai tiếp theo.

## 4. Kiểm thử

### 4.1. Chạy Core API local

Yêu cầu Node.js 22 và Docker Compose.

Chạy từ thư mục gốc repository:

```bash
cp .env.example .env
```


**Cấu hình bảo mật bắt buộc:**

Trước khi khởi động Core, điền các biến sau trong `.env`:

| Biến | Yêu cầu |
|---|---|
| `JWT_ACCESS_SECRET` | Chuỗi bí mật tối thiểu 32 byte UTF-8 |
| `CORE_CREDENTIAL_KEY` | Base64 giải mã ra đúng 32 byte |
| `CORE_OUTBOX_KEY` | Base64 giải mã ra đúng 32 byte |
| `TICKET_SECRET` | Base64 giải mã ra tối thiểu 32 byte |

Có thể tạo từng giá trị ngẫu nhiên bằng:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Chạy lệnh riêng cho mỗi biến. Các khóa phải độc lập, không lưu trong Git và phải được giữ ổn định qua các lần khởi động hoặc triển khai.

Core kiểm tra cấu hình JWT và credential khi khởi động; thiếu hoặc sai khóa sẽ khiến dịch vụ từ chối khởi động.

```bash
docker compose up -d --wait
npm ci
npm run dev:api
```

Kiểm tra trạng thái Core:

```bash
curl -i http://localhost:3000/health
```

Kiểm tra API danh mục phim:

```bash
curl -i http://localhost:3000/api/v1/movies
```

Kết quả kỳ vọng:

- Core trả HTTP 200.
- Database ở trạng thái sẵn sàng.
- API danh mục trả dữ liệu phim từ database local.

Xem thêm [hướng dẫn chạy dự án](../../README.md).

### 4.2. Chạy Mock API

Từ thư mục gốc repository:

```bash
npm run mock
```

Mock Core chạy tại `http://localhost:4010/api/v1`.

Ví dụ:

```bash
curl -i http://localhost:4010/api/v1/movies
```

Giả lập lỗi đăng nhập:

```bash
curl -i -X POST "http://localhost:4010/api/v1/auth/login?__status=401"
```

Mock trả response mẫu từ OpenAPI, không thực hiện nghiệp vụ, xác thực, phân quyền hoặc truy vấn database thực tế.


### 4.3. Kiểm thử tự động hiện tại

Chạy toàn bộ test từ thư mục gốc repository:

```bash
npm test
```

Script `npm test` thực thi Node.js Test Runner cho các file `test/*.test.js`, sau đó chạy Vitest cho `services/api/test`.

Có thể kiểm thử riêng từng thành phần:

```bash
# JWT thực qua Core Router, Origin, HTTP security và IP limiter
node --test test/core-security.test.js

# Giới hạn 5 lần check-in sai/5 phút theo tài khoản
node --test test/check-in-limiter.test.js

# Phân quyền Showtime với mock actor và repository
node --test test/showtimes.scope.test.js

# Cấu hình Core và HTTP health/error handling
node --test test/server.test.js

# Credential HMAC và kiểm tra khóa bí mật
npx vitest run services/api/test/credentials.test.js
```

**Phạm vi kiểm thử:**

- Xác thực JWT HS256 qua `createCoreRoutes()` với JWT được ký thật.
- Kiểm tra issuer, audience, expiration và `auth_version`.
- Từ chối tài khoản disabled và Customer chưa xác thực email.
- Kiểm tra role và cinema scope của Showtime Operations.
- Kiểm tra Origin, HTTP 413/429 và IP rate limiting.
- Kiểm tra Check-in account limiter, bao gồm concurrent requests.
- Kiểm tra credential HMAC, Ticket signature và secret configuration.

**Giới hạn hiện tại:**

- Các test bảo mật sử dụng mock database, chưa phải PostgreSQL integration test.
- Test Check-in account limiter dùng operation giả lập; endpoint Check-in nghiệp vụ chưa được tích hợp.
- Cấu hình reverse proxy cần được xác nhận với môi trường deploy.
- Chưa kiểm thử đầy đủ transaction/race condition bằng PostgreSQL thật.

Kết quả chạy gần nhất trên môi trường phát triển: 47/47 tests PASS.



### 4.4. Kiểm thử nghiệp vụ (dự kiến)

- **Tuần 2:** Unit Test và Integration Test bằng Vitest, Supertest và PostgreSQL test riêng.
- **Tuần 3:** Kiểm thử tích hợp giữa Core, Payment, Notification và frontend.
- **Cuối Tuần 3:** Kiểm thử hồi quy, bảo mật, performance final và E2E theo owner; N5 chạy/tổng hợp Playwright và CI.

Các trường hợp kiểm thử chi tiết được mô tả trong README của từng module.

