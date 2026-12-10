# Webhooks

## Chức năng

Payment công bố kết quả thu hoặc hoàn tiền. Core xác thực và đối chiếu tham chiếu, số tiền và currency trước khi cập nhật booking.

| Sự kiện và điều kiện | Core xử lý |
|---|---|
| `payment.succeeded`, đơn pending còn hạn và vẫn giữ đủ ghế | Xác nhận đơn, chuyển ghế sang sold, phát vé và ghi outbox email trong cùng transaction. |
| `payment.failed`, đơn còn pending | Chuyển đơn sang payment_failed và nhả đúng ghế đang giữ của đơn. Event fail cũ đến sau khi đã xác nhận đơn giữ nguyên kết quả đã chốt. |
| `payment.succeeded`, khoản thu hợp lệ đến sau khi đơn hết hạn, đã hủy hoặc đã nhả ghế | Ghi nhận khoản thu muộn và yêu cầu hoàn toàn phần với `late_payment`. Không phát vé. |
| Webhook báo số tiền lớn hơn giá trị đơn, ví dụ 180.000 VND cho đơn 160.000 VND | Trả 409 `PAYMENT_RECONCILIATION_REQUIRED` và giữ trạng thái để đối soát. Khi xác minh có một khoản thu trùng riêng biệt, hoàn toàn phần khoản thu đó với `duplicate_payment`. Contract hiện tại chỉ hỗ trợ hoàn toàn phần. |
| Gửi lại cùng khoản thu đã xử lý | Cùng identity kinh tế và dữ liệu nhất quán trả 200, kể cả khi eventId mới. Không phát thêm vé, email hay refund. |
| `refund.succeeded` đúng refund của đơn cancellation_pending | Với `booking_cancellation`, hủy đơn và nhả ghế sold. Với khoản thu muộn/thừa, chỉ ghi nhận hoàn tiền cho khoản tương ứng. |
| `refund.failed` | Ghi kết quả lỗi. Đơn đang chờ hoàn tiếp tục ở cancellation_pending và giữ ghế sold. |

## Endpoint

`POST /api/v1/internal/payment-events` tại Core yêu cầu `X-API-Key`, `Authorization: Bearer <service_jwt>` Ed25519 (đúng issuer, audience, scope, TTL tối đa 60 giây), `X-Webhook-Timestamp` và `X-Webhook-Signature`. HMAC-SHA256 dạng hex ký trên timestamp ASCII, dấu chấm và nguyên bytes của body. Timestamp là epoch giây với độ lệch tối đa 300 giây.

Cùng eventId và body trả lại 200. Cùng eventId nhưng body khác trả 409 `EVENT_PAYLOAD_MISMATCH`. Lỗi đối soát 409 dừng retry tự động. Timeout hoặc 5xx giữ nguyên eventId và body, ký lại với timestamp mới. Sau lần đầu, thử thêm tối đa ba lần, cách 5/30/120 giây. Lease 60 giây cho phép worker khác tiếp tục sau restart. Chỉ worker còn quyền claim mới được chốt kết quả delivery.

## Bảng dữ liệu

| Trường | Chủ sở hữu và ánh xạ |
|---|---|
| bookingId → bookingRef | Core sở hữu đơn. Payment lưu ID đó ở `payments.booking_ref`. |
| attemptRef → paymentId | Core cấp ID lần thử. Payment cấp `payments.id` cho giao dịch của lần thử đó. |
| paymentId → eventId | Payment ghi event vào `webhook_deliveries` cùng transaction chốt kết quả. Mỗi event có ID riêng. |
| eventId → kết quả Core | Core ghi `processed_payment_events` với payload hash trong transaction cập nhật nghiệp vụ. Ràng buộc thành công theo paymentId/refundId chống ghi nhận kinh tế hai lần. |

## Kiểm thử

Smoke test gửi fixture `payment.succeeded` tới mock Core cổng 4010 và kiểm `200 accepted`. Kiểm thử bên gửi dùng Core mock để mô phỏng 200, 409 và timeout. Kiểm thử tích hợp với Core thật bao gồm replay, sai số tiền hoặc tham chiếu, và trạng thái ghế, vé, outbox sau xử lý. Áp dụng API-04, SEC-07, DB-03/06, QA-01/02. [Smoke local](../../../../../docs/evidence/payment-notification-smoke.md#chạy-smoke-local)
