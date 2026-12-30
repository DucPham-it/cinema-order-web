# Payment Service

Dịch vụ thanh toán mô phỏng, tạo yêu cầu hoàn tiền và gửi sự kiện về Core. Core truyền service JWT, API key và idempotency key cho thao tác tương ứng. Chạy một tiến trình worker trên cùng một DB để phục hồi hàng đợi khi khởi động.

## Giao diện và dữ liệu

| HTTP | Vai trò |
|---|---|
| `GET /health` | Kiểm tra DB |
| `POST /api/v1/internal/payments` | Khởi tạo payment |
| `POST /api/v1/internal/payments/:paymentId/simulations` | Xử lý kết quả mô phỏng |
| `POST /api/v1/internal/payments/:paymentId/refunds` | Ghi yêu cầu hoàn tiền |
| `POST /api/v1/internal/payment-events` trên Core | Gửi webhook có chữ ký |

Ba bảng `payments`, `refunds`, `webhook_deliveries` thuộc `cinema_payment`. Xem [OpenAPI](../../contracts/openapi.payment.json) và [các module](src/modules).

## Kiểm thử

Dùng [Compose](../../README.md#cài-đặt-và-khởi-chạy) để chạy cùng Core. Dịch vụ chạy riêng bằng `npm run dev:payment` với URI DB, URL Core và khóa theo [.env.example](../../.env.example). Bật `PAYMENT_SIMULATION_ENABLED` trong cấu hình demo.

```sh
npx vitest run services/payment/test
```

Suite PostgreSQL dùng các DB test riêng. Xem [thiết lập trong CI](../../.github/workflows/verify.yml) và [luồng E2E Compose](../../tests/e2e/README.md).
