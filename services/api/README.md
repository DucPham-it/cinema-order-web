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
Core cũng chịu trách nhiệm điều phối các sự kiện gửi email xác thực tài khoản và đặt lại mật khẩu thông qua cơ chế transactional outbox.

- Auth tạo email token và ghi sự kiện `notification.send` vào bảng `outbox_events` trong cùng transaction nghiệp vụ.
- Liên kết xác thực hoặc đặt lại mật khẩu được mã hóa bằng AES-256-GCM trước khi lưu vào outbox.
- Auth outbox worker xử lý các sự kiện, kiểm tra tính hợp lệ của token và gửi yêu cầu đến Notification Service.
- Core sử dụng API key và Service JWT ký bằng Ed25519 để xác thực khi gọi Notification.
- Worker hỗ trợ retry và recovery khi dịch vụ khởi động lại.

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

**Đã triển khai và đăng ký trong Core:**

- **Authentication:** Đăng ký Customer, xác thực email, yêu cầu gửi lại email xác thực, đăng nhập, refresh token, đăng xuất, yêu cầu đặt lại mật khẩu và đặt lại mật khẩu.
- **Users:** Xem/cập nhật hồ sơ cá nhân, tự đổi mật khẩu, Admin quản lý tài khoản Staff/Manager, cập nhật quyền và đặt lại mật khẩu nhân viên.
- **Authorization:** JWT access authentication, kiểm tra role, cinema scope, trạng thái tài khoản và `auth_version`.
- **Core HTTP Security:** Origin validation, CORS, HTTP security headers, giới hạn kích thước request, compression và rate limiting theo nhóm endpoint.
- **Credentials:** HMAC helper cho Hold/Booking, ký mã Ticket và mã hóa dữ liệu email action.
- **Auth Outbox:** Tạo sự kiện email trong transaction, worker gửi yêu cầu đến Notification Service và xử lý retry/recovery.
- **Catalog:** API danh mục phim, thể loại, cụm rạp, combo, suất chiếu và sơ đồ ghế; các API quản trị Catalog đã được tích hợp.
- **Showtime Operations:** API vận hành suất chiếu, xác thực và phân quyền theo vai trò/phạm vi rạp.

**Đã bàn giao module, đang chờ tích hợp vào Core main:**

- Booking/Tickets: PR #27 đã merge vào main.
  PR #33 đã thực hiện mount router, tích hợp Auth
  middleware, rate limiter và chuẩn bị vòng đời
  Booking Outbox Worker; đang chờ merge.

- Operations/Reporting: PR #29 đã merge vào main.
  PR #34 đã thực hiện mount router, tích hợp
  authorization và Check-in account limiter;
  đang chờ merge.

**Chưa hoàn tất tích hợp liên dịch vụ:**

- Core Payment Client và Payment Webhook Receiver,
  phụ thuộc PR #24.
- Kích hoạt Booking Outbox Worker.
- Nghiệm thu luồng Booking → Payment → Webhook
  → Ticket → Notification trên môi trường thực tế.

**Lưu ý về trạng thái nghiệm thu:**

- Việc endpoint đã có implementation không đồng nghĩa toàn bộ yêu cầu nghiệp vụ đã được nghiệm thu.
- Unit test, API test dùng mock và PostgreSQL integration test cần được phân biệt rõ.
- Các trường hợp sử dụng PostgreSQL test riêng chỉ được coi là đã xác minh khi thực sự chạy thành công, không phải khi bị skip.
- `contracts/openapi.core.json` mô tả hợp đồng API đầy đủ của hệ thống, bao gồm cả các endpoint chưa triển khai.
- Swagger UI của Core thật chỉ công bố các endpoint đã có implementation.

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

### 3.2. Dữ liệu Auth/Users và email outbox

Auth/Users sử dụng các bảng thuộc schema `cinema_core`:

| Bảng | Chức năng |
|---|---|
| `users` | Lưu thông tin tài khoản, mật khẩu bcrypt hash, role, cinema scope, trạng thái và `auth_version`. |
| `refresh_sessions` | Quản lý refresh token đã băm, token family, rotation và revocation. |
| `email_tokens` | Quản lý token xác thực email và đặt lại mật khẩu cho Customer. |
| `outbox_events` | Lưu sự kiện gửi email và dữ liệu mã hóa phục vụ cơ chế retry/recovery. |

`outbox_events` là bảng dùng chung của Core, không thuộc riêng module Auth.

Core không lưu mật khẩu, refresh token thô hoặc liên kết email action chứa credential ở dạng plaintext.

Các ràng buộc, transaction và cấu trúc bảng chi tiết tuân theo [Database Contract](../../docs/design/database-contract.md).

## 4. Kiểm thử

### 4.1. Chạy Core API local

Yêu cầu Node.js 22 và Docker Compose.

Từ thư mục gốc repository, tạo hai file cấu hình local riêng:

- `.env.core` chứa các biến môi trường dành cho Core API.
- `.env.notification` chứa các biến môi trường dành cho Notification Service.

Tham khảo `.env.example` và chỉ sao chép các biến cần thiết
cho từng service. Không commit các file cấu hình local.

Không cấp CORE_CREDENTIAL_KEY, CORE_OUTBOX_KEY, TICKET_SECRET,
JWT_ACCESS_SECRET, CORE_SERVICE_PRIVATE_KEY hoặc
CORE_SERVICE_PRIVATE_KEY_FILE cho Notification Service.

Đảm bảo môi trường terminal khởi chạy Notification không kế thừa
các biến bí mật của Core.


**Cấu hình bảo mật bắt buộc:**

Trước khi khởi động Core, điền các biến sau trong `.env.core`:

| Biến | Yêu cầu |
|---|---|
| `JWT_ACCESS_SECRET` | Chuỗi bí mật tối thiểu 32 byte UTF-8 |
| `CORE_CREDENTIAL_KEY` | Base64 giải mã ra đúng 32 byte |
| `CORE_OUTBOX_KEY` | Base64 giải mã ra đúng 32 byte |
| `TICKET_SECRET` | Base64 giải mã ra tối thiểu 32 byte |

#### Cấu hình kết nối Notification Service

Core sử dụng Notification Service để gửi email xác thực và đặt lại mật khẩu.

Các biến môi trường liên quan được cấu hình trong `.env.core` tại thư mục gốc repository.

| Biến môi trường | Mục đích |
|---|---|
| `NOTIFICATION_BASE_URL` | Base URL của Notification API, mặc định local là `http://localhost:3002/api/v1`. |
| `CORE_TO_NOTIFICATION_API_KEY` | API key Core gửi đến Notification, tối thiểu 32 ký tự theo validation của Notification client. |
| `CORE_SERVICE_PRIVATE_KEY` | Khóa riêng Ed25519 dùng ký Service JWT. |
| `CORE_SERVICE_PRIVATE_KEY_FILE` | Đường dẫn tới file chứa khóa riêng Ed25519, sử dụng thay thế biến chứa trực tiếp khóa. |
| `SERVICE_TOKEN_ISSUER` | Issuer của Service JWT, mặc định `cinema-services`. |

Khi Core gọi `POST /internal/notifications`, request sử dụng:

- `X-API-Key`: API key dành cho kết nối Core → Notification.
- `Authorization: Bearer <service_jwt>`: JWT ký bằng Ed25519 (EdDSA).
- `Idempotency-Key`: UUID của Core outbox event.

Các claim Service JWT:

| Claim | Giá trị |
|---|---|
| `iss` | `SERVICE_TOKEN_ISSUER` (mặc định `cinema-services`) |
| `aud` | `cinema-notification` |
| `scope` | `notifications:send` |
| `iat`, `exp` | JWT có thời hạn tối đa 60 giây |

Phía Notification phải được cấu hình public key tương ứng với private key của Core và cùng giá trị `SERVICE_TOKEN_ISSUER`.

Không commit private key hoặc API key thật vào repository.

#### Khởi động Notification cùng Core

Sau khi cấu hình đầy đủ biến môi trường và khởi động PostgreSQL, chạy Core và Notification bằng hai terminal riêng.

**Terminal 1 — Core API:**

```bash
node --env-file=.env.core --watch services/api/src/server.js
```

**Terminal 2 — Notification Service:**

```bash
node --env-file=.env.notification --watch services/notification/src/server.js
```

Kiểm tra health endpoint:

```bash
curl -i http://localhost:3000/health
curl -i http://localhost:3002/health
```

Các luồng gửi email còn phụ thuộc vào cấu hình transport của Notification (SMTP/Resend/Mailpit).

Tham khảo [Notification README](../notification/README.md) và [API Contract](../../docs/design/api-contract.md) để cấu hình tích hợp liên dịch vụ.

Có thể tạo từng giá trị ngẫu nhiên bằng:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Chạy lệnh riêng cho mỗi biến. Các khóa phải độc lập, không lưu trong Git và phải được giữ ổn định qua các lần khởi động hoặc triển khai.

Core kiểm tra cấu hình JWT và credential khi khởi động; thiếu hoặc sai khóa sẽ khiến dịch vụ từ chối khởi động.

```bash
docker compose up -d --wait
npm ci
node --env-file=.env.core --watch services/api/src/server.js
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

Core API sử dụng Vitest để kiểm thử logic nghiệp vụ, shared Zod schema và các thành phần bảo mật. Một số API test sử dụng Supertest với mock repository; PostgreSQL integration test sử dụng database riêng.

Các lệnh dưới đây chạy từ thư mục gốc repository.

**Chạy toàn bộ kiểm thử:**

```bash
npm test
```

**Kiểm thử Auth/Users:**

```bash
# Shared Zod schema và route metadata
npx vitest run services/api/test/auth-users-schema.test.js

# Đăng nhập, xác thực và hồ sơ cá nhân
npx vitest run services/api/test/auth-login-profile.test.js

# Quản lý tài khoản và phân quyền Admin
npx vitest run services/api/test/users-admin.test.js

# Mã hóa email action và outbox
npx vitest run services/api/test/auth-email-actions.test.js
```

**Kiểm thử Core Security và Credentials:**

```bash
# JWT, HTTP security và middleware
npx vitest run test/core-security.test.js

# Account limiter cho Check-in
npx vitest run test/check-in-limiter.test.js

# Showtime authorization và cinema scope
npx vitest run test/showtimes.scope.test.js

# Credential HMAC và secret configuration
npx vitest run services/api/test/credentials.test.js

# HTTP health và error handling
npx vitest run test/server.test.js
```

**Kiểm thử PostgreSQL integration:**

```bash
npx vitest run --no-file-parallelism services/api/test/auth-postgres.integration.test.js
```

Các biến môi trường dùng cho integration test:

| Biến | Ý nghĩa |
|---|---|
| `TEST_DATABASE_URL` | PostgreSQL test database của Core. |
| `NOTIFICATION_TEST_DATABASE_URL` | PostgreSQL test database của Notification cho kiểm thử outbox liên dịch vụ. |

Database test phải chạy trên PostgreSQL local riêng, tên database kết thúc bằng `_test`, có schema phù hợp với Database Contract.

Không sử dụng database development hoặc production để chạy integration test.

Khi thiếu các biến môi trường database test, những test phụ thuộc vào chúng sẽ bị skip. Test bị skip không được tính là đã nghiệm thu tích hợp thành công.

**Kiểm tra OpenAPI Contract:**

```bash
npm run contracts:check
npm run contracts:lint
```

**Kiểm tra coverage Core API:**

```bash
npm run coverage:api
npm run coverage:check
```

Yêu cầu coverage tối thiểu của `services/api` là 60% theo đề bài. Kết quả phải được xác nhận bằng báo cáo coverage thực tế.

**Phạm vi kiểm thử:**

- JWT issuer, audience, expiration, chữ ký và `auth_version`.
- Đăng nhập, refresh token rotation, logout và session revocation.
- Customer email verification và password reset.
- Admin tạo Staff/Manager, cập nhật quyền, khóa tài khoản và đặt lại mật khẩu.
- Tự đổi mật khẩu và thu hồi phiên đăng nhập.
- Role authorization, cinema scope và bảo vệ tài nguyên.
- HTTP security, Origin validation và rate limiting.
- Shared Zod schema và validation.
- Credential HMAC, mã hóa email action và xử lý Auth outbox.
- PostgreSQL transaction và các tình huống lỗi khi cấu hình đủ database test.

**Lưu ý:** Kết quả test phải được ghi nhận theo lần chạy thực tế. Không sử dụng số lượng test PASS cũ làm bằng chứng cho phiên bản hiện tại.

### 4.4. Kiểm thử tích hợp và phạm vi chưa nghiệm thu

Các bài kiểm thử được phân chia theo mục đích:

| Loại kiểm thử | Phạm vi |
|---|---|
| Unit test | Shared Zod schema, credential HMAC, logic Auth/Users và các hàm nghiệp vụ độc lập. |
| API test với mock | HTTP status, response envelope, xác thực, phân quyền và xử lý lỗi thông qua Supertest hoặc mock repository. |
| PostgreSQL integration test | Session rotation, transaction, dữ liệu tài khoản, quyền truy cập và email outbox trên database thật. |
| Inter-service integration test | Luồng Core → Notification với API key, Service JWT, idempotency và retry. |
| E2E | Luồng người dùng hoàn chỉnh trên ứng dụng đã tích hợp, phối hợp với owner frontend và CI. |

**Giới hạn và điều kiện nghiệm thu:**

- API test dùng mock không thay thế PostgreSQL integration test.
- Integration test bị skip không chứng minh nghiệp vụ đã hoạt động trên database thật.
- Việc đăng ký route không chứng minh endpoint đã xử lý đúng mọi tình huống nghiệp vụ.
- Booking/Tickets và Operations/Reporting đã được
  owner bàn giao. Cần tiếp tục kiểm thử hồi quy sau
  khi PR #33 và #34 được merge vào Core main.
- Payment integration và các luồng liên dịch vụ
  cần được nghiệm thu trên môi trường tích hợp thực tế.
- Các luồng Auth email cần kiểm tra cùng Notification Service và database test riêng.
- Kết quả kiểm thử, coverage và CI phải có minh chứng tương ứng trong PR hoặc bảng AC Evidence.

Tham khảo README của từng module để biết bộ test và điều kiện kiểm thử chi tiết.