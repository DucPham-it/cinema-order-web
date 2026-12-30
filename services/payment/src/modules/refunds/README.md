# Refunds

Nhận yêu cầu hoàn tiền từ Core, áp dụng idempotency và ghi sự kiện gửi trạng thái về Core.

## Giao diện

Các đường dẫn HTTP dưới `/api/v1`.

`POST /internal/payments/:paymentId/refunds`, scope `payments:refund`.

## Dữ liệu

`cinema_payment.refunds`, `cinema_payment.payments` và `cinema_payment.webhook_deliveries`.

## Kiểm thử

Chạy từ thư mục gốc.

```sh
npx vitest run services/payment/test/payment-api.integration.test.js services/payment/test/core-payment.integration.test.js
```
