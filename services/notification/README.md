# Notification Service

## Chức năng

Core tạo token hành động hoặc phát hành vé, rồi gửi payload email cho Notification. Notification dựng nội dung, đính kèm QR cho vé và ghi kết quả gửi. Core outbox chịu trách nhiệm retry yêu cầu gửi mail. [Module Jobs](src/modules/jobs/README.md)

## Endpoint

`POST /api/v1/internal/notifications` nhận `template`, `recipient` và `data`. Core gửi API key, service JWT Ed25519 có scope `notifications:send` và `Idempotency-Key`. HTTP 200 báo đã gửi, 202 báo đang xử lý, 409 báo xung đột hoặc hết retry, 503 báo lỗi nhà cung cấp email.

## Bảng dữ liệu

Schema `cinema_notification` sở hữu `notification_jobs`. Job lưu key, hash yêu cầu, template, recipient, trạng thái và ID từ nhà cung cấp. Core sở hữu booking, vé và token. Notification chỉ dùng link/QR trong bộ nhớ để dựng email.

## Kiểm thử

Smoke test gửi cùng payload vé và key đến mock cổng 4012, chọn hai response mẫu 200 và 202. Kiểm thử tích hợp bao gồm bốn template, xác thực dịch vụ, idempotency và lỗi provider theo API-11, SEC-07 và QA-01/02. [Smoke local](../../docs/evidence/payment-notification-smoke.md#chạy-smoke-local) · [Runbook email](../../docs/runbooks/deploy-free-and-email.md)
