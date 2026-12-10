# Refunds

## Chức năng

Core yêu cầu hoàn toàn bộ một khoản đã thu với lý do `booking_cancellation`, `late_payment` hoặc `duplicate_payment`. Payment mô phỏng hoàn tiền tự động. Thành công chuyển refund sang succeeded, cập nhật payment và phát `refund.succeeded`. Hết lượt tự động thì ghi failed và phát `refund.failed`.

## Endpoint

`POST /api/v1/internal/payments/{paymentId}/refunds` nhận `refundRef`, `amountVnd`, `reason` và `Idempotency-Key`. HTTP 202 trả `refundId`, `refundRef` và trạng thái pending. Gửi lại cùng key, payment và payload trả kết quả cũ. Đổi payload với key cũ trả 409 `IDEMPOTENCY_MISMATCH`.

## Bảng dữ liệu

`refunds.payment_id` liên kết với `payments.id`. Theo schema đích, mỗi payment có tối đa một refund. `refund_ref`, key, request hash và số tiền cố định qua các lần thử. Khi retry vận hành một refund failed, dùng lại bản ghi và `refundRef`. Delivery mang cả `refundId` và `refundRef`.

## Kiểm thử

Kiểm tra fixture đối chiếu response 202 với hai webhook refund. Kiểm thử tích hợp bao gồm hoàn toàn phần, xung đột key, hết lượt do lỗi và retry cùng refundRef theo API-03, DB-06 và QA-01/02. [Kiểm tra fixture](../../../../../docs/evidence/payment-notification-smoke.md#kiểm-tra-lại-từ-thư-mục-gốc-repo)
