# Payment Webhooks

Ký và gửi sự kiện thanh toán hoặc hoàn tiền. Retry dùng lại event ID và payload, tạo chữ ký với timestamp mới. Worker chỉ ghi gửi thành công khi Core xác nhận accepted.

## Giao diện

`POST /api/v1/internal/payment-events` trên Core. Request dùng service JWT, API key và chữ ký webhook.

## Dữ liệu

`cinema_payment.webhook_deliveries` giữ payload và trạng thái giao hàng. HTTP 409 kết thúc delivery để đối soát.

## Kiểm thử

Chạy từ thư mục gốc.

```sh
npx vitest run services/payment/test/webhook-config.test.js services/payment/test/queue-worker.test.js services/payment/test/core-payment.integration.test.js
```
