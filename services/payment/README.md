# Payment Service

Payment nhận yêu cầu từ Core để mô phỏng thu tiền, hoàn toàn phần và gửi kết quả qua webhook. Core quản lý đơn, ghế và vé.

| POST dưới `/api/v1` | Caller → receiver | Scope | Thành công |
|---|---|---|---|
| `/internal/payments` | Core → Payment | `payments:create` | 201, DTO hiện tại |
| `/internal/payments/{paymentId}/simulations` | Core → Payment | `payments:simulate` | 202, đã tiếp nhận |
| `/internal/payments/{paymentId}/refunds` | Core → Payment | `payments:refund` | 202, đã tiếp nhận |
| `/internal/payment-events` | Payment → Core | `payment-events:write` | 200, Core đã tiếp nhận |

## Cấu hình và dữ liệu

Payment cần `PAYMENT_DATABASE_URL`, `CORE_BASE_URL`, `CORE_TO_PAYMENT_API_KEY`, `CORE_SERVICE_PUBLIC_KEY` hoặc file khóa tương ứng, `PAYMENT_TO_CORE_API_KEY`, `PAYMENT_SERVICE_PRIVATE_KEY` hoặc file khóa tương ứng, và `PAYMENT_WEBHOOK_HMAC_SECRET`. Dùng cùng `SERVICE_TOKEN_ISSUER` cho hai bên. Đặt `PAYMENT_SIMULATION_ENABLED=true` trong môi trường demo cần mô phỏng. API công bố Swagger UI tại `/docs` và OpenAPI tại `/openapi.json`.

Ba bảng `payments`, `refunds`, `webhook_deliveries` thuộc `cinema_payment`. Chạy Payment bằng baseline W2 theo [Database Contract](../../docs/design/database-contract.md#4-payment--schema-riêng). SQL starter có cấu trúc tuần trước. N2 tích hợp seed và baseline, N5 cấu hình Compose. Vận hành một tiến trình Payment và dừng tiến trình cũ trước khi khởi động bản mới để phục hồi queue đúng DB-06.

[Payments](src/modules/payments/README.md) · [Refunds](src/modules/refunds/README.md) · [Webhooks](src/modules/webhooks/README.md) · [Jobs](src/modules/jobs/README.md)

## Kiểm thử

Từ thư mục gốc, chạy lệnh dưới đây với PostgreSQL loopback và một database trống `cinema_payment_test`. Bộ test tự tạo schema, chạy seed và dọn schema do chính bộ test tạo. Thay URL ví dụ bằng thông tin kết nối của database kiểm thử riêng.

```bash
PAYMENT_TEST_DATABASE_URL=postgresql://cinema_test@127.0.0.1:55442/cinema_payment_test \
  npx vitest run services/payment/test packages/contracts/test/payment-schema.test.js
```

Bộ test vận hành các route Express bằng Supertest, kiểm thao tác đồng thời trên DB, chữ ký webhook và lưu trạng thái delivery. Seed bàn giao cho N2 ở [payment-seed.js](test/fixtures/payment-seed.js). N5 có thể đăng ký các schema và metadata qua `paymentModules` với baseline Core và Payment.
