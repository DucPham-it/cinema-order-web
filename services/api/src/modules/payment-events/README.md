# Payment events

`POST /api/v1/internal/payment-events` được gắn trước JSON parser và sau global limiter. Adapter kiểm tra API key, service JWT đúng issuer/audience/scope, chữ ký HMAC trên body nguyên gốc và timestamp, rồi kiểm tra schema. Khi đặt `PAYMENT_BASE_URL`, điểm vào Core khởi tạo Booking module và chuyển sự kiện đã xác thực tới handler của module này. Booking sở hữu bảng `processed_payment_events`, quy tắc đối soát và dedup trong transaction. Khi Booking trả lỗi tạm thời, adapter trả 5xx để Payment thử lại theo lịch. Booking xử lý replay trong transaction để hỗ trợ nhiều tiến trình nhận webhook.

Core cần `PAYMENT_TO_CORE_API_KEY`, `PAYMENT_WEBHOOK_HMAC_SECRET` và `PAYMENT_SERVICE_PUBLIC_KEY` hoặc `PAYMENT_SERVICE_PUBLIC_KEY_FILE`. Bộ test transport dùng Booking giả lập. [Lệnh kiểm thử](../../../../payment/README.md#kiểm-thử)
