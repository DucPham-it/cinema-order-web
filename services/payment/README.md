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

Ba bảng `payments`, `refunds`, `webhook_deliveries` thuộc `cinema_payment`. Chạy Payment bằng baseline W2 theo [Database Contract](../../docs/design/database-contract.md#4-payment--schema-riêng). SQL starter có cấu trúc tuần trước. N2 tích hợp seed và baseline, N5 cấu hình Compose. Vận hành một tiến trình Payment và dừng tiến trình cũ trước khi khởi động bản mới để phục hồi queue đúng DB-06.

[Payments](src/modules/payments/README.md) · [Refunds](src/modules/refunds/README.md) · [Webhooks](src/modules/webhooks/README.md) · [Jobs](src/modules/jobs/README.md)

## Kiểm thử

Từ thư mục gốc, chạy lệnh dưới đây với PostgreSQL loopback và một database trống `cinema_payment_test`. Bộ test tự tạo schema, chạy seed và dọn schema do chính bộ test tạo. Thay URL ví dụ bằng thông tin kết nối của database kiểm thử riêng.

```bash
PAYMENT_TEST_DATABASE_URL=postgresql://cinema_test@127.0.0.1:55442/cinema_payment_test \
  npx vitest run services/payment/test packages/contracts/test/payment-schema.test.js
```

Bộ test vận hành các route Express bằng Supertest, kiểm thao tác đồng thời trên DB, chữ ký webhook và lưu trạng thái delivery. Seed bàn giao cho N2 ở [payment-seed.js](test/fixtures/payment-seed.js). N5 có thể đăng ký các schema và metadata qua `paymentModules` với baseline Core và Payment.

## Tích hợp Tuần 3

Core luôn mount các route Booking/Tickets. Core yêu cầu `PAYMENT_BASE_URL` khi khởi động để tạo Payment client cho Booking và outbox worker. Webhook dùng handler Booking của Core; khi bật Payment, cấu hình đầy đủ thông tin xác thực theo cả hai hướng. Core cần khóa riêng Ed25519 của Core và khóa công khai của Payment. Payment cần khóa riêng Ed25519 của Payment và khóa công khai của Core. Hai bên dùng chung `SERVICE_TOKEN_ISSUER`, cặp API key theo đúng hướng gọi và `PAYMENT_WEBHOOK_HMAC_SECRET` riêng cho webhook. Dùng file PEM hoặc biến môi trường tương ứng. URL service cần dùng HTTPS ở môi trường production.

- Kiểm tra `GET /health` của Core và Payment trả 200 trước khi đặt vé. Payment tự phục hồi các delivery `processing` trước khi nhận request. Core khởi động Auth outbox và Booking outbox trên hai tập job riêng.
- Smoke có phí chạy tới khi webhook trả 200 và hàng delivery thành `sent`. Đối chiếu `X-Request-Id` trên từng lượt REST. Webhook sử dụng event ID làm request ID ổn định qua các lần retry.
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
