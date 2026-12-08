# Notification Service

## Chức năng

Core tạo credential/link/vé, gửi payload bất biến; Notification dựng email/QR PNG, gửi provider, lưu metadata/kết quả. N1 sở hữu runtime/seed Notification; N4 contract/mock T1 cùng N1/N3. Không giữ Core secrets hoặc tự sinh mã. [Jobs](src/modules/jobs/README.md).

## Endpoint

POST /api/v1/internal/notifications: template, recipient, data; API key + Ed25519 service JWT scope notifications:send; Idempotency-Key là UUID Core outbox. 200 sent có providerMessageId; 202 processing chỉ id/status, Core chưa sent, poll cùng ID không tính lượt gửi provider; 409 mismatch/hết retry; 503 provider fail.

## Bảng dữ liệu

cinema_notification.notification_jobs: UNIQUE idempotency_key, template, recipient normalize, data metadata không credential, status, attempts, next_attempt_at, timestamps, provider_message_id, last_error_code. Không requestHash/raw actionUrl/bookingCode/qrToken, lease/fencing. [Database Contract](../../docs/design/database-contract.md) là schema đích.

## Kiểm thử

T1 3 template, smoke mock 200/202; T2+ auth/schema/origin, metadata mismatch, provider fail, QR, recovery, terminal retry/window23h (API-11, SEC-07, DB-06, QA-01/02). [Evidence](../../docs/evidence/payment-notification-smoke.md).
