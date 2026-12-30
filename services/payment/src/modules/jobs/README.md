# Chính sách retry Payment

Xác định lỗi tạm thời, thời gian thử lại và giới hạn của việc gửi webhook.

## Giao diện

`retry-policy.js` là giao diện nội bộ của worker Payment.

## Dữ liệu

Lịch thử lại được áp dụng cho bản ghi `cinema_payment.webhook_deliveries`.

## Kiểm thử

Chạy từ thư mục gốc.

```sh
npx vitest run services/payment/test/queue-worker.test.js
```
