# Payment Events

Nhận sự kiện thanh toán và hoàn tiền để cập nhật trạng thái đơn qua Booking. Kiểm tra service JWT, API key, timestamp, chữ ký trên request gốc và schema payload.

## Giao diện

Các đường dẫn HTTP dưới `/api/v1`.

`POST /internal/payment-events` dành cho Payment. Core xác nhận sự kiện hợp lệ và Booking xử lý idempotency.

## Dữ liệu

Module không sở hữu bảng. Dữ liệu được xử lý qua các bảng Booking và `payment_attempts` trong `cinema_core`.

## Kiểm thử

Chạy từ thư mục gốc.

```sh
npx vitest run services/api/test/payment-client.test.js services/payment/test/core-payment.integration.test.js
```
