# Notification Service

Gửi email xác thực, đặt lại mật khẩu và vé điện tử qua SMTP hoặc Resend. Core gửi job bằng API key, service JWT scope `notifications:send` và `Idempotency-Key`. Xem [quy tắc gửi và retry](src/modules/jobs/README.md).

## Giao diện và dữ liệu

`GET /health` kiểm tra kết nối và schema. `POST /api/v1/internal/notifications` nhận job nội bộ. Xem [OpenAPI](../../contracts/openapi.notification.json).

`cinema_notification.notification_jobs` lưu trạng thái, metadata an toàn và lịch retry. Chạy một tiến trình worker trên cùng một DB. Startup phục hồi job `processing` sau khi tiến trình cũ đã dừng.

## Chạy và kiểm thử

Dùng [Compose sandbox hoặc demo](../../README.md#cài-đặt-và-khởi-chạy) với Mailpit. Khi chạy riêng, cấu hình SMTP hoặc Resend, `MAIL_ACTION_ORIGIN`, khóa dịch vụ và URI DB từ [.env.example](../../.env.example) rồi chạy `npm run dev:notification`. Dùng `npm run demo:email` với cấu hình thử để gửi email demo.

```sh
npx vitest run services/notification/test test/notification.test.js
```

Suite PostgreSQL dùng DB test cô lập và cấu hình như [CI](../../.github/workflows/verify.yml).
