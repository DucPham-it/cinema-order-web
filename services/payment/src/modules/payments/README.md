# Payments

## Chức năng

Core cấp `attemptRef` cho một lần thanh toán. Payment tạo giao dịch VND có số tiền dương và hạn trong tương lai, trả ID giao dịch. Khi mô phỏng, Payment khóa giao dịch pending, ghi outcome và delivery trong cùng transaction. Core xử lý webhook để quyết định phát vé.

## Endpoint

- `POST /api/v1/internal/payments` nhận `bookingRef`, `attemptRef`, `amountVnd`, `currency`, `expiresAt` và `Idempotency-Key`. Cùng key và payload trả kết quả 201 ban đầu. Key cũ với payload khác trả 409 `IDEMPOTENCY_MISMATCH`.
- `POST /api/v1/internal/payments/{paymentId}/simulations` nhận `outcome` là `succeeded` hoặc `failed`. Cùng outcome đã chốt trả lại 202. Outcome xung đột trả 409.

## Bảng dữ liệu

`payments.id` là `paymentId` trong webhook. `attempt_ref` nhận diện lần thanh toán do Core tạo. `booking_ref` trỏ tới đơn theo contract liên dịch vụ. `webhook_deliveries` lưu event khi kết quả được chốt.

## Kiểm thử

Smoke test dùng `createPayment.body` từ fixture và kiểm HTTP 201, trạng thái pending. Kiểm thử tích hợp bao gồm hết hạn, request đồng thời cùng key và hai outcome xung đột theo API-03, DB-02 và QA-01/02. [Fixture và lệnh smoke](../../../../../docs/evidence/payment-notification-smoke.md)
