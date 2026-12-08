# Notification Jobs

## Chức năng

Ba template; actionUrl thuộc MAIL_ACTION_ORIGIN, HTTPS cloud, không userinfo, demo recipient allowlist.

| Template | Data | Mẫu email |
|---|---|---|
| verify_email | actionUrl | Xác thực Customer 24h |
| reset_password | actionUrl | Đặt lại mật khẩu Customer 30m |
| ticket_issued | bookingId, bookingCode nullable, 1–8 tickets (seatLabel, qrToken) | QR PNG canonical 8 ký tự, chữ 4-4; Guest có code, Customer null |

Không staff_activation. QR fixture chỉ minh họa định dạng, không bảo đảm HMAC hợp lệ.

## Endpoint

POST /api/v1/internal/notifications: auth/validate trước dedup, UNIQUE idempotency_key + short transaction SELECT FOR UPDATE. So template, recipient normalize và metadata (bookingId, seatLabels đúng thứ tự). Khác metadata 409 IDEMPOTENCY_MISMATCH; cùng metadata sent 200 có providerMessageId, processing 202 chỉ id/status. Core giữ toàn payload bất biến; không phát hiện đổi chỉ credential. 202 không coi là sent, poll cùng UUID không tính lượt provider. Provider fail 503; hết retry/window 409. Retry cùng ID/payload/provider key; email mới UUID mới.

## Bảng dữ liệu và recovery

notification_jobs.data chỉ {} cho verify/reset, {bookingId, seatLabels} cho ticket; không requestHash/raw credential. Một process thật, request-driven, không worker giữ plaintext. Trước listen sau khi process cũ dừng reset processing → pending giữ attempts/next_attempt_at/identity; không reset sent/failed. Claim short transaction, tăng attempts trước I/O; timeout provider 10s, 1+3 lượt backoff 5/30/120s, dừng email hết TTL/window23h hoặc terminal 409; failed/log, không mở lại. Không lease/fencing/advisory lock. Không hứa exactly-once SMTP. Job starter thiếu metadata fail closed, không tự gửi lại.

## Kiểm thử

T1 fixture 3 template và smoke 200/202; T2+ validate auth/origin/recipient, dedup concurrent, metadata mismatch, provider fail, polling, restart giữ attempts/ID, terminal, QR, window23h (API-11, DB-06, SEC-07, QA-01/02). [Fixture](../../../../../docs/evidence/payment-notification-smoke.md).
