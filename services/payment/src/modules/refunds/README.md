# Refunds

## Chức năng

Hoàn toàn bộ khoản đã thu, reason booking_cancellation hoặc late_payment. Một refund/payment. Refund mock xử lý pending đến hạn trong transaction, không có processing để reset. Lần đầu + 3 retry (5/30/120s), giữ refundRef. Thành công đổi refund succeeded, payment refunded, enqueue refund.succeeded atomic. Hết lượt refund failed + last_error_code + event refund.failed atomic; payment vẫn succeeded. Failed terminal: không retry thủ công/CLI/API, không reset attempts, không mở lại khi restart/replay, không tạo refund thứ hai. Retry delivery refund.failed độc lập với retry nghiệp vụ.

## Endpoint

POST /api/v1/internal/payments/{paymentId}/refunds nhận refundRef, amountVnd, reason; không Idempotency-Key. Lock payment, amount bằng toàn bộ khoản thu. Retry cùng refundRef/paymentId/amount/reason khớp trả 202 DTO hiện tại (refundId/refundRef/status). Mismatch 409 IDEMPOTENCY_MISMATCH; payment có refund khác 409 REFUND_ALREADY_EXISTS; không đủ điều kiện 409 REFUND_NOT_ALLOWED.

## Bảng dữ liệu

refunds FK payment_id, UNIQUE refund_ref và payment_id; amount_vnd, reason, status pending/succeeded/failed, attempts, next_attempt_at, last_error_code; index(status,next_attempt_at). Không generic key/hash/snapshot. Delivery mang refundId/refundRef.

## Kiểm thử

T1 fixture 202 và webhook; T2+ full amount, mismatch, concurrent, retry cùng identity, hết 4 lượt failed terminal, restart/replay không mở lại, event atomic và delivery retry riêng (API-03/04, DB-02/06, QA-01/02). [Fixture](../../../../../docs/evidence/payment-notification-smoke.md).
