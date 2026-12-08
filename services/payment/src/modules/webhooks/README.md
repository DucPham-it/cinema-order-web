# Webhooks

## Chức năng

Payment phát kết quả thu/hoàn; N4 xác thực tại Core rồi forward handler Booking N3. N3 sở hữu state/transaction. Không ghi xuyên schema.

| Event/điều kiện | Core xử lý |
|---|---|
| payment.succeeded pending còn hạn/đủ ghế | Confirm, sold, vé, outbox và processed event atomic |
| payment.failed pending | payment_failed, nhả đúng ghế; fail cũ không đảo confirmed |
| Success hợp lệ sau expired/payment_failed/cancelled hoặc mất ghế | Ghi thu, full refund late_payment, không vé/đụng ghế đơn khác |
| Sai refs/amount/currency hoặc paymentId khác ID đã bind | 409, log mask, không mutate/processed/revenue, không tự refund khoản thừa |
| Webhook trước response create | Lock showtime → booking → attempt; external_payment_id null và refs/amount/currency khớp thì bind paymentId, xử lý tiếp |
| Same eventId/body hoặc success cùng economic identity/dữ liệu | 200 no-op, không thêm vé/email/refund; eventId khác payload 409 EVENT_PAYLOAD_MISMATCH |
| refund.succeeded | Chỉ booking_cancellation đúng booking/attempt/payment/refundRef/amount/currency mới cancelled và nhả sold; late_payment chỉ ghi hoàn tương ứng |
| refund.failed | Terminal; cancellation_pending, sold, vé void, payment/attempt không refunded; không cancelled_at hoặc trừ doanh thu hoàn |

## Endpoint

POST /api/v1/internal/payment-events: X-API-Key timing-safe, Authorization Bearer service JWT Ed25519 issuer Payment/audience Core/scope payment-events:write/TTL ≤60s, X-Webhook-Timestamp epoch giây skew ≤300s, X-Webhook-Signature HMAC-SHA256 hex trên timestamp ASCII + dấu chấm + raw body. Canonicalize raw bytes một lần; retry cùng eventId/body, timestamp mới. Timeout/5xx retry 5/30/120s (1+3); 409 terminal failed/log. Không log secrets.

## Bảng dữ liệu và retry DB-03/06

bookingId → bookingRef UNIQUE; attemptRef Core → paymentId Payment, attempt_ref UNIQUE; paymentId/refundId/refundRef → eventId UNIQUE trong webhook_deliveries. Core processed_payment_events lưu payload/hash, identity, amount/currency/occurred_at; partial UNIQUE success theo payment_id/refund_id. Một process thật/service, mỗi queue refund/webhook một vòng tuần tự không chồng. Trước listen/worker, xác nhận process cũ dừng, UPDATE webhook_deliveries SET status='pending' WHERE status='processing'; giữ attempts/next_attempt_at/identity, không đụng sent/failed. Claim pending đến hạn và tăng attempts trước I/O transaction ngắn; không giữ connection qua HTTP. Không lease/fencing/advisory lock/SKIP LOCKED. Hết 4 lượt không gửi thêm; crash sau side effect retry cùng identity; refund mock pending không reset. N5 đảm bảo không deploy chồng.

## Kiểm thử

T1 [fixture và mock](../../../../../docs/evidence/payment-notification-smoke.md); T2+ auth/raw body/timestamp, replay, mismatch, early callback, timeout/5xx/409, restart sau claim, giữ attempts, terminal, invariant ghế/vé/outbox cùng N3 (API-04, SEC-07, DB-03/06, QA-01/02).
