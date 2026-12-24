# N3 Tuần 3 · Kiểm chứng cục bộ trên PostgreSQL 17 và Core HTTP thật

Nhánh `feat/checkout-integration` tách từ `main` (`cc5accf`). Các thử nghiệm chạy trên PostgreSQL 17 cô lập (`tmpfs`, DB `cinema_w3_n3_test`, tách hoàn toàn khỏi demo/cloud) và Node v24.22.0. Khóa bí mật thử nghiệm chỉ truyền qua biến môi trường tạm thời của tiến trình test, không commit vào repository.

## 1. Tổng hợp kiểm chứng cục bộ

| Hạng mục | Lệnh thực thi | Kết quả |
|---|---|---|
| Migration & Seed idempotent | `node database/migrate-w3.mjs` (×2) và `node database/seed-w3.mjs` (×2) với `NODE_ENV=test` | Pass (chạy lại no-op, nạp thành công `seedBookingAndTickets` vào `cinema_core`) |
| Suite tích hợp PostgreSQL + Core HTTP thật của N3 | `TEST_DATABASE_URL=... npx vitest run services/api/test/week3-n3.postgres.test.js` | **13/13 Pass** (phủ `W3-N3-AC01`..`AC17`, `AC19`, và 2/4 ca race của `AC18`, kết hợp real `operations` check-in của N2) |
| Toàn bộ test suite repo (Node + Vitest + PostgreSQL thật) | `TEST_DATABASE_URL=... npm test` | **19/19** Node tests + **603/603** Vitest tests Pass (31 file pass, 1 file Notification PG skip) |
| OpenAPI drift & Redocly lint | `npm run contracts:check` & `npm run contracts:lint` | Pass (`3 specs match`, 0 lỗi Redocly) |
| Secret hygiene | `npm run check:secrets` | Pass (không rò secret trong repo/bundle) |
| API Coverage (V8) | `TEST_DATABASE_URL=... npm run coverage:api` & `npm run coverage:check` | **83.75%** toàn `services/api` (`1949/2327` dòng); `modules/booking`: **89.97%**; `modules/tickets`: **88.88%** |
| Benchmark API seats (`W3-N3-AC20`) | Đối chiếu báo cáo N2: [baseline](perf/t3-baseline-api-seats.md), [final cục bộ](perf/t3-final-api-seats.md) | **Đạt ngưỡng** (`p95 warm` baseline `7.610 ms`, final cục bộ `9.044 ms` < `100 ms`, 2 SQL/request) — không có issue trượt ngưỡng cần tối ưu thêm |

## 2. Chi tiết kiểm chứng theo AC (`W3-N3-AC01`..`AC21`)

- **Hợp đồng & Schema (`AC01`):** Đối chiếu trực tiếp `contracts/openapi.core.json`, `packages/contracts/schemas/booking-tickets.js` và `packages/contracts/registry/booking.mjs` (13 route): có đủ `X-Guest-Session`, `Idempotency-Key` tạo hold, `expectedVersion`/`holdVersion`, `paymentRequired`, DTO `Ticket` với `qrToken` canonical 8 ký tự nullable. `contracts:check` và `contracts:lint` xanh.
- **Payment webhook nghiệp vụ trên DB thật (`AC02`, `AC03`, `AC06`, `AC07`, `AC08`):**
  - Đã siết chặt `handlePaymentEvent` trong `services/api/src/modules/booking/{service,repository}.js`: bắt buộc `attemptRef`, bắt buộc `refundOutbox.payload.attemptRef === attempt.id` cho cả `refund.succeeded` và `refund.failed`, và xử lý duplicate `payment.succeeded` / `refund.succeeded` cùng định danh kinh tế trả `200 { duplicate: true }` kể cả khi có `eventId` mới — đồng thời ghi nhớ `payloadHash` của `eventId` mới đó để nếu replay chính `eventId` này với payload khác thì trả `409 IDEMPOTENCY_MISMATCH`.
  - Đã sửa nguyên nhân flaky của test outbox `W3-N3-AC10/11` trong `week3-n3.postgres.test.js` khi chạy chung DB đã seed: ghim `next_attempt_at = 2000-01-01T00:00:00Z` để `claimNextDueOutbox` (`ORDER BY next_attempt_at ASC`) luôn claim đúng job đang test ngay lượt đầu tiên.
  - `AC02`: Sai `amountVnd`, sai/thiếu `attemptRef`, sai `bookingRef`, sai `currency` đều trả `409 IDENTITY_MISMATCH`; đối chiếu snapshot PostgreSQL xác nhận `bookings`, `payment_attempts`, `showtime_seats`, `tickets`, `outbox_events`, `processed_payment_events` không hề thay đổi.
  - `AC03`: Webhook `payment.succeeded` hợp lệ (kể cả ca webhook đến sớm khi `external_payment_id IS NULL`) commit nguyên tử `confirmed`, `sold`, `tickets` (5 ký tự `ticket_public_code`), immutable `outbox_events` (`ticket_issued` không chứa raw `qrToken`/`bookingCode`) và `processed_payment_events`.
  - `AC06`: Replay `payment.succeeded` cùng `eventId`/payload hoặc `eventId` mới cùng định danh kinh tế trả `200` no-op, giữ đúng 1 vé và 1 dòng `processed_payment_events`; cùng `eventId` khác payload trả `409 IDEMPOTENCY_MISMATCH`.
  - `AC07`: `payment.succeeded` đến muộn sau khi đơn hết hạn và khách khác đã giữ lại ghế → ghi `processed_payment_events`, xếp hàng 1 outbox `payment.refund` (`reason = late_payment`), 0 vé phát hành, không đụng ghế của khách mới; `paymentId` khác đã bind trả `409`; `refund.succeeded` (`late_payment`) không nhả ghế của khách mới.
  - `AC08`: Hủy đơn paid `confirmed` `>= 120m` (gồm combo 100%) → `202 cancellation_pending`, vé `void`, ghế giữ `sold`. `refund.failed` (kể cả replay) giữ nguyên `cancellation_pending`/`sold`, `cancelled_at = null`, attempt không `refunded`. Các ca `refund.succeeded` sai `bookingRef`/`attemptRef`/`paymentId`/`refundRef`/`amountVnd`/`currency` hoặc `reason = late_payment` đều bị từ chối `409`. Chỉ `refund.succeeded` (`booking_cancellation`) khớp đầy đủ mới chuyển `cancelled` và nhả ghế `sold` 1 lần; duplicate không nhả ghế của khách mới.
  - *Lưu ý ranh giới N4:* Lớp nghiệp vụ Core và DB assertions trên PostgreSQL thật đã đạt 100% cục bộ. Phần **signed HMAC + Ed25519 JWT webhook transport** (`services/api/src/modules/payment-events/` và `services/payment/`) thuộc N4 chưa có trên `main`, sẽ ghép kiểm end-to-end ngay khi N4 bàn giao PR.
- **Hồi quy Tuần 2 trên Core API & PostgreSQL thật (`AC04`, `AC05`, `AC09`..`AC19`):**
  - `AC04`: `payment.failed` nhả ghế ngay; gọi lại `POST /bookings/:id/payments` trên cùng đơn failed trả `409 BOOKING_NOT_PAYABLE` (không tạo attempt thứ 2); tạo hold + booking mới trên cùng ghế thanh toán thành công.
  - `AC05`: Concurrent `Promise.all` cho `POST /holds`, `POST /bookings`, `POST .../payments`, `POST .../cancellations` trên PostgreSQL chỉ tạo đúng 1 bản ghi miền; auth kiểm trước state (`403` role vận hành, `404` sai chủ); replay hold terminal trả `409 HOLD_ALREADY_ACTIVE` không cấp lại token.
  - `AC09`: `PATCH /holds/:id` đổi ghế atomic giữ nguyên `holdId`/`expiresAt`/`holdToken`, tăng `version`; no-op giữ nguyên `version`/TTL; replay `POST /holds` trả trạng thái ghế đã PATCH cùng `holdToken`; lỗi ghế rollback giữ ghế cũ; hold `converted` trả `409 HOLD_NOT_ACTIVE`.
  - `AC10`: Kiểm forced collision `UNIQUE(ticket_public_code)` trên PostgreSQL thật: 9 lần trùng + lần 10 duy nhất thành công; 10/10 lần trùng trả `503 TICKET_ISSUANCE_FAILED` và rollback toàn bộ transaction confirm (0 booking confirmed thiếu vé). Restart với cùng `CORE_CREDENTIAL_KEY`/`TICKET_SECRET` tái tạo cùng mã; đổi `TICKET_SECRET` làm mất hiệu lực chữ ký vé cũ mà không ảnh hưởng `bookingCode`.
  - `AC11`: Guest lookup & Customer detail trả `qrToken` canonical 8 ký tự khi `confirmed` + `valid`, trả `null` sau khi **check-in thật qua `POST /api/v1/ticket-check-ins` của N2** (`checked_in`) hoặc sau hủy (`void`); `GET /operations/bookings/:id` không có trường `qrToken`; startup recovery (`processing → pending` giữ `attempts`) và retry worker dựng lại đúng payload `ticket_issued` bất biến dù vé đã `checked_in`.
  - `AC12`–`AC14`: Tranh ghế đồng thời `Promise.all` (1 `201`, 1 `409 SEAT_UNAVAILABLE`), multi-seat rollback toàn bộ, expiry `now >= expires_at` không hồi sinh, `DELETE /holds/:id` idempotent, chặn ghế lẻ giữa segment (`409 ORPHAN_SEAT`), cho phép mép/xuyên lối đi, tối đa 8 vị trí (ghế `couple` = 1, 9 ghế → `422`).
  - `AC15`–`AC17`: Đơn `0 VND` confirm atomic không gọi Payment (`paymentRequired: false`, 0 `payment_attempts`); hủy đơn `pending_payment` và đơn free `confirmed` trả `200` và nhả ghế ngay; giá chốt từ Core, từ chối trường giá client (`422`), snapshot bất biến kể cả khi đổi `price_rules`/`combos` sau đó; kiểm scope rạp Manager (`403`/`404`).
  - `AC18` *(chưa đủ ca)*: Đã kiểm race `PATCH` vs `POST /bookings` và `PATCH` vs `DELETE` dưới lock `FOR UPDATE` PostgreSQL giữ đúng bất biến kho ghế; còn thiếu ca race `PATCH` đồng thời với `POST /holds` và race tranh chấp với `expiry` trên PostgreSQL thật.
  - `AC19`: Admin hủy hỗ trợ (`POST /operations/bookings/:id/cancellations`) lưu `cancelled_by_user_id` + `cancellation_reason`, không override mốc `< 120m` (`409 CANCELLATION_NOT_ALLOWED`) hay vé đã `checked_in` qua N2 (`409 TICKET_ALREADY_USED`); Manager gọi trả `403`.

## 3. Bàn giao cho N1 / N4 / N5

- **Cho N1 (`services/api/src/app.js`):** Mount `createBookingModule({ db, auth, env, paymentClient, notificationClient })` vào `apiRouter`, gộp `bookingPaths` vào danh sách Swagger có triển khai, giữ `security.lookupLimiter` và `security.holdLimiter` trước router Booking.
- **Cho N4 (`services/api/src/modules/payment-events/`):** Forward payload event đã xác minh HMAC + Ed25519 JWT sang `bookingModule.handlePaymentEvent(event)` (bắt buộc đủ `eventId`, `type`, `paymentId`, `attemptRef`, `bookingRef`, `amountVnd`, `currency`, `occurredAt`, và thêm `refundId`, `refundRef`, `reason` cho sự kiện hoàn tiền).

## 4. Ghi chú review chéo (`W3-N3-AC21`)

Các ghi chú rà soát trên `main` (`b263880`) đúng phạm vi được phân công cho N3:

- **N1 (PR #30 `8da13d3`, PR #33 `bb969e0`):** Đã kiểm helper HMAC 5+3 (`TICKET_SECRET` độc lập `CORE_CREDENTIAL_KEY`), Notification dedup theo `Idempotency-Key` (`outbox_events.id`) + metadata `{bookingId, seatLabels}`, và tích hợp mount Booking + Payment client vào Core (`app.js`).
- **N2 (PR #29 `baefd7c`):** Đã kiểm thứ tự khóa `showtime → booking → ticket` trong check-in và chạy tích hợp thực tế `POST /ticket-check-ins` cùng hủy đơn/lookup trên PostgreSQL 17.
- **N4 (PR #36 `d4397b2`, PR #37 `23cab18`, PR #40 `b263880`):** Đã đối chiếu lớp `payment-events` transport forward sang `handlePaymentEvent`, xử lý webhook acknowledgement và giữ trạng thái checkout/refund; bổ sung siết chặt `refundOutbox.payload.attemptRef` và chống replay đổi payload trên `eventId` mới.
- **N5 (PR #28 `cc5accf`, PR #39 `238242d`):** Đã đối chiếu SeatMap/Booking Context tuân thủ giữ TTL khi PATCH, đăng ký OpenAPI 7 owner modules (`contracts:check` xanh) và xử lý nguyên nhân flaky ở test outbox `W3-N3-AC10/11` mà N5 ghi nhận trên PR #39.
