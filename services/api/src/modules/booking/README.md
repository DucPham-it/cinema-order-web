# Booking Module — Giữ ghế, Đặt vé, Thanh toán & Hủy đơn

> **Task ID:** `W1-N3` · **Owner:** N3 · **Nhánh:** `docs/booking-contract` · **Review:** N2 (tồn ghế), N4 (trạng thái thanh toán), N1 (quyền & credential)
>
> **Phạm vi Tuần 1:** Tài liệu thiết kế, đối chiếu OpenAPI 3.1 (`v0.2.0`), đối chiếu baseline SQL/seed và smoke mock. Chưa triển khai code nghiệp vụ, migration đích, helper mã hóa hay test tích hợp DB thật (thực hiện từ Tuần 2).

---

## 1. Chức năng & Quy tắc nghiệp vụ

Booking Module thuộc Core API Service (`services/api`), quản lý toàn bộ vòng đời giao dịch từ chọn/giữ ghế, đổi ghế atomic, tạo đơn và chốt giá, điều phối thanh toán/hoàn tiền với Payment Service đến hủy đơn và tra cứu đơn.

### 1.1. Phạm vi sở hữu & Phối hợp giữa các thành viên (Tuần 2–3)

| Phạm vi | Owner triển khai | Ghi chú phối hợp |
|---|---|---|
| Hold (`POST`/`PATCH`/`DELETE`), Booking (`POST`, `lookup`, `GET /me/bookings`, `GET /bookings/{id}`), Payment orchestration (`POST .../payments`, `.../simulations`, callback state handler), Cancellation (`POST .../cancellations`, `POST /operations/bookings/{id}/cancellations`), Operations Booking (`GET /operations/bookings*`), Booking/Ticket outbox nghiệp vụ | **N3** | Giữ toàn bộ invariant kho ghế, chốt giá, trạng thái giao dịch và phát hành vé. |
| Credential helper `services/api/src/modules/credentials/crypto.js` (Hold/Booking HMAC keyring, Ticket 5+3 HMAC, Outbox AES-256-GCM), Auth/Role/Scope middleware, Rate limit Core & Notification Service | **N1** | N3 gọi helper của N1 để phát/xác minh mã và tạo seed fixture Booking/Ticket. |
| Baseline DDL đích 3 schema, seed entrypoint, Catalog/Showtimes/Reporting, `GET /showtimes/{id}/seats`, `POST /ticket-check-ins` & `GET /operations/showtimes/{id}/attendees`, benchmark API list/seats | **N2** | N2 và N3 dùng chung thứ tự khóa `showtime` và quy ước kho ghế snapshot. |
| Payment Service (`services/payment`), Core webhook transport (`POST /internal/payment-events` xác minh HMAC + service JWT rồi forward cho N3) & Frontend Checkout/Payment/Lookup/Bookings/Tickets | **N4** | N4 chỉ xác minh transport và forward event hợp lệ; N3 xử lý state booking/vé/refund. |

### 1.2. Phân quyền & Định danh tác nhân (Guest vs Customer vs Vận hành)

Chỉ **Guest** và **Customer** được phép giữ ghế và đặt vé. Tài khoản vận hành (**Staff**, **Manager**, **Admin**) bị từ chối đặt vé (`403 FORBIDDEN`).

| Tác nhân | Cách định danh & Chứng minh quyền | Hành động được phép trên Booking Module |
|---|---|---|
| **Guest** (chưa đăng nhập) | - Tạo hold: bắt buộc header `X-Guest-Session` (UUID theo tab, chỉ để giới hạn 1 hold/booking pending mỗi suất và rate limit — **không phải credential sở hữu hold**).<br>- Đổi/nhả hold & tạo booking: bắt buộc header `X-Hold-Token` (43 ký tự HMAC).<br>- Thanh toán / mô phỏng / hủy đơn: bắt buộc header `X-Booking-Code` (43 ký tự HMAC).<br>- Tra cứu đơn: gửi `bookingCode` trong body `POST /bookings/lookup` (không đưa mã lên URL). | Giữ/đổi/nhả ghế, tạo đơn, khởi tạo & mô phỏng thanh toán, tra cứu đơn Guest (contact bị mask), hủy đơn của mình. Không được gọi `GET /me/bookings`, `GET /bookings/{bookingId}` hay API vận hành. |
| **Customer** (đã đăng nhập, email verified) | Access JWT HS256 (`Authorization: Bearer <jwt>`). `holdToken` và `bookingCode` luôn là `null`. | Kế thừa toàn bộ luồng đặt vé (autofill contact từ `GET /me`), xem lịch sử `GET /me/bookings`, xem chi tiết `GET /bookings/{bookingId}` (contact đầy đủ), thanh toán và hủy đơn của chính mình. Không tự gộp đơn Guest vào tài khoản. |
| **Staff** (`cinema_id` cố định) | Access JWT + `authorize` + `scopeToCinema`. | Không được đặt vé hoặc gọi `GET /operations/bookings*`. Xem suất/khán giả và soát vé ở [Tickets Module](../tickets/README.md). |
| **Manager** (`cinema_id` cố định) | Access JWT + `authorize` + `scopeToCinema`. | Xem `GET /operations/bookings` và `GET /operations/bookings/{bookingId}` trong phạm vi rạp của mình (contact bị mask, không trả `bookingCode` hay raw `qrToken`). Query rạp khác trả `403`, truy cập đơn rạp khác trả `404`. Không được gọi Admin cancel (`403`). |
| **Admin** (toàn hệ thống) | Access JWT + `authorize`. | Xem `GET /operations/bookings*` toàn hệ thống; thực hiện hủy hỗ trợ `POST /operations/bookings/{bookingId}/cancellations` theo **cùng policy hủy thông thường** (không override mốc 120 phút hoặc vé đã soát), bắt buộc ghi `reason` và lưu `cancelled_by_user_id`. |

**Ranh giới mã lỗi phân quyền (thống nhất với N1):**
- `401 UNAUTHENTICATED`: thiếu hoặc sai Access JWT (trên route yêu cầu đăng nhập).
- `403 FORBIDDEN`: đúng tài khoản nhưng sai role (VD: Staff/Manager/Admin gọi đặt vé; Customer/Manager gọi Admin cancel; Manager truyền `cinemaId` khác rạp trong query list).
- `404 NOT_FOUND`: tài nguyên không tồn tại, **sai chủ sở hữu** (Customer truy cập đơn người khác, Guest gửi sai `X-Hold-Token` / `X-Booking-Code` / `bookingCode` trong lookup), hoặc tài nguyên nằm ngoài phạm vi rạp của Manager (che sự tồn tại chống IDOR).

### 1.3. Quy tắc Giữ ghế & Đổi ghế Atomic (`API-02`, `DB-05`)

1. **Điều kiện suất chiếu:** Chỉ giữ được ghế khi suất ở trạng thái `on_sale` và `now < starts_at` (kiểm bằng `clock_timestamp()` của DB sau khi lấy lock). Quá giờ chiếu hoặc sai trạng thái trả `409 SHOWTIME_NOT_BOOKABLE`.
2. **Giới hạn 1 phiên/actor/suất:** Mỗi actor (`customer:<user_id>` hoặc `guest:<sha256(X-Guest-Session)>`) chỉ có tối đa **1 hold `active` hoặc 1 booking `pending_payment` còn hạn** trên cùng một suất chiếu; vi phạm trả `409 HOLD_ALREADY_ACTIVE`.
3. **Số lượng ghế tối đa 8 vị trí (`W1-N3-AC16`):** `seatIds` phải chứa từ **1 đến 8 UUID không trùng nhau** (`uniqueItems: true`). Ghế đôi (`couple`) tính là **1 vị trí bán**. Mảng rỗng, trùng UUID hoặc vượt quá 8 ghế bị từ chối ngay ở tầng validation với `422 VALIDATION_ERROR`.
4. **Quy tắc ghế lẻ — Orphan Seat (`W1-N3-AC17`):**
   - Áp dụng trên trạng thái **dự kiến sau thao tác** trong cùng `row_label` và cùng `segment_no` (phân đoạn hàng ghế theo lối đi, sắp theo `seat_number`).
   - Định nghĩa ghế lẻ: một vị trí `available` có **cả 2 hàng xóm liền kề trong cùng `segment_no`** đều không khả dụng (`held` chưa hết hạn, `sold`, hoặc ghế inactive/không tồn tại trong kho).
   - **Không chặn ghế sát mép hàng hoặc sát lối đi** (vì chỉ có 1 phía là hàng xóm trong segment).
   - So sánh tập ghế lẻ trước và sau thao tác (`newOrphans \ oldOrphans`): chỉ chặn khi thao tác **tạo ra ghế lẻ mới** (`409 ORPHAN_SEAT`). Nếu một ghế lẻ đã tồn tại từ trước, khách vẫn được phép mua ghế lẻ đó.
5. **Thời hạn giữ ghế — TTL 5 phút (`W1-N3-AC18`):**
   - `expires_at = min(now + 5 phút, starts_at)`, khởi tạo `version = 1`.
   - **Không gia hạn TTL** khi đổi ghế (`PATCH /holds/{holdId}`) hoặc khi chuyển sang tạo đơn (`POST /bookings`).
6. **Đổi ghế atomic — `PATCH /holds/{holdId}` (`W1-N3-AC19`):**
   - Chỉ thực hiện khi hold đang `active`, chưa chuyển thành booking và chưa hết hạn (`now < expires_at`). Không hồi sinh hold đã hết hạn (`409 HOLD_EXPIRED`).
   - Request gửi **toàn bộ danh sách `seatIds` mới** và `expectedVersion`.
   - Nếu tập `seatIds` mới trùng hoàn toàn tập ghế hiện tại: trả `200 OK` (no-op), **không tăng `version`**, không đổi TTL.
   - Nếu tập `seatIds` khác và `expectedVersion !== hold.version`: trả `409 HOLD_VERSION_CONFLICT`.
   - Trong 1 transaction: tính trạng thái dự kiến sau khi nhả ghế cũ không còn chọn và giữ ghế mới → kiểm tra max 8, tồn tại kho, available, đủ `price_rules` (0 VND hợp lệ) và quy tắc ghế lẻ → nếu toàn bộ hợp lệ thì cập nhật kho ghế, tăng `hold.version = version + 1`, **giữ nguyên `holdId`, `expires_at`, `holdToken` và `credential_key_version`** → nếu bất kỳ điều kiện nào lỗi thì **rollback toàn bộ**, giữ nguyên danh sách ghế cũ còn hiệu lực.
7. **Giải phóng phiên giữ — `DELETE /holds/{holdId}`:**
   - Hold `active` và còn hạn: đổi `released`, nhả đúng các ghế của hold về `available`, trả `200 { id, status: "released" }`.
   - Hold đã `released` hoặc `expired` (kể cả vừa quá hạn): trả `200` với trạng thái terminal hiện tại (`released` hoặc `expired`).
   - Hold đã `converted` (đã tạo đơn): trả `409 HOLD_CONVERTED`.

### 1.4. Quy tắc Tạo đơn, Chốt giá & Combo (`API-03`, `W1-N3-AC22..AC25`)

1. **Điều kiện tạo đơn (`POST /bookings`):**
   - Bắt buộc `Idempotency-Key`, `holdId`, `holdVersion` (khớp `hold.version`, lệch trả `409 HOLD_VERSION_CONFLICT`), hold `active` và còn hạn (`now < expires_at`).
   - **`contact` bắt buộc (`W1-N3-AC24`):** đủ `name` (1–100 ký tự), `email` (email hợp lệ, tối đa 254 ký tự), `phone` (khớp `^\+?[0-9]{8,15}$`). Thiếu hoặc sai định dạng trả `422 VALIDATION_ERROR`.
   - **Combo (`W1-N3-AC25`):** `combos` optional (mặc định `[]`), `comboId` không trùng, phải là combo `active` thuộc **đúng rạp** của suất chiếu (sai rạp/inactive trả `409 COMBO_UNAVAILABLE`), `quantity` nguyên dương `int32` (`1..2147483647`). **Không quản tồn kho và không cap số lượng nghiệp vụ**; chỉ kiểm tra tràn số tổng tiền (`<= Number.MAX_SAFE_INTEGER = 9.007.199.254.740.991`).
2. **Chốt giá phía server (`W1-N3-AC06`, `AC22`):**
   - Core đọc giá hiện hành từ `price_rules` (active theo `cinema_id`, `format`, `seat_kind`) và `combos` (active theo `cinema_id`). Không nhận giá hoặc tổng tiền từ client.
   - Lưu snapshot bất biến vào `booking_seats` (`seat_label`, `seat_kind`, `price_vnd`) và `booking_combos` (`name`, `unit_price_vnd`, `quantity`).
   - **Giá `0 VND` là hợp lệ** (khác với thiếu `price_rules` trả `409 PRICE_UNAVAILABLE`). Tính tổng bằng `bigint`/số nguyên chính xác trước khi chuyển JSON safe integer.
3. **Hai nhánh trạng thái sau khi tạo đơn:**
   - **Đơn trả phí (`totalVnd > 0`):** hold → `converted`; booking → `pending_payment`, `paymentRequired = true`, `expiresAt = hold.expires_at`, `tickets = []`; `showtime_seats` giữ `status = 'held'`, gắn `booking_id` và giữ nguyên `hold_expires_at`.
   - **Đơn miễn phí (`totalVnd = 0`, `W1-N3-AC23`):** trong **cùng 1 transaction**, hold → `converted`; booking → `confirmed`, `paymentRequired = false`, `confirmed_at = now`; `showtime_seats` → `sold` (`hold_id = NULL`, `hold_expires_at = NULL`, `booking_id = booking.id`); phát đủ `tickets` (`valid`) cho từng ghế; ghi `outbox_events` (`kind = 'notification.send'`, `ticket_issued`). **Không tạo `payment_attempts` và không gọi Payment Service.**

### 1.5. Thanh toán, Callback & Hủy đơn (`API-03`, `API-04`, `API-07`, `W1-N3-AC26..AC31`)

1. **Khởi tạo & Mô phỏng thanh toán:**
   - `POST /bookings/{bookingId}/payments`: chỉ hợp lệ khi booking `pending_payment`, `totalVnd > 0` và `now < expires_at` (đơn free hoặc terminal trả `409 BOOKING_NOT_PAYABLE`).
   - Mỗi booking chỉ có tối đa **1 `payment_attempts`** (`UNIQUE(booking_id)`). `paymentId` ở API Core là `payment_attempts.id` (`attemptRef`), tách biệt với `external_payment_id` của Payment Service.
   - Tạo attempt + outbox atomic, sau commit gọi Payment Service với `attemptRef` và `Idempotency-Key` ổn định: trả `201 pending` khi Payment xác nhận tạo, hoặc `202 processing` khi lỗi/timeout transport chưa rõ kết quả (client retry cùng `Idempotency-Key`, không tạo attempt mới).
   - `POST /bookings/{bookingId}/payments/{paymentId}/simulations`: chỉ mở khi bật cờ môi trường demo (`PAYMENT_SIMULATION_ENABLED`), nhận `outcome` (`succeeded` | `failed`), trả `202 processing`. **Trạng thái `202` không xác nhận đơn**; chỉ webhook `POST /internal/payment-events` đã được N4 xác minh chữ ký HMAC + Ed25519 JWT mới làm đổi trạng thái đơn.
2. **Xử lý Callback từ Payment (handler nghiệp vụ N3):**
   - `payment.failed` (khi booking đang `pending_payment`, `W1-N3-AC26`): ghi `processed_payment_events`, đổi attempt → `failed`, booking → `payment_failed` và **nhả ghế về `available` ngay**. Không cho tạo payment mới trên đơn đã fail; khách muốn mua lại phải tạo hold/booking mới. Callback `payment.failed` đến muộn sau khi booking đã `confirmed` không đảo ngược trạng thái.
   - `payment.succeeded` (khi booking đang `pending_payment`, `now < expires_at` và toàn bộ `showtime_seats` vẫn thuộc booking): trong 1 transaction ghi `processed_payment_events`, attempt → `succeeded` (`confirmed_for_booking = true`), booking → `confirmed`, `showtime_seats` → `sold`, phát đủ `tickets` (`valid`) và ghi `outbox_events` (`ticket_issued`).
   - `payment.succeeded` đến muộn / thừa (`W1-N3-AC10`): nếu booking đã `expired`, `payment_failed`, `cancelled` hoặc đã mất quyền giữ ghế → ghi `processed_payment_events` (ghi nhận khoản thu hợp lệ), đưa yêu cầu hoàn tiền toàn phần vào `outbox_events` (`kind = 'payment.refund'`, `reason = 'late_payment'` hoặc `'duplicate_payment'`), **không phát vé và không giải phóng/ghi đè ghế của đơn khác**.
   - **Webhook đến trước response tạo Payment:** Khi `payment_attempts.external_payment_id` đang `NULL` do race condition mạng giữa response `POST /internal/payments` và webhook callback, Core được phép gán `external_payment_id` từ `paymentId` của webhook sau khi xác minh `attemptRef`, `bookingRef` và `amountVnd` đều khớp (dưới lock `showtime → booking → attempt`), rồi tiếp tục xử lý trạng thái bình thường để không từ chối nhầm webhook hợp lệ.
   - **Sai lệch `amount`/`refs`:** trả `409`, ghi cảnh báo đối soát (reconciliation), **không ghi `processed_payment_events`** và không đổi booking/ghế/vé/email.
3. **Chính sách Hủy đơn (`W1-N3-AC27..AC31`):**
   - **Đơn `pending_payment` chưa xác nhận (`AC27`):** chuyển `cancelled`, nhả toàn bộ ghế về `available` ngay, trả **`200 { id, status: "cancelled" }`**. Nếu `payment.succeeded` đến sau đó sẽ đi nhánh hoàn tiền `late_payment`.
   - **Đơn `confirmed` (`AC28`):** chỉ cho hủy **toàn bộ đơn** khi thỏa đồng thời:
     - `now <= starts_at - 120 phút` (trước giờ chiếu tối thiểu 120 phút; quá sát giờ trả `409 CANCELLATION_NOT_ALLOWED`).
     - Chưa có vé nào `checked_in` (có vé đã soát trả `409 TICKET_ALREADY_USED`).
     - Chuyển tất cả vé `valid → void` trong cùng transaction.
   - **Đơn `confirmed` miễn phí (`totalVnd = 0`, `AC29`):** void vé, đổi booking → `cancelled`, nhả toàn bộ ghế `sold → available` ngay, trả **`200 { id, status: "cancelled" }`**, không gọi Payment/refund.
   - **Đơn `confirmed` trả phí (`totalVnd > 0`, `AC30`):** void vé, đổi booking → `cancellation_pending`, ghi outbox `payment.refund` **hoàn 100% `totalVnd` (bao gồm cả combo)**, trả **`202 { id, status: "cancellation_pending" }`**. Ghế `sold` chỉ được nhả về `available` và booking chuyển `cancelled` khi nhận webhook `refund.succeeded` (`reason = 'booking_cancellation'`) khớp đúng `attempt`/`refundRef`. Nếu refund hết retry và ghi `refund.failed`, booking giữ nguyên `cancellation_pending` để operator chạy retry bằng cùng `refundRef`.
   - **Admin hủy hỗ trợ (`POST /operations/bookings/{bookingId}/cancellations`, `AC31`):** bắt buộc `reason` + `Idempotency-Key`; áp dụng **đúng cùng policy** như trên (không override mốc 120 phút hoặc vé đã soát); lưu `cancelled_by_user_id` và `cancellation_reason`. Manager/Staff gọi trả `403`.

### 1.6. Bốn tình huống bắt buộc (`W1-N3-AC08..AC11`)

| # | Tình huống | Cơ chế xử lý & Kết quả bắt buộc |
|---|---|---|
| 1 | **Tranh chấp cùng 1 ghế (`AC08`)** | Hai request `POST /showtimes/{id}/holds` (hoặc `PATCH`) cùng nhắm 1 ghế được tuần tự hóa dưới lock `SELECT ... FOR UPDATE` trên `showtimes` rồi `showtime_seats` theo `seat_id` tăng dần. Đúng **1 request thành công (`201`/`200`)**, request còn lại nhận **`409 SEAT_UNAVAILABLE`** và không làm hỏng trạng thái ghế. |
| 2 | **Hold hết hạn (`AC09`)** | Khi `clock_timestamp() >= expires_at`, thao tác ghi tiếp theo (cleanup lười trước khi kiểm ghế) chuyển hold `active → expired` (hoặc booking `pending_payment → expired`) và giải phóng đúng ghế thuộc hold/booking đó về `available`. Read public cũng coi ghế `held` quá hạn là `available`. Hold cũ không thể đổi ghế hay tạo booking (`409 HOLD_EXPIRED`). |
| 3 | **Thanh toán đến muộn sau khi mất ghế (`AC10`)** | `payment.succeeded` đến sau khi booking `expired`/`payment_failed`/`cancelled` hoặc ghế đã thuộc khách khác: Core ghi nhận event thu, xếp hàng `outbox_events` (`payment.refund`, reason `late_payment`), **không phát vé**, **không đụng vào ghế/vé của khách mới**. |
| 4 | **QR hợp lệ chỉ được soát 1 lần (`AC11`)** | Kiểm tra & khóa `showtime → booking → ticket`, chèn `ticket_check_ins` (`UNIQUE(ticket_id)`) và đổi `tickets.status = 'checked_in'` atomic. Lần quét/nhập thứ hai trả **`409 TICKET_ALREADY_USED`** (xem chi tiết tại [Tickets Module](../tickets/README.md)). |

---

## 2. API Contract, Headers & Chuỗi ví dụ nghiệp vụ

Tất cả endpoint sử dụng prefix `/api/v1`. Nguồn chuẩn machine-readable: [`contracts/openapi.core.json`](../../../../../contracts/openapi.core.json) (`v0.2.0`) và [`docs/design/api-contract.md`](../../../../../docs/design/api-contract.md).

### 2.1. Danh mục API thuộc Booking Module (và giao điểm Tickets/Catalog)

| Method | Endpoint | Chức năng | Headers bắt buộc / tùy chọn | Thành công | Mã lỗi `409` nghiệp vụ (`x-error-codes`) | Quyền |
|---|---|---|---|---|---|---|
| `GET` | `/showtimes/{showtimeId}/seats` *(N2)* | Đọc sơ đồ & trạng thái ghế (polling 3s) | — | `200` | — | Public |
| `POST` | `/showtimes/{showtimeId}/holds` | Giữ ghế (1–8 vị trí), cấp `holdToken` cho Guest | `Idempotency-Key`*, `X-Guest-Session` (Guest*) / `Authorization` (Customer*) | `201` | `SEAT_UNAVAILABLE`, `ORPHAN_SEAT`, `HOLD_ALREADY_ACTIVE`, `SHOWTIME_NOT_BOOKABLE`, `PRICE_UNAVAILABLE`, `IDEMPOTENCY_MISMATCH` | Guest / Customer |
| `PATCH` | `/holds/{holdId}` | Đổi danh sách ghế atomic trước booking | `X-Hold-Token` (Guest*) / `Authorization` (Customer*) | `200` | `HOLD_EXPIRED`, `HOLD_NOT_ACTIVE`, `HOLD_VERSION_CONFLICT`, `SEAT_UNAVAILABLE`, `ORPHAN_SEAT`, `PRICE_UNAVAILABLE` | Chủ hold |
| `DELETE` | `/holds/{holdId}` | Giải phóng hold chưa tạo đơn | `X-Hold-Token` (Guest*) / `Authorization` (Customer*) | `200` | `HOLD_CONVERTED` | Chủ hold |
| `POST` | `/bookings` | Tạo đơn, chốt snapshot giá server | `Idempotency-Key`*, `X-Hold-Token` (Guest*) / `Authorization` (Customer*) | `201` | `HOLD_EXPIRED`, `HOLD_NOT_ACTIVE`, `HOLD_VERSION_CONFLICT`, `IDEMPOTENCY_MISMATCH`, `COMBO_UNAVAILABLE`, `PRICE_UNAVAILABLE` | Chủ hold |
| `POST` | `/bookings/lookup` | Tra cứu đơn Guest bằng `bookingCode` trong body | — | `200` | — *(sai mã trả `404`)* | Public + mã Guest |
| `GET` | `/me/bookings` | Lịch sử đơn của Customer (`createdAt DESC, id`) | `Authorization`* | `200` | — | Customer |
| `GET` | `/bookings/{bookingId}` | Chi tiết đơn chính chủ Customer | `Authorization`* | `200` | — *(sai chủ trả `404`)* | Customer chủ đơn |
| `POST` | `/bookings/{bookingId}/payments` | Khởi tạo 1 payment attempt (đơn `totalVnd > 0`) | `Idempotency-Key`*, `X-Booking-Code` (Guest*) / `Authorization` (Customer*) | `201` / `202` | `BOOKING_NOT_PAYABLE`, `IDEMPOTENCY_MISMATCH`, `PAYMENT_ALREADY_PENDING` | Chủ đơn |
| `POST` | `/bookings/{bookingId}/payments/{paymentId}/simulations` | Mô phỏng kết quả thanh toán (`succeeded`/`failed`) | `X-Booking-Code` (Guest*) / `Authorization` (Customer*) | `202` | `BOOKING_NOT_PAYABLE`, `PAYMENT_NOT_READY`, `PAYMENT_OUTCOME_CONFLICT` | Chủ đơn · demo only |
| `POST` | `/bookings/{bookingId}/cancellations` | Hủy đơn theo chính sách | `Idempotency-Key`*, `X-Booking-Code` (Guest*) / `Authorization` (Customer*) | `200` / `202` | `CANCELLATION_NOT_ALLOWED`, `TICKET_ALREADY_USED`, `IDEMPOTENCY_MISMATCH`, `CANCELLATION_ALREADY_REQUESTED` | Chủ đơn |
| `GET` | `/operations/bookings` | Danh sách đơn vận hành theo rạp | `Authorization`* | `200` | — | Manager@rạp / Admin |
| `GET` | `/operations/bookings/{bookingId}` | Chi tiết đơn vận hành (masked contact, không raw QR) | `Authorization`* | `200` | — | Manager@rạp / Admin |
| `POST` | `/operations/bookings/{bookingId}/cancellations` | Admin hủy hỗ trợ theo cùng policy | `Idempotency-Key`*, `Authorization`* | `200` / `202` | `CANCELLATION_NOT_ALLOWED`, `TICKET_ALREADY_USED`, `IDEMPOTENCY_MISMATCH`, `CANCELLATION_ALREADY_REQUESTED` | Admin |

> Các endpoint `POST /ticket-check-ins` và `GET /operations/showtimes/{showtimeId}/attendees` được đặc tả chi tiết tại [Tickets Module README](../tickets/README.md).

### 2.2. Bảng đối chiếu ID Fixture (OpenAPI Mock vs `database/seed.sql`)

| Đối tượng | OpenAPI v0.2.0 Fixture UUID | `database/seed.sql` (Suất `on_sale` của N2) | Ghi chú |
|---|---|---|---|
| Cinema | `00000000-0000-4000-8000-000000000003` | `47edf11c-8622-b2ec-4eb2-09eae32c29ec` (`cinema-demo:cinema:1`) | Rạp đang active |
| Auditorium | `00000000-0000-4000-8000-000000000004` | `4034ee11-48a4-fe44-9153-8855bef51257` (`cinema-demo:room:1`) | Phòng 1 thuộc Cinema 1 |
| Showtime (`on_sale`) | `00000000-0000-4000-8000-000000000009` | `2601583a-cb88-a39c-1845-19545537540f` (`cinema-demo:show:2`) | Suất 2D tương lai, 5 ghế `available` |
| Seat `A1` (`standard`, 95.000đ) | `00000000-0000-4000-8000-000000000007` | `0458530c-c249-6175-be79-670b1d120dc0` (`cinema-demo:seat:1`) | `price_rules`: `95000` |
| Seat `A2` (`standard`, 95.000đ) | `00000000-0000-4000-8000-000000000008` | `d93c7229-69c8-250a-b255-b68475ea3fda` (`cinema-demo:seat:2`) | Dùng cho ví dụ đổi ghế `PATCH` |
| Combo (65.000đ) | `00000000-0000-4000-8000-000000000010` | `510bc688-ad8b-7ef4-efe1-4119bb1b3afb` (`cinema-demo:combo:1`) | `Combo Bắp Nước 1` thuộc Cinema 1 |
| Hold | `00000000-0000-4000-8000-000000000011` | — *(tạo runtime)* | `version: 1 → 2` |
| Booking | `00000000-0000-4000-8000-000000000012` | — *(tạo runtime)* | Tổng `160000` = `95000` + `65000` |
| Core Payment Attempt (`paymentId`/`attemptRef`) | `00000000-0000-4000-8000-000000000013` | — *(tạo runtime)* | Tách biệt với `external_payment_id` `...0014` bên Payment |
| Ticket (`A1`) | `00000000-0000-4000-8000-000000000019` | — *(tạo runtime)* | `qrToken` canonical 8 ký tự (VD: `K7M9Q3XA` — chỉ minh họa định dạng / fixture mock, không đảm bảo chữ ký HMAC hợp lệ) |

### 2.3. Chuỗi ví dụ nghiệp vụ xuyên suốt (`W1-N3-AC05`, `AC06`, `AC07`)

> **Lưu ý về mã fixture trong các ví dụ bên dưới:**
> - Fixture Hold Token là `AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQ`; fixture Booking Code là `BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBQ`. Mỗi fixture có đúng 43 ký tự base64url theo Credential Contract (`Database Contract §3.2`); đây là giá trị mock theo định dạng, không khẳng định là HMAC hợp lệ cho một UUID cụ thể. Quy tắc sinh mã thực tế tại Core không tự bổ sung tiền tố `hold_` hoặc `booking_`.
> - Mã vé `K7M9Q3XA` (hiển thị `4-4`: `K7M9-Q3XA`) chỉ là **mã minh họa định dạng / fixture mock**, không đảm bảo chữ ký HMAC hợp lệ.

#### Bước 1 · Xem sơ đồ ghế suất mở bán (`GET /api/v1/showtimes/00000000-0000-4000-8000-000000000009/seats`)

```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seats": [
      {
        "id": "00000000-0000-4000-8000-000000000007",
        "label": "A1",
        "rowLabel": "A",
        "seatNumber": 1,
        "segmentNo": 1,
        "kind": "standard",
        "status": "available",
        "x": 1,
        "y": 1,
        "priceVnd": 95000
      }
    ]
  }
}
```

#### Bước 2 · Giữ ghế (`POST /api/v1/showtimes/00000000-0000-4000-8000-000000000009/holds`)

- **Guest:** gửi `Idempotency-Key: hold-demo-1` và `X-Guest-Session: 00000000-0000-4000-8000-000000000099`. Response trả `holdToken` khác `null`:
- **Customer:** gửi `Idempotency-Key: hold-demo-1` và `Authorization: Bearer <access_jwt>` (không cần `X-Guest-Session`). Response trả `holdToken: null`.

```json
// Request
{ "seatIds": ["00000000-0000-4000-8000-000000000007"] }

// Response 201 (Guest)
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000011",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seatIds": ["00000000-0000-4000-8000-000000000007"],
    "version": 1,
    "expiresAt": "2026-12-20T10:05:00Z",
    "holdToken": "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQ"
  }
}
```

#### Bước 3 · Đổi ghế atomic trước khi tạo đơn (`PATCH /api/v1/holds/00000000-0000-4000-8000-000000000011`)

Guest gửi `X-Hold-Token: AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQ` (Customer gửi `Authorization: Bearer <access_jwt>`). `version` tăng `1 → 2`, `expiresAt` và `holdToken` **giữ nguyên**:

```json
// Request
{
  "seatIds": ["00000000-0000-4000-8000-000000000008"],
  "expectedVersion": 1
}

// Response 200
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000011",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seatIds": ["00000000-0000-4000-8000-000000000008"],
    "version": 2,
    "expiresAt": "2026-12-20T10:05:00Z"
  }
}
```

#### Bước 4 · Tạo đơn & chốt giá phía Core (`POST /api/v1/bookings`)

Gửi `Idempotency-Key: booking-demo-1` và `X-Hold-Token` (Guest) hoặc `Authorization: Bearer <jwt>` (Customer). Core tự tính `ticketSubtotalVnd = 95000`, `comboSubtotalVnd = 65000`, `totalVnd = 160000` (bỏ qua mọi giá client):

```json
// Request
{
  "holdId": "00000000-0000-4000-8000-000000000011",
  "holdVersion": 1,
  "combos": [{ "comboId": "00000000-0000-4000-8000-000000000010", "quantity": 1 }],
  "contact": {
    "name": "Nguyễn Linh",
    "email": "linh@example.test",
    "phone": "0900000000"
  }
}

// Response 201 (Nhánh trả phí · Guest — Customer có bookingCode: null)
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "bookingCode": "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBQ",
    "status": "pending_payment",
    "paymentRequired": true,
    "totalVnd": 160000,
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "expiresAt": "2026-12-20T10:05:00Z",
    "seats": [
      { "seatId": "00000000-0000-4000-8000-000000000007", "seatLabel": "A1", "seatKind": "standard", "priceVnd": 95000 }
    ],
    "combos": [
      { "comboId": "00000000-0000-4000-8000-000000000010", "name": "Combo Bắp Nước", "unitPriceVnd": 65000, "quantity": 1 }
    ],
    "tickets": []
  }
}
```

> **Minh họa nhánh đơn miễn phí (`totalVnd = 0`):** Khi ghế giá `0 VND` và không chọn combo (hoặc combo giá `0`), `POST /bookings` trả ngay `201` với `status: "confirmed"`, `paymentRequired: false`, `totalVnd: 0`, `tickets: [{ id, seatLabel: "A1", status: "valid", qrToken: "K7M9Q3XA" }]` và bỏ qua hoàn toàn Bước 5.

#### Bước 5 · Khởi tạo & Mô phỏng thanh toán (chỉ khi `paymentRequired: true`)

Guest gửi `X-Booking-Code: BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBQ` (Customer gửi `Authorization: Bearer <jwt>`):

```json
// POST /api/v1/bookings/00000000-0000-4000-8000-000000000012/payments (Idempotency-Key: pay-demo-1)
// Response 201
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "paymentId": "00000000-0000-4000-8000-000000000013",
    "status": "pending",
    "checkoutPath": "/api/v1/bookings/00000000-0000-4000-8000-000000000012/payments/00000000-0000-4000-8000-000000000013/simulations"
  }
}

// POST /api/v1/bookings/00000000-0000-4000-8000-000000000012/payments/00000000-0000-4000-8000-000000000013/simulations
// Request: { "outcome": "succeeded" }
// Response 202 (đang xử lý; chờ webhook payment.succeeded để xác nhận)
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "paymentId": "00000000-0000-4000-8000-000000000013",
    "status": "processing"
  }
}
```

#### Bước 6 · Xem vé đã phát hành (Guest Lookup vs Customer Detail)

- **Guest:** `POST /api/v1/bookings/lookup` với body `{"bookingCode": "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBQ"}` → `contact` được che (`"Nguyễn L***"`, `"l***@example.test"`, `"******0000"`), `tickets[0].qrToken = "K7M9Q3XA"` (chỉ khi `confirmed` + `valid`).
- **Customer:** `GET /api/v1/bookings/00000000-0000-4000-8000-000000000012` với `Authorization: Bearer <jwt>` → `contact` đầy đủ, `tickets[0].qrToken = "K7M9Q3XA"`.
- **Soát vé tại rạp:** Nhân viên rạp nhập/dán `qrToken` gọi `POST /api/v1/ticket-check-ins` → xem tiếp ví dụ ở [Tickets Module README](../tickets/README.md).

#### Ví dụ các trường hợp lỗi bắt buộc (`W1-N3-AC12`, `AC13`, `AC16`, `AC20`)

- **Vượt giới hạn 8 ghế (`POST /showtimes/{id}/holds` → `422 VALIDATION_ERROR`):**
  ```json
  // Request vi phạm (9 UUID > maxItems 8)
  { "seatIds": ["uuid-1", "uuid-2", "uuid-3", "uuid-4", "uuid-5", "uuid-6", "uuid-7", "uuid-8", "uuid-9"] }

  // Response 422
  {
    "success": false,
    "statusCode": 422,
    "message": "Dữ liệu không hợp lệ",
    "error": { "code": "VALIDATION_ERROR", "details": [{ "field": "seatIds", "code": "too_big" }] },
    "requestId": "req_demo"
  }
  ```
- **Tranh ghế (`POST /showtimes/{id}/holds?__status=409` → `409 SEAT_UNAVAILABLE`):**
  ```json
  {
    "success": false,
    "statusCode": 409,
    "message": "Xung đột trạng thái",
    "error": { "code": "SEAT_UNAVAILABLE", "details": [] },
    "requestId": "req_demo"
  }
  ```
- **Tra cứu mã Guest không tồn tại (`POST /bookings/lookup?__status=404` → `404 NOT_FOUND`):**
  ```json
  {
    "success": false,
    "statusCode": 404,
    "message": "Không tìm thấy tài nguyên",
    "error": { "code": "NOT_FOUND", "details": [] },
    "requestId": "req_demo"
  }
  ```

---

## 3. Thiết kế Dữ liệu, Giao dịch, Idempotency & Credential HMAC

### 3.1. Sơ đồ quan hệ (ERD) & Bảng dữ liệu sở hữu

```mermaid
erDiagram
    showtimes ||--o{ showtime_seats : "snapshot kho ghế (showtime_id, auditorium_id)"
    showtimes ||--o{ seat_holds : "showtime_id"
    showtimes ||--o{ bookings : "showtime_id"
    seat_holds |o--o{ showtime_seats : "hold_id (khi held)"
    seat_holds ||--o| bookings : "hold_id UNIQUE (1-1)"
    bookings ||--|{ booking_seats : "snapshot giá ghế"
    bookings ||--o{ booking_combos : "snapshot giá combo"
    bookings |o--o{ showtime_seats : "booking_id (held/sold)"
    bookings ||--o| payment_attempts : "booking_id UNIQUE (tối đa 1)"
    payment_attempts ||--o{ processed_payment_events : "payment_attempt_id"
    booking_seats ||--o| tickets : "(booking_id, seat_id) UNIQUE"
    tickets ||--o| ticket_check_ins : "ticket_id UNIQUE"
```

| Bảng (`cinema_core`) | Vai trò trong Booking Module | Trường cốt lõi & Ràng buộc chính (theo `docs/design/database-contract.md`) |
|---|---|---|
| `showtime_seats` | Kho ghế snapshot theo suất | `PK(showtime_id, seat_id)`; FK ghép `(showtime_id, auditorium_id)` & `(seat_id, auditorium_id)`; snapshot immutable `row_label`, `seat_number`, `segment_no`, `seat_kind`, `x`, `y`; `status` (`available`/`held`/`sold`), `hold_id`, `hold_expires_at`, `booking_id`. Index `(hold_expires_at) WHERE status='held'` và `(showtime_id, row_label, segment_no, seat_number)`. |
| `seat_holds` | Phiên giữ ghế & idempotency tạo hold | `customer_id XOR guest_secret_hash`; `guest_session_hash` & `credential_key_version` bắt buộc iff Guest; `expires_at`, `status` (`active`/`released`/`expired`/`converted`), `version >= 1`, `actor_key`, `create_key`, `create_hash`, `create_result`, `create_replay_until`. Partial `UNIQUE(actor_key, showtime_id, create_key)`. |
| `bookings` | Đơn đặt vé & idempotency tạo/hủy đơn | `UNIQUE(hold_id)`, `FK(hold_id, showtime_id)`; `booking_code_hash` & `credential_key_version` nonnull iff Guest; `contact_name/email/phone` NOT NULL; `status` (`pending_payment`/`confirmed`/`expired`/`payment_failed`/`cancellation_pending`/`cancelled`); `total_vnd >= 0`; cột idempotency tách biệt cho `create_*` và `cancel_*`; audit `cancellation_requested_at`, `cancellation_reason`, `cancelled_by_user_id`. |
| `booking_seats` | Snapshot ghế & giá vé tại lúc đặt | `PK(booking_id, seat_id)`, `FK(booking_id, showtime_id)`, `FK(showtime_id, seat_id)`, `seat_label`, `seat_kind`, `price_vnd >= 0` (immutable). |
| `booking_combos` | Snapshot combo & đơn giá tại lúc đặt | `PK(booking_id, combo_id)`, `FK(bookings)`, `FK(combos)`, `name`, `unit_price_vnd >= 0`, `quantity > 0` (immutable). |
| `payment_attempts` | Lần thử thanh toán (tối đa 1/booking) | `UNIQUE(booking_id)`, `UNIQUE(external_payment_id)`, `amount_vnd > 0`, `status` (`pending`/`succeeded`/`failed`/`refunded`), `confirmed_for_booking`, cột idempotency `actor_key`/`create_key`/`create_hash`/`create_result`/`create_replay_until`. |
| `processed_payment_events` | Projection sự kiện thanh toán & chống lặp | `event_id PK`, `payment_attempt_id`, `kind` (`payment.succeeded`/`payment.failed`/`refund.succeeded`/`refund.failed`), `payload_hash`, `payment_id`, `refund_id`, `refund_ref`, `reason`, `amount_vnd > 0`, `currency = 'VND'`, `occurred_at`. Partial `UNIQUE(payment_id) WHERE kind='payment.succeeded'`, `UNIQUE(refund_id) WHERE kind='refund.succeeded'`. |
| `outbox_events` | Hàng đợi outbox nội bộ (dùng chung Core) | `UNIQUE(kind, dedup_key)`, `kind` (`payment.create`/`payment.refund`/`notification.send`), `status`, `attempts`, `next_attempt_at`, `claimed_until`, `last_error_code`. Không lưu raw token/QR plaintext. |

### 3.2. Đối chiếu Baseline Starter (`database/001_init_schema.sql`, `database/seed.sql`) vs Schema đích

Đã đối chiếu SQL/seed starter với Database Contract, ghi nhận các phần đã khớp và các sai lệch cần cập nhật trong tuần 2. [`docs/design/database-contract.md`](../../../../../docs/design/database-contract.md) là **nguồn chuẩn duy nhất về schema đích**; phần đối chiếu SQL starter bên dưới chỉ để tham khảo hiện trạng. Không sửa `database/001_init_schema.sql` hoặc `database/seed.sql` trong PR này.
- **Đã có sẵn ở starter:** FK ghép `(showtime_id, auditorium_id)` và `(seat_id, auditorium_id)` trên `showtime_seats`; FK ghép `(hold_id, showtime_id)` trên `bookings`; FK ghép `(booking_id, showtime_id)` và `(showtime_id, seat_id)` trên `booking_seats`; `UNIQUE(hold_id)` trên `bookings`; CHECK ràng buộc trạng thái `showtime_seats` (`available`/`held`/`sold`); `seed.sql` có suất `on_sale` tương lai (`cinema-demo:show:2`) đủ 5 ghế `available`, 3 loại giá (`standard`/`vip`/`couple`) và 5 combo cùng `cinema-demo:cinema:1`.
- **Cần bổ sung vào baseline DDL đích Tuần 2 (N2 viết, N3 review theo `W2-N3-AC04`):**
  1. `showtime_seats`: thêm các cột snapshot vị trí (`row_label`, `seat_number`, `segment_no`, `seat_kind`, `x`, `y`) và index `(showtime_id, row_label, segment_no, seat_number)`.
  2. `seat_holds`: thêm `credential_key_version`, `guest_session_hash`, `version`, `actor_key` và các cột idempotency `create_*` + partial unique index.
  3. `bookings`: cho phép `booking_code_hash` nullable (chỉ nonnull với Guest `user_id IS NULL`), bắt buộc `contact_phone NOT NULL`, thêm `payment_failed` vào CHECK `status`, thêm `credential_key_version`, `failure_reason`, cột idempotency `create_*` / `cancel_*` và audit hủy (`cancellation_requested_at`, `cancellation_reason`, `cancelled_by_user_id`).
  4. `payment_attempts`: thêm `UNIQUE(booking_id)`, `confirmed_for_booking`, cột idempotency `create_*`.
  5. `processed_payment_events`: thêm `payload_hash`, `payment_id`, `refund_id`, `refund_ref`, `reason`, `amount_vnd`, `currency`, `occurred_at` và 2 partial unique index kinh tế.
  6. `outbox_events`: thêm `dedup_key` (`UNIQUE(kind, dedup_key)`), `claimed_until`, `last_error_code`.
  7. `tickets`: chuyển sang `ticket_public_code CHAR(5) NOT NULL UNIQUE` theo `Database Contract §3.3` (chi tiết tại [Tickets README](../tickets/README.md)).

### 3.3. Bảng trạng thái (State Machines)

| Thực thể | Chuyển đổi hợp lệ | Trạng thái kết thúc (Terminal) |
|---|---|---|
| `seat_holds` | `active → released` (DELETE) · `active → expired` (`now >= expires_at`) · `active → converted` (`POST /bookings`) | `released`, `expired`, `converted` |
| `showtime_seats` | `available → held` (POST/PATCH hold) · `held → available` (DELETE/PATCH/expiry/fail/pending cancel) · `held → sold` (confirm paid/free) · `sold → available` (chỉ sau hủy free hoặc `refund.succeeded` của `booking_cancellation`) | — *(tái sử dụng khi hủy hợp lệ)* |
| `bookings` | `pending_payment → confirmed` (webhook success) · `pending_payment → expired` (`now >= expires_at`) · `pending_payment → payment_failed` (webhook fail) · `pending_payment → cancelled` (cancel pending) · `[new total=0] → confirmed` · `confirmed → cancelled` (cancel free) · `confirmed → cancellation_pending → cancelled` (cancel paid + `refund.succeeded`) | `expired`, `payment_failed`, `cancelled` |
| `payment_attempts` | `pending → succeeded` · `pending → failed` · `succeeded → refunded` | `failed`, `refunded` |

### 3.4. Thứ tự khóa Transaction & Phân tích các ca đua (`W1-N3-AC08`, `AC14`, `AC21`)

Mọi thao tác ghi tác động kho ghế / booking / vé của một suất đều khóa theo thứ tự cố định chống deadlock (`Database Contract §3.1`):
```text
1. SELECT ... FROM showtimes WHERE id = $1 FOR UPDATE
2. seat_holds (FOR UPDATE)
3. bookings (FOR UPDATE)
4. payment_attempts (FOR UPDATE)
5. showtime_seats (ORDER BY seat_id ASC FOR UPDATE)
6. tickets (ORDER BY id ASC FOR UPDATE)
```
- Luôn lấy 1 mốc `clock_timestamp()` từ DB **sau khi đã giữ lock** để kiểm tra hạn (tránh dùng `now()` lúc bắt đầu transaction trước khi chờ khóa).
- **Tuyệt đối không gọi REST (Payment/Notification) hay gửi email bên trong DB transaction**; ghi `outbox_events` trong transaction rồi gọi dịch vụ bên ngoài sau commit.

**Các ca đua (Race Conditions) bắt buộc xử lý & kiểm thử ở Tuần 2–3:**
1. **Hai `POST /holds` tranh cùng 1 ghế:** serialize qua lock `showtimes` → người sau đọc lại `showtime_seats` đã `held` → trả `409 SEAT_UNAVAILABLE`.
2. **`PATCH /holds/{id}` đua với `POST /holds` khác hoặc `DELETE /holds/{id}` / `POST /bookings`:**
   - Nếu `DELETE` hoặc `POST /bookings` chạy trước: hold đã `released`/`converted` → `PATCH` nhận `409 HOLD_NOT_ACTIVE`.
   - Nếu hai `PATCH` cùng `expectedVersion = 1` chạy song song với danh sách ghế khác nhau: request đầu thành công (`version → 2`), request sau nhận `409 HOLD_VERSION_CONFLICT`.
   - Nếu `PATCH` đua với `POST /bookings` gửi `holdVersion = 1`: nếu `PATCH` thắng trước (`version → 2`), `POST /bookings` nhận `409 HOLD_VERSION_CONFLICT` để client xác nhận lại danh sách ghế mới.
3. **Hold/Booking expiry đua với `POST /bookings` hoặc webhook `payment.succeeded`:** kiểm `clock_timestamp() < expires_at` dưới lock `showtimes` + `bookings`; nếu quá hạn thì không confirm mà chuyển nhánh `expired` / queue refund `late_payment`.
4. **Hủy đơn `confirmed` đua với `POST /ticket-check-ins`:** cả hai cùng khóa `showtimes → bookings → tickets` → nếu check-in thắng trước thì cancel thấy vé `checked_in` và trả `409 TICKET_ALREADY_USED`; nếu cancel thắng trước thì check-in thấy vé `void` và trả `409 TICKET_NOT_VALID`.
5. **Idempotency request đồng thời cùng `actor/key/hash`:** bảo vệ bằng partial `UNIQUE` + lock; không tạo 2 hold/booking/attempt trùng.
6. **Webhook Payment đến trước response tạo Payment (`POST /internal/payments`):** dưới lock `showtimes → bookings → payment_attempts`, nếu `external_payment_id IS NULL` và `attemptRef`, `bookingRef`, `amountVnd` đều khớp thì Core bind `external_payment_id` từ webhook và xử lý tiếp; nếu bất kỳ trường nào không khớp thì trả `409` và không ghi revenue.

### 3.5. Idempotency theo bảng nghiệp vụ (`DB-02`, `W1-N3-AC15`)

Không dùng bảng idempotency chung; metadata lưu trực tiếp trên 3 bảng nghiệp vụ:
- `seat_holds` (`create_*`): thao tác `POST /showtimes/{showtimeId}/holds` (scope: `actor_key + showtime_id + create_key`).
- `bookings` (`create_*` và `cancel_*` tách riêng): thao tác `POST /bookings` và `POST /bookings/{id}/cancellations` / `POST /operations/bookings/{id}/cancellations`.
- `payment_attempts` (`create_*`): thao tác `POST /bookings/{id}/payments`.

**Quy tắc chung:**
- `Idempotency-Key`: `^[A-Za-z0-9._:-]{1,128}$`.
- **Auth trước replay:** luôn xác thực actor (JWT / `X-Hold-Token` / `X-Booking-Code` / `X-Guest-Session`) trước khi tra cứu bản ghi idempotency.
- **Canonical Request Hash:** SHA-256 trên canonical JSON gồm `method`, `path`, `resourceId` và payload đã validate/chuẩn hóa (sort object keys; sort `seatIds` và `combos` theo ID).
- Cùng key + cùng hash: trả đúng HTTP status & DTO ban đầu (replay **7 ngày sau khi thao tác/đơn đạt terminal**). Cùng key + khác hash: trả **`409 IDEMPOTENCY_MISMATCH`**, không mutate DB.
- Cột `*_result` **không lưu plaintext raw token**; chỉ lưu DTO snapshot đã bỏ trường bí mật cùng reference ID/phiên bản để tái tạo đúng credential gốc khi replay.

### 3.6. Giao diện Credential Helper HMAC (`Database Contract §3.2–3.3`, `W1-N3-AC04`)

Core dùng chung 1 helper duy nhất **`services/api/src/modules/credentials/crypto.js`** (do **N1** triển khai và giữ README riêng từ Tuần 2; **N3** tiêu thụ trong Booking/Tickets và seed fixture).

| Purpose | Nguồn dữ liệu đầu vào | Dữ liệu lưu DB | Biến môi trường (Core-only) | Output / Tái tạo |
|---|---|---|---|---|
| `hold` | `seat_holds.id` (UUID) + `credential_key_version` | `guest_secret_hash` (SHA-256 hex 64) + `credential_key_version` (nullable Customer) | `CORE_CREDENTIAL_ACTIVE_KEY_VERSION`, `CORE_CREDENTIAL_KEYS_JSON` (32 byte/version) | Đúng 43 ký tự `base64url` không padding; `HMAC-SHA256(keyBytes, "cinema:v1:hold:<uuid>:<ver>")` *(không thêm tiền tố `hold_`)* |
| `booking` | `bookings.id` (UUID) + `credential_key_version` | `booking_code_hash` (SHA-256 hex 64) + `credential_key_version` (nullable Customer) | `CORE_CREDENTIAL_ACTIVE_KEY_VERSION`, `CORE_CREDENTIAL_KEYS_JSON` | Đúng 43 ký tự `base64url` không padding; `HMAC-SHA256(keyBytes, "cinema:v1:booking:<uuid>:<ver>")` *(không thêm tiền tố `booking_`)* |
| `ticket` | `tickets.ticket_public_code` (5 ký tự ngẫu nhiên) | `tickets.ticket_public_code` (`CHAR(5) UNIQUE`, **không lưu hash/version/full token**) | `TICKET_SECRET` (độc lập, base64 >= 32 byte, không auto rotate) | 8 ký tự canonical (`5 public + 3 HMAC base27`) — xem chi tiết tại [Tickets README](../tickets/README.md) |

**Interface hàm N3 sử dụng từ `credentials/crypto.js`:**
- `issueCredential(purpose, uuid, keyVersion)` → `{ token, tokenHash, keyVersion }` (chỉ dùng cho `purpose` là `"hold"` hoặc `"booking"`).
- `verifyCredential(rawToken, expectedHash)` → `boolean` (so sánh `timingSafeEqual` trên SHA-256 hash).
- `issueTicketPublicCode()` → chuỗi 5 ký tự từ `crypto.randomInt(27)` trên alphabet `ABCDEFGHJKMNPQRTUVWXY346789`.
- `deriveTicketQrToken(publicCode)` → chuỗi 8 ký tự canonical `publicCode + 3-char HMAC`.
- **Fail-closed & Rotation:** thiếu `keyVersion` hoặc `TICKET_SECRET` trả `503 SERVICE_UNAVAILABLE` (không phát mã thay thế). Rotate `CORE_CREDENTIAL_ACTIVE_KEY_VERSION` chỉ áp dụng cho hold/booking mới; bản ghi cũ giữ nguyên `credential_key_version` nên replay/lookup vẫn tái tạo đúng mã cũ. Không tự bổ sung tiền tố `hold_` hoặc `booking_` vào quy tắc sinh mã thực tế (chuỗi có tiền tố ở `§2.3`/`§4.2` chỉ là fixture mock khớp OpenAPI). Không chia sẻ key với Payment, Notification hay frontend; không log token/hash/key.

---

## 4. Fixture đo hiệu năng ghế, Mapping FR/BR & Kế hoạch Kiểm thử

### 4.1. Chốt Fixture & Phương pháp đo hiệu năng ghế với N2 (`W1-N3-AC01`)

Thống nhất theo [`docs/runbooks/performance.md`](../../../../../docs/runbooks/performance.md):
- **Mã phép đo & URL:** `PERF-SEAT-01` → `GET /api/v1/showtimes/<showtimeId>/seats`.
- **Manifest cố định (N2 dựng ở Tuần 2):** `database/perf-fixture/manifest.json` gồm các trường `showtimeId`, `movieId`, `cinemaId`, `date` (theo `Asia/Ho_Chi_Minh`), `counts`, `fixtureVersion`.
- **Quy mô fixture chuẩn trên DB test PostgreSQL 17:** 2 rạp, 1 phòng/rạp, **60 vị trí/phòng** (đủ `standard`, `vip`, `couple` và **tối thiểu 2 `segment_no`**), 30 phim, 120 suất mở bán tương lai (không trùng kể cả 15 phút dọn phòng), **7.200 `showtime_seats`**. Riêng suất benchmark `manifest.showtimeId` có **10 ghế `sold` hợp lệ** (có đầy đủ `bookings`/`booking_seats`/`tickets` đúng FK), **50 ghế `available`** và **0 hold đang chạy**.
- **Phương pháp đo (N2 thực thi bằng `scripts/perf/api.mjs`, N3 review rule & tối ưu truy vấn ghế nếu trượt):**
  - **Warm:** 5 lần warm-up + 30 request tuần tự (`no-store`, status 200, khớp manifest), tính `median` và `p95` (nearest-rank). Mục tiêu: **`p95 warm < 100 ms`**, 0 lỗi.
  - **Cold service:** restart Core (giữ nguyên DB) trước mỗi lượt, gọi ngay sau khi `/health` sẵn sàng, 3 lượt độc lập không warm-up; báo cáo tách biệt, không trộn vào `p95 warm`.
  - **SQL Plan:** chạy `EXPLAIN (ANALYZE, BUFFERS)` trên query đọc kho ghế, kiểm tra index usage và không N+1.
- **Mốc Tuần 1:** Chỉ chốt URL, manifest và quy tắc fixture; **chưa yêu cầu số đo thực tế**.

### 4.2. Tuần 1 — Smoke Mock API (`W1-N3-AC12`, `AC13`, `AC20`)

Khởi chạy mock từ thư mục gốc repository:

```bash
npm run mock
```

Mock Core chạy tại `http://localhost:4010/api/v1` (trả fixture tĩnh từ `contracts/openapi.core.json`, không thực thi DB/quyền).

```bash
# 1. Giữ ghế thành công (201) & tranh chấp ghế (409 SEAT_UNAVAILABLE)
curl -i -X POST http://localhost:4010/api/v1/showtimes/00000000-0000-4000-8000-000000000009/holds \
  -H "Content-Type: application/json" -H "Idempotency-Key: smoke-hold-1" \
  -H "X-Guest-Session: 00000000-0000-4000-8000-000000000099" \
  -d '{"seatIds":["00000000-0000-4000-8000-000000000007"]}'

curl -i -X POST "http://localhost:4010/api/v1/showtimes/00000000-0000-4000-8000-000000000009/holds?__status=409"

# 2. Đổi ghế atomic PATCH: 200, 409, 404, 422
curl -i -X PATCH http://localhost:4010/api/v1/holds/00000000-0000-4000-8000-000000000011 \
  -H "Content-Type: application/json" -H "X-Hold-Token: AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQ" \
  -d '{"seatIds":["00000000-0000-4000-8000-000000000008"],"expectedVersion":1}'

curl -i -X PATCH "http://localhost:4010/api/v1/holds/00000000-0000-4000-8000-000000000011?__status=409"
curl -i -X PATCH "http://localhost:4010/api/v1/holds/00000000-0000-4000-8000-000000000011?__status=404"
curl -i -X PATCH "http://localhost:4010/api/v1/holds/00000000-0000-4000-8000-000000000011?__status=422"

# 3. Tạo đơn (201), tra cứu Guest (200 & lỗi 404)
curl -i -X POST http://localhost:4010/api/v1/bookings \
  -H "Content-Type: application/json" -H "Idempotency-Key: smoke-booking-1" \
  -H "X-Hold-Token: AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQ" \
  -d '{"holdId":"00000000-0000-4000-8000-000000000011","holdVersion":1,"combos":[],"contact":{"name":"Nguyễn Linh","email":"linh@example.test","phone":"0900000000"}}'

curl -i -X POST "http://localhost:4010/api/v1/bookings/lookup?__status=404" \
  -H "Content-Type: application/json" -d '{"bookingCode":"BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBQ"}'

# 4. Hủy đơn: 200 (pending/free) và 202 (paid confirmed)
curl -i -X POST http://localhost:4010/api/v1/bookings/00000000-0000-4000-8000-000000000012/cancellations \
  -H "Idempotency-Key: smoke-cancel-1"
curl -i -X POST "http://localhost:4010/api/v1/bookings/00000000-0000-4000-8000-000000000012/cancellations?__status=202" \
  -H "Idempotency-Key: smoke-cancel-2"
```

### 4.3. Mapping FR / BR → Kế hoạch Kiểm thử Tuần 2–3 (`W1-N3-AC04`, `AC14`, `AC33`)

> Lệnh chạy thực tế dự kiến ở Tuần 2–3: `npm test -- services/api/test/booking.test.js` (Vitest + Supertest trên PostgreSQL test riêng, cô lập DB cloud).

| Nhóm FR / BR | Quy tắc kiểm chứng | Loại test dự kiến (T2–T3) | Kết quả kỳ vọng |
|---|---|---|---|
| **BR-Hold-01** (`API-02`, `DB-05`) | Max 8 vị trí (ghế đôi = 1), không trùng, suất `on_sale` trước `starts_at` | Unit Zod + API Integration | 9 ghế → `422`; suất `started`/`draft` → `409 SHOWTIME_NOT_BOOKABLE` |
| **BR-Hold-02** (`API-02`, `QA-01`) | Ghế lẻ chỉ chặn khi tạo ghế lẻ mới giữa 2 ghế không khả dụng cùng `segment_no`, không chặn mép/xuyên lối đi | Unit pure function + API Integration | Giữa segment → `409 ORPHAN_SEAT`; sát mép/lối đi hoặc mua ghế lẻ sẵn → `201`/`200` |
| **BR-Hold-03** (`DB-05`, `AC08`) | Tranh chấp 2 request giữ cùng 1 ghế & multi-seat atomic | API Concurrency (`Promise.all`) | Đúng 1 `201`, 1 `409 SEAT_UNAVAILABLE`; 1 ghế lỗi → rollback toàn bộ |
| **BR-Hold-04** (`API-02`, `AC18..AC21`) | `PATCH /holds/{id}`: `expectedVersion`, no-op, giữ TTL/`holdToken`, rollback lỗi, race với `DELETE`/`POST /bookings` | API Integration + Concurrency | Same list `200` không đổi version/TTL; stale version `409`; lỗi ghế rollback giữ ghế cũ |
| **BR-Hold-05** (`DB-05`, `AC09`) | TTL 5 phút, expiry theo `clock_timestamp()`, không hồi sinh hold cũ | API Integration + DB assert | `now >= expires_at`: hold/booking → `expired`, ghế → `available`, hold mới giữ được |
| **BR-Pricing-01** (`API-03`, `QA-01`, `AC22..AC25`) | Giá server, snapshot, giá `0 VND` hợp lệ, đơn `0đ` confirm atomic không gọi Payment, contact bắt buộc, combo đúng rạp không cap | Unit pricing + API Integration | Giá client bị bỏ qua; thiếu contact `422`; combo khác rạp `409`; `total=0` → `confirmed`, `paymentRequired: false`, 0 row `payment_attempts` |
| **BR-Idem-01** (`DB-02`, `AC15`) | Idempotency trên `seat_holds`/`bookings`/`payment_attempts`, concurrent & mismatch | API Integration + Concurrency | Cùng actor/key/hash replay 7 ngày đúng DTO/credential cũ; khác hash `409 IDEMPOTENCY_MISMATCH` |
| **BR-Cred-01** (`SEC-09`, `AC04`) | Purpose separation (`hold` ≠ `booking`), rotate key giữ mã cũ, sai mã/chủ bị chặn | Unit helper (N1) + API Integration (N3) | Rotate active key vẫn lookup/replay mã cũ; sai `X-Hold-Token`/`X-Booking-Code` → `404`; thiếu key → `503` |
| **BR-Pay-01** (`API-03`, `API-04`, `AC10`, `AC26`) | `payment.failed` terminal nhả ghế; `payment.succeeded` confirm 1 lần; **webhook đến trước response tạo Payment (`external_payment_id IS NULL`) bind ID khi khớp `attemptRef`/`bookingRef`/`amountVnd`**; late/duplicate payment queue refund không phát vé; mismatch `409` | API Integration (gateway mock T2 → thật T3) | Fail → `payment_failed` + ghế `available`; webhook đến sớm khớp refs/amount được bind và xử lý hợp lệ (không bị từ chối do race); event trùng `200` không phát vé lại; late → outbox `payment.refund` (`late_payment`); mismatch `409` |
| **BR-Cancel-01** (`API-03`, `API-07`, `AC27..AC31`) | Hủy pending (`200`), hủy confirmed free (`200`), hủy confirmed paid `>= 120m` (`202` + refund 100% gồm combo), `< 120m` hoặc đã check-in (`409`), Admin hủy theo cùng policy | API Integration + Concurrency (cancel vs check-in) | Pending/free nhả ghế ngay; paid chờ `refund.succeeded`; Manager/Staff gọi Admin cancel `403`; Admin không override policy |
| **FR-Guest & FR-Customer** (`API-05`, `SEC-03`) | Ownership & masking: Guest lookup masked contact, Customer detail full contact, sai chủ `404`, Staff/Manager/Admin cấm checkout `403` | API Integration + Security | Không lộ PII/hash/token/keyVersion trong DTO hoặc log |

Theo dõi tiến độ nghiệm thu tại [`docs/notes/ac-evidence.md`](../../../../../docs/notes/ac-evidence.md#w1-n3-evidence) và [`docs/notes/requirement-traceability.md`](../../../../../docs/notes/requirement-traceability.md).
