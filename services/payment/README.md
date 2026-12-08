# Payment Service

## Chức năng

Core yêu cầu thu tiền vé theo đơn. Payment mô phỏng kết quả giao dịch, xử lý hoàn tiền và thông báo kết quả về Core bằng webhook. Core quản lý đơn, kho ghế và vé. Các dịch vụ trao đổi tham chiếu qua REST, không FK/join xuyên schema. N4 sở hữu Payment và xác thực webhook tại Core rồi forward handler Booking của N3; N1 sở hữu Notification runtime. Database Contract là nguồn chuẩn schema đích; SQL hiện tại chỉ là starter.

## Endpoint

| POST dưới `/api/v1` | Caller → receiver | Scope | Thành công |
|---|---|---|---|
| `/internal/payments` | Core → Payment | `payments:create` | 201, DTO giao dịch hiện tại |
| `/internal/payments/{paymentId}/simulations` | Core → Payment | `payments:simulate` | 202, đã nhận kết quả mô phỏng |
| `/internal/payments/{paymentId}/refunds` | Core → Payment | `payments:refund` | 202, đã nhận yêu cầu hoàn |
| `/internal/payment-events` | Payment → Core | `payment-events:write` | 200, đã tiếp nhận event |

## Bảng dữ liệu

Schema `cinema_payment` sở hữu `payments`, `refunds` và `webhook_deliveries`. `payments` có UNIQUE `attempt_ref`, `booking_ref`; `refunds` có UNIQUE `refund_ref`, `payment_id`. Không lưu generic request key/hash/snapshot. Chỉ Hold và Notification yêu cầu `Idempotency-Key`. Delivery lưu event cần chuyển tới Core. [Payments](src/modules/payments/README.md) · [Refunds](src/modules/refunds/README.md) · [Webhooks](src/modules/webhooks/README.md)

## Kiểm thử

Smoke test kiểm request mẫu và response HTTP qua mock Payment trên cổng 4011. Starter Payment hiện cung cấp health/readiness. Kiểm thử tích hợp với DB test và Core mock bao gồm tạo đồng thời, timeout, sự kiện trùng và đối soát theo API-03/API-04, SEC-07 và QA-01/02. [Lệnh smoke](../../docs/evidence/payment-notification-smoke.md#chạy-smoke-local)
