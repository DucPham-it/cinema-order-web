# Core API Service

**Owner Tuần 2–3:** N1 Auth/Users/security/Core middleware/credentials, Auth outbox, Notification Service (`services/notification/`: REST API, ba template, Zod/route metadata, HMAC requestHash/idempotency, delivery/retry/lease/recovery, README/tests, email demo) và web performance. N2 DB/Catalog/Operations/check-in/API performance; N3 Booking/Tickets/refund business, immutable Ticket/Booking outbox; N4 Payment/webhook transport/retry và Checkout/Payment/Lookup/Bookings/Tickets frontend, Customer/Guest E2E; N5 frontend shared/những feature còn lại, CI/tooling/Supabase/Compose/Playwright runner và duy nhất quản lý env/secret/deploy Render/Vercel. Notification nhận REST xác thực, không truy cập DB Core/khóa Core; outbox retry thuộc từng producer. N4/N5 gen/chỉnh sửa frontend theo feature. N1 đo Lighthouse/CSR/SSR/bundle, N4 tối ưu feature N4, N5 tối ưu shared/feature N5 và giao build để N1 đo lại.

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

### 4.3. Kiểm thử starter

Lệnh kiểm thử hiện có:

```bash
npm test
```

CI được cấu hình tại [verify.yml](../../.github/workflows/verify.yml).

### 4.4. Kiểm thử nghiệp vụ (dự kiến)

- **Tuần 2:** Unit Test và Integration Test bằng Vitest, Supertest và PostgreSQL test riêng.
- **Tuần 3:** Kiểm thử tích hợp giữa Core, Payment, Notification và frontend.
- **Cuối Tuần 3:** Kiểm thử hồi quy, bảo mật, performance final và E2E theo owner; N5 chạy/tổng hợp Playwright và CI.

Các trường hợp kiểm thử chi tiết được mô tả trong README của từng module.

Lệnh kiểm thử nghiệp vụ thực tế sẽ được cập nhật sau khi các module được triển khai.

Kết quả kiểm thử và minh chứng được theo dõi tại [Bảng nghiệm thu AC](../../docs/notes/ac-evidence.md).