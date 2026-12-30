# Notification Service

Core gọi `POST /api/v1/internal/notifications` để gửi thư xác thực, đặt lại mật khẩu hoặc vé điện tử. Notification chỉ truy cập schema `cinema_notification`. [Module Jobs](src/modules/jobs/README.md) mô tả cách đối chiếu sự kiện và khôi phục sau lỗi.


## Chức năng và luồng xử lý

Notification Service chịu trách nhiệm tiếp nhận và xử lý yêu cầu gửi email từ Core Service.

Service hỗ trợ ba loại email:

| Template | Chức năng |
|---|---|
| `verify_email` | Gửi liên kết xác thực email Customer. |
| `reset_password` | Gửi liên kết đặt lại mật khẩu Customer. |
| `ticket_issued` | Gửi vé điện tử, ảnh QR PNG chứa mã canonical 8 ký tự và mã chữ hiển thị theo định dạng `XXXX-XXXX`. |

Notification không trực tiếp quản lý tài khoản, đặt lại mật khẩu hoặc phát hành vé. Các nghiệp vụ này thuộc Core Service.

**Luồng xử lý:**

1. Core tạo sự kiện `notification.send` trong `outbox_events`.
2. Core outbox worker lấy sự kiện cần xử lý.
3. Core gọi Notification bằng REST API với API key, Service JWT và Idempotency-Key.
4. Notification xác thực request, kiểm chứng payload bằng Zod và đối chiếu sự kiện.
5. Notification gửi email qua SMTP hoặc Resend.
6. Kết quả được cập nhật vào `notification_jobs`.

Notification chỉ lưu metadata cần thiết, không lưu raw action URL, QR token hoặc booking code.
Đối với template `ticket_issued`:

- QR chứa chuỗi canonical gồm đúng 8 ký tự.
- Mã chữ hiển thị theo định dạng `XXXX-XXXX`.
- Metadata đối chiếu idempotency gồm
  `bookingId` và `seatLabels` theo đúng thứ tự.
- Không lưu raw QR token hoặc booking code
  trong Notification database.

## API nội bộ và bảo mật

Đọc đặc tả đã sinh tại `/openapi.json` hoặc mở Swagger UI tại `/docs/` trên cổng Notification (mặc định `3002` khi chạy riêng). Swagger tắt gửi request thử. Endpoint gửi thư vẫn yêu cầu API key và Service JWT.

API trả `429 RATE_LIMITED` kèm `RateLimit` và `Retry-After` khi hết quota. Cửa sổ một giây cho phép 20 request/IP với lưu lượng không khớp API key, 120 request có key Core trên toàn API và 60 request đã xác thực trên route gửi thư. `/health` và Swagger nằm ngoài quota. Core xử lý 429 như lỗi tạm thời và thử lại bằng cùng khóa idempotency.

### Endpoint

`POST /api/v1/internal/notifications`

Endpoint được Core Service sử dụng để gửi yêu cầu email.

**Headers bắt buộc:**

- `X-API-Key`: Khóa xác thực Core → Notification.
- `Authorization: Bearer <service_jwt>`: Service JWT ký bằng Ed25519.
- `Idempotency-Key`: UUID sự kiện outbox do Core tạo.

### Service JWT

Notification xác minh Service JWT bằng public key Ed25519 của Core.

| Claim | Yêu cầu |
|---|---|
| `iss` | `SERVICE_TOKEN_ISSUER`, mặc định `cinema-services` |
| `aud` | `cinema-notification` |
| `scope` | `notifications:send` |
| `iat`, `exp` | Token có thời hạn tối đa 60 giây |
| Algorithm | `EdDSA` |

API key được so sánh bằng cơ chế an toàn thời gian.

Notification không được nhận hoặc lưu private key của Core.

### HTTP Responses

| HTTP | Ý nghĩa |
|---|---|
| 200 | Email đã gửi hoặc request trùng với job đã gửi. |
| 202 | Job đang xử lý hoặc chờ retry. |
| 401 | API key hoặc JWT không hợp lệ. |
| 403 | Thiếu scope hoặc người nhận không được phép. |
| 409 | Metadata không khớp hoặc đã hết lượt gửi. |
| 422 | Payload không hợp lệ. |
| 503 | Email provider lỗi hoặc timeout. |

### Idempotency và retry

Notification sử dụng `Idempotency-Key` để ngăn xử lý trùng sự kiện.

- Một job được thử gửi tối đa 4 lần.
- Retry lần lượt sau 5, 30 và 120 giây.
- Cửa sổ xử lý tối đa 23 giờ.
- Các request trùng phải giữ nguyên template, recipient và metadata.
- Khi khởi động lại, job `processing` được chuyển về `pending` để khôi phục.
- Chỉ chạy một tiến trình Notification theo thiết kế hiện tại.

SMTP không bảo đảm tuyệt đối không gửi trùng nếu provider đã nhận email nhưng kết nối bị gián đoạn trước khi xác nhận.

Chi tiết xem [Notification Jobs README](src/modules/jobs/README.md).

## Chạy local

Từ thư mục gốc repository, tạo file `.env.notification`
và chỉ cấu hình các biến cần thiết cho Notification Service
theo bảng bên dưới.

Notification chỉ nhận public key Ed25519 của Core để xác minh
Service JWT. Không cấp private key, credential HMAC keys,
outbox encryption key hoặc JWT access secret của Core.

Không commit API key, database credentials hoặc file cấu hình local.

| Biến | Mục đích |
|---|---|
| `NOTIFICATION_DATABASE_URL`, `NOTIFICATION_PORT` | PostgreSQL và cổng HTTP, mặc định 3002 |
| `CORE_TO_NOTIFICATION_API_KEY` | Chuỗi ngẫu nhiên dùng chung với Core, ít nhất 32 ký tự |
| `CORE_SERVICE_PUBLIC_KEY` hoặc `CORE_SERVICE_PUBLIC_KEY_FILE` | Khóa công khai Ed25519 của Core ở dạng PEM |
| `SERVICE_TOKEN_ISSUER` | Cùng giá trị với Core, mặc định `cinema-services` khi chạy server |
| `MAIL_ACTION_ORIGIN` | Origin của web, mặc định local `http://localhost:5173` |
| `MAIL_TRANSPORT`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | Mailpit dùng `smtp`, `127.0.0.1`, `1025`, `false` |
| `MAIL_FROM`, `MAIL_DEMO_RECIPIENT` | Địa chỉ gửi và địa chỉ duy nhất được nhận thư demo |
| `RESEND_API_KEY` | Chỉ dùng với `MAIL_TRANSPORT=resend` |

DB cần bảng `notification_jobs` theo [Database Contract](../../docs/design/database-contract.md), gồm `created_at`, `provider_message_id` và `last_error_code`. Hai file starter 001 và 002 còn thiếu `last_error_code`. Dùng schema đích do N2 bàn giao. Server kiểm tra cột này trước khi nhận request.
Notification Service chỉ truy cập schema `cinema_notification` và sử dụng bảng `notification_jobs` để quản lý trạng thái gửi email, idempotency, số lần retry và khôi phục job sau khi khởi động lại.

Notification không lưu raw action URL, QR token hoặc booking code trong database. Bảng chỉ lưu metadata cần thiết để nhận diện và đối chiếu sự kiện.

Các thao tác ghi và cập nhật trạng thái job sử dụng Knex transaction và row-level locking để tránh xử lý đồng thời không nhất quán.

Chi tiết cấu trúc bảng và ràng buộc dữ liệu tham khảo [Database Contract](../../docs/design/database-contract.md).

```powershell
docker compose --profile mail up -d mailpit
node --env-file=.env.notification --watch services/notification/src/server.js
```

Kiểm tra `GET http://localhost:3002/health`. Xem [inbox Mailpit](http://localhost:8025) để kiểm tra nội dung HTML, bản văn bản và từng mã QR.

## Gửi thư demo

Chạy script trên máy của Core với `CORE_SERVICE_PRIVATE_KEY_FILE`, `CORE_TO_NOTIFICATION_API_KEY`, `MAIL_DEMO_RECIPIENT`, `MAIL_ACTION_ORIGIN` và `NOTIFICATION_BASE_URL=http://localhost:3002/api/v1`. Chỉ script cần khóa riêng. Không cấp khóa riêng cho Notification.

```powershell
node --env-file=.env.demo-email scripts/demo-email.mjs verify
node --env-file=.env.demo-email scripts/demo-email.mjs reset
$key = [guid]::NewGuid().ToString()
node --env-file=.env.demo-email scripts/demo-email.mjs ticket $key
node --env-file=.env.demo-email scripts/demo-email.mjs ticket $key
node --env-file=.env.demo-email scripts/demo-email.mjs ticket-account
```

Với Mailpit, năm lệnh trên tạo bốn thư. Hai lần gọi `ticket` trả cùng ID, chỉ tạo một thư vé Guest. `ticket-account` kiểm tra vé không có mã đặt vé. Link và mã vé demo dùng dữ liệu giả lập, không đổi mật khẩu hay cho phép vào rạp.

Để thử inbox thật, đổi transport sang `resend`, đặt địa chỉ gửi hợp lệ và cấu hình đúng người nhận thử nghiệm. Khởi động lại service và dùng key mới cho mỗi sự kiện mới. Production yêu cầu Resend, inbox demo và origin HTTPS. Không dùng lại key đã gửi qua Mailpit cho Resend.

## Seed Notification

Sau khi nạp schema Notification theo Database Contract, chạy
[`seed-notification.sql`](../../database/seed-notification.sql) trên DB demo/test
bằng SQL Editor hoặc bằng `psql` từ thư mục gốc repository.

```bash
psql "$NOTIFICATION_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed-notification.sql
```

File chỉ ghi vào `cinema_notification.notification_jobs` với ba fixture lịch sử.
`verify_email` và `ticket_issued` ở trạng thái `sent`, còn `reset_password`
đã hết bốn lượt gửi. Fixture vé dùng UUID của outbox và booking demo số 1,
với metadata `bookingId` và `seatLabels`. Chạy lại giữ các job đã có theo
`idempotency_key`. N2 có thể dùng file này thay block Notification của seed starter
khi tích hợp.

### Kiểm thử tự động

Chạy từ thư mục gốc repository.

**Unit và API tests:**

```bash
npx vitest run services/notification/test
```

**Kiểm thử bảo mật API:**

```bash
npx vitest run services/notification/test/notification-api.test.js
```

**PostgreSQL integration tests:**

```bash
npx vitest run --no-file-parallelism services/notification/test/notification-postgres.integration.test.js
```

Đặt `NOTIFICATION_TEST_DATABASE_URL` trỏ tới PostgreSQL local riêng, tên database kết thúc bằng `_test`.

Nếu thiếu biến môi trường này, các test PostgreSQL sẽ bị skip.

**Kiểm tra OpenAPI:**

```bash
npm run contracts:check
npm run contracts:lint
```

**Các trường hợp kiểm thử chính:**

- API key không hợp lệ.
- JWT sai chữ ký, issuer, audience, scope hoặc hết hạn.
- Payload và email action origin không hợp lệ.
- Idempotency mismatch và request trùng.
- Concurrent requests.
- Retry, timeout và provider failure.
- Startup recovery.
- Không lưu credential bí mật trong database.

Kết quả PASS/SKIP phải được ghi nhận theo lần chạy thực tế, không lấy kết quả cũ làm bằng chứng cho commit mới.

### Kết quả kiểm thử ngày 13/12/2026

| Phạm vi | Kết quả |
|---|---|
| Tự động | 51 test Notification đạt, gồm 12 test API với PostgreSQL 17. Provider trong các ca timeout và mất kết nối DB được giả lập. |
| Mailpit trên localhost | 5 request tạo 4 thư. Đã giải mã độc lập cả 4 PNG của hai thư vé và kiểm tra mã chữ, ghế, trường hợp có và không có mã đặt vé. |
| Restart tiến trình thật | Ngắt Notification khi đang chờ SMTP, khởi động lại và kiểm tra job chuyển từ `processing` về `pending` với cùng ID và số lượt. Gửi thành công, restart lần nữa rồi gửi lại cùng key. Mailpit chỉ nhận một thư. |
| Inbox demo Resend | Gửi một thư cho mỗi template. Gọi lại cùng key vé trả 200, tổng cộng 3 lượt gọi provider được chấp nhận. Người nhận xác nhận đủ 3 thư, có QR và mã chữ. |

Xem [OpenAPI](../../contracts/openapi.notification.json) và [hướng dẫn triển khai](../../docs/runbooks/deploy-free-and-email.md).
