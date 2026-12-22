# Payment webhooks

Payment gửi `POST /api/v1/internal/payment-events` tới Core, dùng API key, service JWT Ed25519 và chữ ký HMAC của timestamp cùng bytes JSON. `cinema_payment.webhook_deliveries` giữ payload và định danh sự kiện. Khi retry, sender ký timestamp mới trên cùng payload. Trước khi ký, Payment kiểm tra schema và đối chiếu `eventId`, `paymentId` với bản ghi delivery. Nếu dữ liệu không khớp, worker dừng với `INVALID_STORED_EVENT`.

- Chỉ ghi `sent` khi Core trả HTTP 200 với JSON có `success: true`, `statusCode: 200` và `data.accepted: true`.
- HTTP 200 thiếu xác nhận hoặc trả JSON sai định dạng được ghi `WEBHOOK_INVALID_ACK`. Như với timeout, lỗi kết nối, HTTP 429 và 5xx, worker giữ nguyên event ID và thử lại tối đa ba lần theo [lịch retry](../jobs/retry-policy.js).
- HTTP 409 kết thúc delivery để đối soát.

Chạy bộ tích hợp bằng lệnh trong [README Payment](../../../README.md#kiểm-thử).
