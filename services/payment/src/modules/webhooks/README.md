# Payment webhooks

Payment gửi `POST /api/v1/internal/payment-events` tới Core, dùng API key, service JWT Ed25519 và chữ ký HMAC của timestamp cùng bytes JSON. `cinema_payment.webhook_deliveries` giữ payload và định danh sự kiện. Khi retry, sender ký timestamp mới trên cùng payload. Core HTTP 200 ghi `sent`. Timeout, lỗi kết nối, HTTP 429 và HTTP 5xx được thử lại trong giới hạn bốn lượt. HTTP 409 ghi lỗi đối soát và kết thúc delivery.

Chạy bộ tích hợp bằng lệnh trong [README Payment](../../../README.md#kiểm-thử).
