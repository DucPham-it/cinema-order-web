# Payments

## Chức năng

Chỉ tạo mới khi amountVnd > 0, currency VND, expiresAt > now; free không gọi Payment. Core cấp attemptRef. Khi mô phỏng lock pending → succeeded/failed trước expiry, ghi outcome và event/delivery cùng transaction. Không gọi Core trong transaction.

## Endpoint

POST /api/v1/internal/payments nhận bookingRef, attemptRef, amountVnd, currency, expiresAt; không yêu cầu Idempotency-Key (header cũ bỏ qua). Retry cùng attemptRef và bookingRef/amount/currency/expiry khớp trả 201 DTO hiện tại; mismatch 409 IDEMPOTENCY_MISMATCH; bookingRef có attempt khác 409 ATTEMPT_ALREADY_EXISTS. POST /api/v1/internal/payments/{paymentId}/simulations chỉ demo, outcome succeeded/failed. Same outcome replay 202, khác 409 PAYMENT_OUTCOME_CONFLICT, pending hết hạn 409 PAYMENT_EXPIRED. 202 chưa xác nhận booking.

## Bảng dữ liệu

payments.id là Payment UUID khác attemptRef Core. UNIQUE attempt_ref và booking_ref, amount_vnd, currency, expires_at, status pending/succeeded/failed/refunded, outcome_at. Không request hash/response snapshot; webhook_deliveries ghi atomic với outcome.

## Kiểm thử

T1 fixture/mock 201/202/409; T2+ kiểm replay DTO hiện tại, concurrent same bookingRef, mismatch, expiry, outcome conflict, event atomic. API-03/04, DB-02/06, QA-01/02. [Fixture](../../../../../docs/evidence/payment-notification-smoke.md).
