# Payment Service

## Chức năng

Payment mô phỏng thu/hoàn tiền, gửi webhook về Core. Core sở hữu booking, kho ghế, vé và projection doanh thu; không FK/join xuyên schema, giao tiếp REST. N4 sở hữu Payment và xác thực webhook tại Core rồi forward handler Booking N3; N1 sở hữu Notification runtime. [Database Contract](../../docs/design/database-contract.md) là nguồn chuẩn schema đích; SQL hiện tại chỉ là starter.

## Endpoint

| POST dưới /api/v1 | Caller → receiver | Scope | Thành công |
|---|---|---|---|
| /internal/payments | Core → Payment | payments:create | 201 DTO hiện tại |
| /internal/payments/{paymentId}/simulations | Core → Payment | payments:simulate | 202 processing, demo only |
| /internal/payments/{paymentId}/refunds | Core → Payment | payments:refund | 202 DTO hiện tại |
| /internal/payment-events | Payment → Core | payment-events:write | 200 accepted |

API key + Ed25519 service JWT đúng issuer/audience/scope, TTL ≤60s; webhook thêm timestamp/HMAC. Payment/refund không yêu cầu Idempotency-Key.

## Bảng dữ liệu

cinema_payment sở hữu payments (UNIQUE attempt_ref, booking_ref), refunds (UNIQUE refund_ref, payment_id), webhook_deliveries (UNIQUE event_id). Không generic request key/hash/snapshot. [Payments](src/modules/payments/README.md) · [Refunds](src/modules/refunds/README.md) · [Webhooks](src/modules/webhooks/README.md).

## Kiểm thử

T1 contract/mock [fixture và smoke](../../docs/evidence/payment-notification-smoke.md); T2+ kiểm DB, concurrent, mismatch, timeout, replay, refund terminal và startup recovery (API-03/04, DB-02/03/06, SEC-07, QA-01/02). Không triển khai worker/migration T1.
