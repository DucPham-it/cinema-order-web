# Payment Service

Payment nhận yêu cầu từ Core để mô phỏng thu tiền, hoàn toàn phần và gửi kết quả qua webhook. Core quản lý đơn, ghế và vé.

| POST dưới `/api/v1` | Caller → receiver | Scope | Thành công |
|---|---|---|---|
| `/internal/payments` | Core → Payment | `payments:create` | 201, DTO hiện tại |
| `/internal/payments/{paymentId}/simulations` | Core → Payment | `payments:simulate` | 202, đã tiếp nhận |
| `/internal/payments/{paymentId}/refunds` | Core → Payment | `payments:refund` | 202, đã tiếp nhận |
| `/internal/payment-events` | Payment → Core | `payment-events:write` | 200, Core đã tiếp nhận |

## Cấu hình và dữ liệu

Payment dùng `PORT` do Render cấp và `PAYMENT_PORT` khi chạy local. Payment cần `PAYMENT_DATABASE_URL`, `CORE_BASE_URL`, `CORE_TO_PAYMENT_API_KEY`, `CORE_SERVICE_PUBLIC_KEY` hoặc file khóa tương ứng, `PAYMENT_TO_CORE_API_KEY`, `PAYMENT_SERVICE_PRIVATE_KEY` hoặc file khóa tương ứng, và `PAYMENT_WEBHOOK_HMAC_SECRET`. Dùng cùng `SERVICE_TOKEN_ISSUER` cho hai bên. Đặt `PAYMENT_SIMULATION_ENABLED=true` trong môi trường demo cần mô phỏng. API công bố Swagger UI tại `/docs` và OpenAPI tại `/openapi.json`.

Đặt `CORE_BASE_URL` bằng origin của Core hoặc URL kết thúc bằng `/api/v1`. Production yêu cầu HTTPS. Payment tự ghép đường dẫn `/api/v1/internal/payment-events` và từ chối URL chứa thông tin đăng nhập, query, fragment hoặc đường dẫn khác. `DOWNSTREAM_TIMEOUT_MS` giới hạn mỗi lượt gửi, mặc định 15.000 ms, nhận số nguyên từ 1 đến 30.000 ms.

Ba bảng `payments`, `refunds`, `webhook_deliveries` thuộc `cinema_payment`. Dùng [migration W3](../../database/migrate-w3.mjs) và [seed W3](../../database/seed-w3.mjs) theo [Database Contract](../../docs/design/database-contract.md#4-payment--schema-riêng). Vận hành một tiến trình Payment và dừng tiến trình cũ trước khi khởi động bản mới để phục hồi queue đúng DB-06.

API trả `429 RATE_LIMITED` kèm `RateLimit` và `Retry-After` khi hết quota. Cửa sổ một giây cho phép 20 request/IP với lưu lượng không khớp API key, 120 request có key Core trên toàn API và 60 request đã xác thực cho từng route tạo thanh toán, mô phỏng hoặc hoàn tiền. `/health` và Swagger nằm ngoài quota. Core giữ cơ chế retry của outbox và mã tham chiếu định danh giao dịch.

[Payments](src/modules/payments/README.md) · [Refunds](src/modules/refunds/README.md) · [Webhooks](src/modules/webhooks/README.md) · [Jobs](src/modules/jobs/README.md)

## Kiểm thử

Từ thư mục gốc, chạy lệnh dưới đây với PostgreSQL loopback và một database trống `cinema_payment_test`. Bộ test tự tạo schema, chạy seed và dọn schema do chính bộ test tạo. Thay URL ví dụ bằng thông tin kết nối của database kiểm thử riêng.

```bash
PAYMENT_TEST_DATABASE_URL=postgresql://cinema_test@127.0.0.1:55442/cinema_payment_test \
  npx vitest run services/payment/test packages/contracts/test/payment-schema.test.js
```

Bộ test vận hành các route Express bằng Supertest, kiểm thao tác đồng thời trên DB, chữ ký webhook và lưu trạng thái delivery. Seed bàn giao cho N2 ở [payment-seed.js](test/fixtures/payment-seed.js). [Registry OpenAPI](../../packages/contracts/registry/modules.mjs) đã nạp `paymentModules` cho Core và Payment. Chạy `npm run contracts:check` để kiểm tra sai lệch.

## Tích hợp Tuần 3

Core luôn mount các route Booking/Tickets. Core yêu cầu `PAYMENT_BASE_URL` khi khởi động để tạo Payment client cho Booking và outbox worker. Webhook dùng handler Booking của Core; khi bật Payment, cấu hình đầy đủ thông tin xác thực theo cả hai hướng. Core cần khóa riêng Ed25519 của Core và khóa công khai của Payment. Payment cần khóa riêng Ed25519 của Payment và khóa công khai của Core. Hai bên dùng chung `SERVICE_TOKEN_ISSUER`, cặp API key theo đúng hướng gọi và `PAYMENT_WEBHOOK_HMAC_SECRET` riêng cho webhook. Dùng file PEM hoặc biến môi trường tương ứng. URL service cần dùng HTTPS ở môi trường production.

- Kiểm tra `GET /health` của Core và Payment trả 200 trước khi đặt vé. Payment tự phục hồi các delivery `processing` trước khi nhận request. Core khởi động Auth outbox và Booking outbox trên hai tập job riêng.
- Smoke có phí chạy tới khi Core trả HTTP 200 với `data.accepted = true` và bản ghi delivery chuyển sang `sent`. Đối chiếu `X-Request-Id` trên từng lượt REST. Webhook sử dụng event ID làm request ID ổn định qua các lần retry.
- N5 nạp baseline PostgreSQL 17 của N2, cấu hình URL và secrets trên môi trường đích, xác nhận tiến trình Payment cũ đã dừng trước khi mở tiến trình mới và chạy lại smoke. [Minh chứng W3-N4](../../docs/evidence/w3-n4.md)

### Smoke HTTP với hai database test riêng

Tạo hai database loopback trống, tên `cinema_w3_core_test` và `cinema_w3_payment_test`. Bộ test tự tạo schema fixture và dọn các schema đã tạo. Ví dụ dùng cổng 55442, thay bằng URL kết nối test thực tế:

```bash
W3_CORE_TEST_DATABASE_URL=postgresql://cinema_test@127.0.0.1:55442/cinema_w3_core_test \
W3_PAYMENT_TEST_DATABASE_URL=postgresql://cinema_test@127.0.0.1:55442/cinema_w3_payment_test \
  npx vitest run services/payment/test/core-payment.integration.test.js
```

Fixture chỉ dùng để kiểm tra smoke Core–Payment và chạy riêng với test seed/baseline của N2.

### Playwright Guest và Customer trên Compose

Export `W3_SEED_PASSWORD` trong shell hiện tại (ít nhất 8 ký tự, tối đa 72 byte). Khởi động stack PostgreSQL/SPA/Core/Payment/Notification cô lập với migration và seed N2. Runner sinh khóa Ed25519 và secret riêng cho stack.

```bash
export W2_MIGRATE_SCRIPT=database/migrate-w3.mjs
export W2_SEED_SCRIPT=database/seed-w3.mjs
node scripts/w2-compose.mjs
fixture_env="$(mktemp)"
docker compose -f docker-compose.w2-test.yml run --rm --no-deps -T initialize \
  node scripts/seed-booking-e2e-fixtures.mjs > "$fixture_env"
set -a
. "$fixture_env"
set +a
rm "$fixture_env"
npm run test:e2e:compose -- booking-flow.spec.js
```

Fixture tạo suất paid/free, tài khoản Customer đã xác thực và suất riêng cho từng ca. Chạy lại bước fixture để có ghế trống trước mỗi lượt Playwright. Sau khi triển khai, chạy `curl --fail --silent --show-error "$PAYMENT_ORIGIN/health"` với origin Render của Payment. Kiểm tra `/health` của Core và Notification cùng lượt; dùng các kết quả kiểm thử local/Compose và log `X-Request-Id` để đối chiếu webhook trên môi trường do N5 triển khai.

## Tuần 4

[Kiểm thử Payment, replay khi mất kết nối, hoàn tiền và SMTP local](../../docs/evidence/w4-n4.md).
