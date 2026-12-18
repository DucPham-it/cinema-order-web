# Tickets Module — Phát hành Vé điện tử, Mã QR & Soát vé

> **Task ID:** `W1-N3` / `W2-N3` · **Owner:** N3 (Issuance/Lookup) · **Nhánh:** `feat/booking-and-tickets` · **Review:** N2 (tồn ghế & check-in), N4 (trạng thái thanh toán & email vé), N1 (quyền & credential)
>
> **Trạng thái Tuần 2 (`W2-N3`):** N3 đã triển khai đầy đủ Tickets issuance/lookup (`services/api/src/modules/tickets/{repository,service,routes}.js`), xử lý collision `UNIQUE(ticket_public_code)` (tối đa 10 lần), tái tạo `qrToken` canonical 8 ký tự qua helper N1 (`modules/credentials/crypto.js`), và immutable `ticket_issued` outbox. API `POST /ticket-check-ins` và `GET /operations/showtimes/:showtimeId/attendees` thuộc sở hữu N2 (`modules/operations/`).

---

## 1. Chức năng & Quy tắc nghiệp vụ

Tickets Module thuộc Core API Service (`services/api`), quản lý việc phát hành vé điện tử theo từng ghế đã bán, quy ước mã vé QR 8 ký tự, hiển thị mã vé theo quyền sở hữu, đồng bộ outbox gửi email vé (`ticket_issued`), danh sách khán giả suất chiếu và quy trình soát vé (check-in) một lần tại rạp.

### 1.1. Phân định trách nhiệm triển khai (Tuần 2–3)

| Phạm vi | Owner triển khai | Ghi chú |
|---|---|---|
| Phát hành vé (`tickets`), xử lý collision `ticket_public_code` (tối đa 10 lần), tái tạo `qrToken` khi Guest lookup / Customer detail, ghi immutable `outbox_events` (`ticket_issued`) & seed fixture Ticket | **N3** | N3 sở hữu `services/api/src/modules/tickets/{routes,service,repository}.js` cho issuance/lookup; không sửa API check-in của N2. |
| Helper mật mã `services/api/src/modules/credentials/crypto.js` (`issueCredential`, `verifyCredential`, `issueTicketPublicCode`, `deriveTicketQrToken`, `verifyTicketSignature`, `normalizeQrTokenInput`), rate limiter check-in (5 lỗi/5 phút/account) & Notification Service (`ticket_issued` email/QR PNG) | **N1** | Core-only `TICKET_SECRET` & `CORE_CREDENTIAL_KEY`; Notification không giữ khóa Core và chống trùng theo `Idempotency-Key` (`outbox_events.id`) + metadata không chứa credential. |
| API `POST /ticket-check-ins` và `GET /operations/showtimes/{showtimeId}/attendees`, cùng test phân quyền/concurrency check-in | **N2** | N2 triển khai trong `services/api/src/modules/operations/`, dùng helper & middleware của N1 và fixture vé của N3. |

### 1.2. Điều kiện phát hành vé & Quan hệ Đơn – Ghế – Vé

1. **Điều kiện phát hành:** Vé **chỉ** được phát hành khi đơn đặt vé chuyển sang trạng thái `confirmed`:
   - **Đơn trả phí (`totalVnd > 0`):** sau khi Core nhận và xác minh webhook `payment.succeeded` hợp lệ khi đơn còn `pending_payment`, `now < expires_at` và vẫn giữ đủ toàn bộ ghế.
   - **Đơn miễn phí (`totalVnd = 0`):** phát hành ngay trong cùng transaction tạo đơn (`POST /bookings`) mà không gọi Payment Service.
   - **Không bao giờ phát vé** khi `payment.failed`, đơn đã `expired`/`cancelled`, hoặc `payment.succeeded` đến muộn sau khi mất ghế (nhánh đó chuyển sang hoàn tiền `late_payment`).
2. **Quan hệ 1–1 theo từng ghế:** Mỗi bản ghi `booking_seats` (`booking_id`, `seat_id`) sinh **đúng 1 bản ghi `tickets`** (`UNIQUE(booking_id, seat_id)`). Ghế đôi (`couple`) là 1 vị trí bán và sinh 1 vé tương ứng.
3. **Tính nguyên tử (Atomic):** Chuyển `showtime_seats` → `sold`, `bookings` → `confirmed`, chèn đủ `tickets` (`valid`) và ghi `outbox_events` (`notification.send` với snapshot `ticket_issued`) phải hoàn tất trong **cùng 1 DB transaction**. Nếu phát hành bất kỳ vé nào thất bại (kể cả hết lượt thử collision), rollback toàn bộ transaction — tuyệt đối không tồn tại đơn `confirmed` bị thiếu vé.

### 1.3. Vòng đời vé & Quy tắc hiển thị `qrToken`

| Trạng thái vé | Chuyển đổi hợp lệ | Hiển thị `qrToken` ở Guest Lookup / Customer Detail | Hiển thị ở Operations (`attendees`, `operations/bookings`) |
|---|---|---|---|
| `valid` | `valid → checked_in` (soát vé thành công) · `valid → void` (hủy đơn `confirmed` hợp lệ) | Trả chuỗi 8 ký tự canonical (VD định dạng: `"K7M9Q3XA"` — chỉ là fixture minh họa, không đảm bảo chữ ký HMAC hợp lệ) **chỉ khi `booking.status = confirmed`**; UI/email hiển thị dạng `4-4` (`K7M9-Q3XA`) + mã QR chứa chuỗi canonical 8 ký tự | **Không bao giờ trả `qrToken`** |
| `checked_in` | Terminal (không thể soát lại hoặc hủy đơn) | `null` | **Không trả `qrToken`** (chỉ có `status: "checked_in"` và `checkedInAt`) |
| `void` | Terminal (vé đã vô hiệu hóa khi hủy đơn) | `null` | **Không trả `qrToken`** (và bị loại khỏi `attendees`) |

### 1.4. Quy tắc Soát vé tại rạp (`POST /ticket-check-ins`, `W1-N3-AC11`, `AC32`)

1. **Phân quyền & Phạm vi rạp (`scopeToCinema`):** Chỉ `Staff@rạp`, `Manager@rạp` hoặc `Admin` được gọi `POST /ticket-check-ins` và `GET /operations/showtimes/{showtimeId}/attendees`. Staff/Manager chỉ soát được vé thuộc suất chiếu tại đúng `cinema_id` của mình; vé thuộc rạp khác phải trả **`404 NOT_FOUND` giống hệt mã không tồn tại** (không tiết lộ vé tồn tại ở rạp khác).
2. **Đầu vào biểu mẫu soát vé:**
   - Theo cập nhật contract Tuần 2–3 ([Database Contract §3.3](../../../../../docs/design/database-contract.md#33-quy-ước-mã-vé-canonical-input-soát-vé-và-collision), [API Contract](../../../../../docs/design/api-contract.md)): Staff/Manager/Admin **nhập hoặc dán `qrToken`** từ vé điện tử vào biểu mẫu soát vé (không triển khai camera trong phạm vi Tuần 2–3; giữ nguyên cùng 1 endpoint `POST /api/v1/ticket-check-ins` với body duy nhất `{ "qrToken": "..." }`, không nhận `cinemaId`/`showtimeId`/`ticketId`).
   - Core nhận `qrToken` dạng chuỗi thô dài **8–64 ký tự**, chuẩn hóa (`toUpperCase()` rồi bỏ mọi dấu `-` và whitespace), sau đó kiểm regex canonical `^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$`. Sai độ dài thô hoặc sai regex sau chuẩn hóa trả **`422 VALIDATION_ERROR`** *(không dùng schema canonical 8 ký tự của Ticket DTO/Notification để chặn input thô trước bước normalize)*.
3. **Cửa sổ thời gian & Trạng thái hợp lệ (`W1-N3-AC32`):**
   - Suất chiếu ở trạng thái **`on_sale` hoặc `started`**.
   - Thời điểm DB `clock_timestamp()` (lấy sau khi giữ lock) thỏa đồng thời:
     ```text
     starts_at - 30 phút <= now <= starts_at + 30 phút   VÀ   now < ends_at
     ```
   - Đơn ở trạng thái `confirmed` và vé ở trạng thái `valid`.
4. **Soát vé đúng 1 lần (`W1-N3-AC11`):**
   - Transaction khóa theo thứ tự `showtimes → bookings → tickets`, chèn 1 bản ghi vào `ticket_check_ins` (`UNIQUE(ticket_id)`) và đổi `tickets.status = 'checked_in'` nguyên tử.
   - Gửi lại mã đã soát trả **`409 TICKET_ALREADY_USED`** và không tạo bản ghi check-in thứ hai.
5. **Tổng hợp các trường hợp QR khi soát vé:**

| Trường hợp | HTTP | `error.code` | Hành vi DB & Ghi chú |
|---|---|---|---|
| Mã hợp lệ, đúng rạp, đúng cửa sổ, vé `valid` | `201` | — | Insert `ticket_check_ins` + set `tickets.status = 'checked_in'`. Không reset counter lỗi. |
| Input thô sai độ dài (`<8` hoặc `>64`) hoặc sau normalize không khớp regex 8 ký tự | `422` | `VALIDATION_ERROR` | Không chạm DB. **Tính +1 vào bộ đếm lỗi 5/5p theo tài khoản staff.** |
| `ticket_public_code` không tồn tại / sai 3 ký tự HMAC / vé thuộc rạp khác | `404` | `NOT_FOUND` | Trả cùng nội dung `404` (không phân biệt). **Tính +1 vào bộ đếm lỗi 5/5p theo tài khoản staff.** |
| Vé đã soát trước đó (`status = 'checked_in'`) | `409` | `TICKET_ALREADY_USED` | Không đổi DB. Không tính vào counter 5 lỗi/5p. |
| Vé đã bị hủy (`status = 'void'`) hoặc đơn chưa `confirmed` | `409` | `TICKET_NOT_VALID` | Không đổi DB. Không tính vào counter 5 lỗi/5p. |
| Ngoài cửa sổ `starts_at ± 30 phút`, `now >= ends_at`, hoặc suất không `on_sale`/`started` | `409` | `CHECK_IN_WINDOW_CLOSED` | Không đổi DB. Không tính vào counter 5 lỗi/5p. |
| Tài khoản staff đã chạm **5 lỗi (`422`/`404`) trong 5 phút** hoặc vượt IP rate limit | `429` | `RATE_LIMITED` | Chặn trước khi validate/lookup/DB; không mutate DB cho tới hết cửa sổ 5 phút (in-memory Map + mutex/queue theo `JWT.sub` trên Core single-process). |
| Thiếu JWT (`401`) hoặc Customer gọi soát vé (`403`) | `401` / `403` | `UNAUTHENTICATED` / `FORBIDDEN` | Không chạm DB. |

---

## 2. API Contract & Ví dụ (`contracts/openapi.core.json` v0.2.0)

Tất cả endpoint sử dụng prefix `/api/v1`.

### 2.1. Danh mục Endpoint liên quan đến Tickets

| Method | Endpoint | Chức năng | Thành công | Mã lỗi `409` nghiệp vụ | Quyền |
|---|---|---|---|---|---|
| `POST` | `/ticket-check-ins` | Soát vé tại rạp bằng `qrToken` nhập/dán | `201` | `CHECK_IN_WINDOW_CLOSED`, `TICKET_ALREADY_USED`, `TICKET_NOT_VALID` | Staff@rạp / Manager@rạp / Admin |
| `GET` | `/operations/showtimes/{showtimeId}/attendees` | Danh sách khách & trạng thái soát (`valid`, `checked_in`, sort `seatLabel, ticketId`, masked contact, không raw QR) | `200` | — | Staff@rạp / Manager@rạp / Admin |
| `POST` | `/bookings/lookup` *(Booking)* | Tra cứu Guest — trả `tickets[].qrToken` khi `confirmed` + `valid`, `null` khi `checked_in`/`void` | `200` | — | Public + mã Guest |
| `GET` | `/bookings/{bookingId}` *(Booking)* | Chi tiết đơn Customer — trả `tickets[].qrToken` khi `confirmed` + `valid`, `null` khi `checked_in`/`void` | `200` | — | Customer chủ đơn |

### 2.2. Ví dụ Request / Response nối tiếp từ Booking mẫu (`W1-N3-AC05`, `AC13`)

#### 1) Soát vé thành công (`POST /api/v1/ticket-check-ins` → `201`)

Nhân viên rạp nhập mã với chữ thường, khoảng trắng và dấu gạch `" k7m9 - q3xa "` → Core chuẩn hóa về `"K7M9Q3XA"`, tra `ticket_public_code = "K7M9Q"`, xác minh 3 ký tự chữ ký `"3XA"` bằng `timingSafeEqual` *(lưu ý: `K7M9Q3XA` / `K7M9-Q3XA` chỉ là mã minh họa định dạng / fixture mock theo OpenAPI, không đảm bảo chữ ký HMAC hợp lệ)*:

```json
// Request (Authorization: Bearer <staff_jwt>)
{
  "qrToken": " k7m9 - q3xa "
}

// Response 201
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "ticketId": "00000000-0000-4000-8000-000000000019",
    "seatLabel": "A1",
    "checkedInAt": "2026-12-20T12:15:00Z"
  }
}
```

#### 2) Các ví dụ lỗi soát vé (`404`, `409`, `422`)

```json
// 404 NOT_FOUND — Mã không tồn tại, sai chữ ký HMAC, hoặc vé thuộc rạp khác
{
  "success": false,
  "statusCode": 404,
  "message": "Không tìm thấy tài nguyên",
  "error": { "code": "NOT_FOUND", "details": [] },
  "requestId": "req_demo"
}

// 409 CHECK_IN_WINDOW_CLOSED (hoặc TICKET_ALREADY_USED / TICKET_NOT_VALID)
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": { "code": "CHECK_IN_WINDOW_CLOSED", "details": [] },
  "requestId": "req_demo"
}
```

#### 3) Danh sách khán giả suất chiếu (`GET /api/v1/operations/showtimes/00000000-0000-4000-8000-000000000009/attendees` → `200`)

Chỉ liệt kê vé `valid` và `checked_in` (bỏ `void`), che tên liên hệ (`contactNameMasked`), **không trả `qrToken`**:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "ticketId": "00000000-0000-4000-8000-000000000019",
        "seatLabel": "A1",
        "status": "valid",
        "contactNameMasked": "Nguyễn L***",
        "checkedInAt": null
      }
    ],
    "pagination": { "page": 1, "pageSize": 20, "total": 1 }
  }
}
```

---

## 3. Bảng dữ liệu, Cơ chế Mã vé 5+3 HMAC & Outbox `ticket_issued`

### 3.1. Bảng dữ liệu sở hữu & Đối chiếu Starter vs Schema đích

| Bảng (`cinema_core`) | Schema Starter (`database/001_init_schema.sql`) | Schema đích (`docs/design/database-contract.md §3.3`) |
|---|---|---|
| `tickets` | `id`, `booking_id`, `seat_id`, `qr_token_hash TEXT UNIQUE`, `status` (`valid`/`checked_in`/`void`), `UNIQUE(booking_id, seat_id)`, `FK(booking_id, seat_id) → booking_seats` | `id`, `booking_id`, `seat_id`, **`ticket_public_code CHAR(5) NOT NULL UNIQUE`** với `CHECK (ticket_public_code ~ '^[ABCDEFGHJKMNPQRTUVWXY346789]{5}$')`, `status` (`valid`/`checked_in`/`void`), `UNIQUE(booking_id, seat_id)`, `FK(booking_id, seat_id) → booking_seats`. **Không lưu** `qr_token_hash`, full `qrToken`, signature, nonce hay ticket key version. |
| `ticket_check_ins` | `id`, `ticket_id UNIQUE REFERENCES tickets`, `staff_id REFERENCES users`, `checked_in_at` | Giữ nguyên cấu trúc; `staff_id` ghi nhận actor Staff/Manager/Admin thực hiện soát vé. |
| `outbox_events` *(dùng chung Core)* | `id`, `kind`, `payload`, `status`, `attempts`, `next_attempt_at`, `created_at` | Bổ sung `dedup_key` (`UNIQUE(kind, dedup_key)`), `last_error_code` và `index(status, next_attempt_at)` (worker tuần tự & startup recovery `processing → pending` theo DB-06 mới; **bỏ `claimed_until`/lease**). Payload `ticket_issued` lưu snapshot bất biến không chứa raw `qrToken`. |

> **Lưu ý đối chiếu Tuần 1:** [`docs/design/database-contract.md`](../../../../../docs/design/database-contract.md) là **nguồn chuẩn duy nhất về schema đích**. Phần đối chiếu `database/001_init_schema.sql` và `database/seed.sql` ở trên chỉ để tham khảo hiện trạng starter (không sửa SQL starter trong PR này). N2 sẽ xây baseline DDL đích ở ngày 1–2 Tuần 2 (N3 review) và N3 viết seed Ticket bằng helper của N1 (`W2-N3-AC04`, `W2-N2-AC10`).

### 3.2. Công thức Mã vé 8 ký tự Canonical & Xử lý Collision (`Database Contract §3.2–3.3`, `W1-N3-AC04`)

- **Bảng chữ cái cố định (27 ký tự, loại ký tự dễ nhầm `0/O/1/I/L/2/5/S/Z/8`...):**
  `ALPHABET = "ABCDEFGHJKMNPQRTUVWXY346789"`
- **Cấu trúc mã vé canonical (`8 ký tự`):** `publicCode (5 ký tự)` + `signature (3 ký tự)`
  1. **Sinh `publicCode`:** gọi `crypto.randomInt(27)` 5 lần (tuyệt đối không dùng `Math.random()`).
  2. **Tính chữ ký 3 ký tự:** tính `digest = HMAC-SHA256(ticketSecretBytes, publicCode)` (với `TICKET_SECRET` Core-only, giải mã base64 tối thiểu 32 byte, validate startup/fail closed `503`, không auto rotate), diễn giải **toàn bộ 32-byte digest như số nguyên không dấu (`BigInt("0x" + digest.toString("hex"))`)**, lấy `value = digestBigInt % (27n ** 3n)` rồi chuyển sang đúng 3 ký tự base-27 theo thứ tự **MSB-first** (trái → phải) trên `ALPHABET`.
  3. **Xác minh:** tái tính 3 ký tự chữ ký từ `publicCode` và so sánh bằng `crypto.timingSafeEqual` trên 2 `Buffer` UTF-8 dài 3 byte.
  4. **Định dạng hiển thị:** API JSON và dữ liệu nhúng trong hình QR dùng chuỗi 8 ký tự canonical không dấu gạch (`K7M9Q3XA`); giao diện người dùng và nội dung chữ trong email định dạng `4-4` (`K7M9-Q3XA`). *(Các chuỗi `K7M9Q3XA` / `K7M9-Q3XA` chỉ là ví dụ minh họa định dạng / fixture mock, không đảm bảo chữ ký HMAC hợp lệ).*
- **Xử lý trùng `ticket_public_code` (Collision):**
  - Chèn vé bằng `INSERT ... ON CONFLICT (ticket_public_code) DO NOTHING RETURNING id` (hoặc `SAVEPOINT`) — **chỉ retry khi trùng `ticket_public_code`**, không nuốt các lỗi constraint khác.
  - Tối đa **10 lần thử tổng cộng** (lần đầu + tối đa 9 lần sinh lại `publicCode`). Nếu hết 10 lần vẫn trùng, **rollback toàn bộ transaction phát hành vé / xác nhận booking** (giữ nguyên khóa §3.1).

### 3.3. Outbox `ticket_issued` & Tích hợp Notification Service

- Khi booking chuyển `confirmed`, Core ghi 1 bản ghi `outbox_events` (`kind = 'notification.send'`, `dedup_key = 'ticket_issued:<bookingId>'`) trong cùng transaction:
  - `payload` lưu **snapshot bất biến**: `recipient`, `bookingId`, `isGuest` (hoặc tham chiếu tạo `bookingCode`), danh sách `{ ticketId, seatLabel }`. **Không lưu raw `qrToken` hay raw `bookingCode` trong `outbox_events.payload`.**
- Khi worker tuần tự (DB-06, không `claimed_until`/lease/advisory lock; startup recovery `processing → pending` giữ `attempts`/ID trước khi listen) đẩy sang Notification Service (`POST /api/v1/internal/notifications`, `Idempotency-Key` là UUID `outbox_events.id` ổn định qua retry/restart):
  - Core đọc lại `tickets.ticket_public_code` và tái tạo `qrToken` 8 ký tự từ `TICKET_SECRET` (và `bookingCode` từ `CORE_CREDENTIAL_KEY` cố định bằng `issueCredential("booking", booking.id)` nếu là Guest; `null` nếu là Customer).
  - **Bất biến khi retry:** Dù vé đã đổi trạng thái `checked_in` hoặc `void` trước khi job retry thành công, Core vẫn gửi đúng toàn bộ payload gốc (cùng `Idempotency-Key` UUID outbox event, `bookingId`, `bookingCode`, `tickets[].seatLabel`, `tickets[].qrToken`). Notification dedup bằng `UNIQUE(idempotency_key)` + short transaction/lock, đối chiếu `template`, `recipient` đã normalize và metadata không chứa credential (`{ bookingId, seatLabels }` theo thứ tự) — không hash toàn payload hay giữ `NOTIFICATION_REQUEST_HASH_KEY`.
  - Notification trả `200 sent` (có `providerMessageId`) hoặc `202 processing` (`{ id, status: "processing" }`, không có `providerMessageId`) khi cùng metadata, `409 IDEMPOTENCY_MISMATCH` khi khác metadata, giữ provider window 23h. Khi Notification trả `202 processing`, Core **không** đánh dấu outbox là `sent`, poll lại bằng cùng `outbox_events.id` và **không** tính polling thành lượt gửi provider mới. Notification không giữ `TICKET_SECRET`/`CORE_CREDENTIAL_KEY` và không ghi log raw `qrToken`.

---

## 4. Kiểm thử

### 4.1. Tuần 1 — Smoke Mock API (`W1-N3-AC13`)

Chạy `npm run mock` tại thư mục gốc repository (`http://localhost:4010/api/v1`):

```bash
# 1. Soát vé thành công (201)
curl -i -X POST http://localhost:4010/api/v1/ticket-check-ins \
  -H "Content-Type: application/json" -H "Authorization: Bearer mock_staff_jwt" \
  -d '{"qrToken":" k7m9 - q3xa "}'

# 2. Lỗi soát vé: sai mã/sai rạp (404), ngoài cửa sổ/đã dùng (409), sai định dạng (422)
curl -i -X POST "http://localhost:4010/api/v1/ticket-check-ins?__status=404" \
  -H "Content-Type: application/json" -d '{"qrToken":"AAAA-AAAA"}'
curl -i -X POST "http://localhost:4010/api/v1/ticket-check-ins?__status=409" \
  -H "Content-Type: application/json" -d '{"qrToken":" k7m9 - q3xa "}'
curl -i -X POST "http://localhost:4010/api/v1/ticket-check-ins?__status=422" \
  -H "Content-Type: application/json" -d '{"qrToken":"bad"}'

# 3. Danh sách khán giả suất chiếu (200 & lỗi phân quyền 403)
curl -i http://localhost:4010/api/v1/operations/showtimes/00000000-0000-4000-8000-000000000009/attendees \
  -H "Authorization: Bearer mock_staff_jwt"
curl -i "http://localhost:4010/api/v1/operations/showtimes/00000000-0000-4000-8000-000000000009/attendees?__status=403"
```

### 4.2. Triển khai Tuần 2 & Lệnh chạy Kiểm thử (`W2-N3-AC01`, `AC03`, `AC23..AC25`)

#### Cấu trúc mã nguồn Tickets (N3 sở hữu)
- `services/api/src/modules/tickets/repository.js` — Chèn `tickets` bằng `INSERT ... ON CONFLICT (ticket_public_code) DO NOTHING RETURNING *`, truy vấn vé theo `bookingId`/`ticketIds`, chuyển `valid → void` khi hủy đơn.
- `services/api/src/modules/tickets/service.js` — Phát hành 1 vé/ghế với tối đa 10 lần thử collision (`MAX_PUBLIC_CODE_ATTEMPTS = 10`, rollback toàn bộ transaction confirm nếu hết lượt, không nuốt lỗi constraint khác), tái tạo `qrToken` canonical 8 ký tự chỉ khi `booking.status === "confirmed"` và `ticket.status === "valid"` (ngược lại `null`), và dựng lại payload `ticket_issued` bất biến cho Notification outbox.
- `services/api/src/modules/tickets/routes.js` — Export rỗng (`ticketsPaths = []`, `createTicketsRouter`); xem vé phục vụ qua Booking lookup/detail (`modules/booking/routes.js`), còn check-in & attendees do N2 sở hữu tại `modules/operations/`.

#### Lệnh chạy Kiểm thử (Vitest)
```bash
# Chạy unit & outbox worker tests của Tickets Module
npx vitest run services/api/test/tickets-issuance.test.js

# Chạy kiểm thử hợp đồng canonical QR & privacy boundaries
npx vitest run services/api/test/booking-contracts.test.js

# Chạy toàn bộ suite Booking + Tickets + Credentials
npx vitest run services/api/test

# Tuần 3 (W3-N3-AC10, AC11): kiểm chứng collision UNIQUE(ticket_public_code), lookup sau check-in thật & outbox trên PostgreSQL 17
TEST_DATABASE_URL="postgresql://cinema_test:local-test-only@127.0.0.1:15439/cinema_w3_n3_test" \
  npx vitest run services/api/test/week3-n3.postgres.test.js
```

#### Bảng ca kiểm thử bắt buộc Tuần 2–3 (`W1-N3-AC04`, `AC14`, `AC33`)

| Nhóm kiểm thử | Ca kiểm thử bắt buộc | Owner thực hiện (T2–T3) | Kết quả kỳ vọng |
|---|---|---|---|
| **Unit Crypto & Normalize** (`QA-01`, `SEC-09`) | `issueTicketPublicCode` (alphabet 27), `deriveTicketQrToken` deterministic sau restart, `verifyTicketSignature` (`timingSafeEqual`), `normalizeQrTokenInput` (lowercase, dấu `-`, whitespace, ký tự cấm, `<8`/`>64`) | N1 (helper) · N3/N2 (tích hợp) | Mã luôn 8 ký tự canonical; sai 1 ký tự signature fail verify; input raw hợp lệ normalize đúng, sai trả `422` |
| **Issuance & Collision** (`DB-05`, `W2-N3-AC24`) | Phát hành 1 vé/ghế khi `confirmed` (paid & free 0đ); giả lập trùng `ticket_public_code` thành công ở lần thử ≤10 và rollback toàn bộ transaction confirm khi quá 10 lần thử | N3 | Không bao giờ có booking `confirmed` thiếu vé; lỗi constraint khác không bị nuốt |
| **Visibility & Privacy** (`API-05`, `SEC-08`) | Guest lookup & Customer detail trả `qrToken` 8 ký tự khi `confirmed`+`valid`; trả `null` khi `checked_in`/`void`; `attendees` & `operations/bookings` không có trường `qrToken` | N3 · N2 | Không lộ `qrToken`, `ticket_public_code` nội bộ, hay `TICKET_SECRET` trong DTO/log |
| **Outbox `ticket_issued`** (`DB-06`, `W2-N3-AC25`) | Payload outbox không chứa raw `qrToken`; worker tuần tự & startup recovery `processing → pending` giữ nguyên `attempts`/UUID (1+3 lượt, không `claimed_until`/lease); retry sau restart hoặc khi vé đã đổi `checked_in`/`void` vẫn gửi đúng UUID `outbox_events.id` và payload bất biến; xử lý `202 processing`; Notification dedup theo `Idempotency-Key` + metadata `{bookingId, seatLabels}` | N3 (outbox) · N1 (Notification) | Replay `200 sent` trả cùng `providerMessageId`; `202 processing` chỉ trả `{ id, status: "processing" }` (không có `providerMessageId`), Core không đánh dấu outbox `sent`, poll cùng ID và không tính polling thành lượt gửi provider mới; khác metadata `409 IDEMPOTENCY_MISMATCH`; không dùng `requestHash`; hết retry `failed` |
| **Check-in & Scope** (`API-06`, `AC11`, `AC32`) | Đúng rạp & trong cửa sổ `starts_at ± 30m` & `< ends_at` → `201`; sai rạp / sai mã / sai chữ ký → cùng `404`; quét lại mã đã dùng → `409 TICKET_ALREADY_USED`; vé `void` → `409 TICKET_NOT_VALID`; ngoài cửa sổ → `409 CHECK_IN_WINDOW_CLOSED` | N2 (API) · N3 (fixture) | Đúng 1 bản ghi `ticket_check_ins` cho mỗi vé |
| **Concurrency & Rate Limit** (`DB-05`, `SEC-06`) | 2 request check-in cùng vé song song (1 `201`, 1 `409`); check-in đua với cancel `confirmed` (1 thắng, 1 `409`); >5 request lỗi `422`/`404` song song cùng staff trong 5 phút (đúng 5 `422`/`404`, còn lại `429`, không mutate DB) | N2 · N3 · N1 | Không tạo 2 check-in, không vừa `checked_in` vừa `cancelled`, không bypass ngưỡng 5 lỗi |

Theo dõi tiến độ nghiệm thu tại [`docs/notes/ac-evidence.md`](../../../../../docs/notes/ac-evidence.md#w2-n3-evidence) và [`docs/notes/requirement-traceability.md`](../../../../../docs/notes/requirement-traceability.md).
