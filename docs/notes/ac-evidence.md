# Bảng nghiệm thu theo AC ID

Nguồn chuẩn: [phiếu Tuần 1](task-briefs/tuan-1.md), [phiếu Tuần 2](task-briefs/tuan-2.md), [phiếu Tuần 3](task-briefs/tuan-3.md) và [ma trận truy vết](requirement-traceability.md). Bảng này theo dõi minh chứng thực tế, không thay thế API/Database Contract.

## Quy tắc nghiệm thu

- **Cập nhật scope Tuần 2–3:** AC credential, migration, issuance/collision, lookup/check-in, Notification dedup, email retry và frontend mock/API thật được mở rộng ngay trong AC sẵn có ở task brief, không tạo AC riêng cho từng assertion. Không có nhiệm vụ camera. Ticket canonical 8 ký tự gồm 5 ký tự `ticket_public_code` UNIQUE toàn hệ thống + 3 ký tự chữ ký HMAC; check-in/lookup tra `ticket_public_code` rồi xác minh HMAC signature 3 ký tự bằng `TICKET_SECRET` (không lưu/tra ticket lookup hash); QR canonical, UI/email chữ 4-4; Notification dedup theo ID Core outbox ổn định; giữ nguyên W1. Mỗi owner tự nộp test/evidence cho assertion mới theo mã AC hiện hữu.

- AC liên tục từ `AC01` trong từng task. Một AC có thể bao gồm nhiều assertion/test case của **cùng một đầu ra**, phải kiểm đầy đủ trước khi đánh Pass.
- Tuần 2: DB test/mock/fixture. Tuần 3: API thật/Playwright và hồi quy sau tích hợp; **mock không thay bằng chứng API thật**. Soát vé bằng nhập/dán `qrToken` vào biểu mẫu, không yêu cầu đọc mã bằng thiết bị. Vé QR/email/HMAC giữ nguyên; UI có quyền xem vé `valid`/booking `confirmed` hiển thị `qrToken` dạng văn bản sao chép được, không sinh credential mới.
- **OpenAPI tooling thuộc N5:** generator/registry, Redocly lint, drift check, Swagger/spec sinh 3 service, CI; **N1–N4 tự viết và sửa** shared Zod/route metadata/validation test theo module. N5 không tự sửa schema nghiệp vụ khi CI phát hiện lỗi.
- N5 cập nhật tiến độ/blocker và nghiệm thu chung ngay trong bảng này và [traceability](requirement-traceability.md), không lập tracker riêng; N1–N4 tự ghi evidence module, N2 performance API, N1 performance web, N4 Customer–Guest E2E. N5 không thực hiện lại test owner.
- Reviewer chỉ review phạm vi được giao trong task brief; AC review yêu cầu GitHub PR/review/comment, SHA đã xem, kết luận/issue thực tế. N5 trực tiếp deploy 3 Render API và SPA Vercel; N2 soạn lệnh cloud DB role/schema, N5 thực thi khi cần quyền và trả output đã che secret.
- Mỗi PR ghi test/lệnh, assertion/DB snapshot, CI artifact, PR/SHA và reviewer; `—` là chưa có bằng chứng. Trạng thái: `Chưa xác minh`, `Pass`, `Fail`, `Blocked`; fail/blocked có issue + owner; Done cần reviewer xác nhận.

### Mẫu bảng trong PR

| AC ID | Mã yêu cầu | Test/minh chứng (lệnh + link, SHA) | Kết quả thực tế |
|---|---|---|---|
| Link tới AC trong phiếu | TECH/DB/API/SEC/QA/REP/FR | CI, test/assertion DB hoặc ảnh | Pass / Fail / Blocked |

## Theo từng task

<a name="w1-n1-evidence"></a>

### W1-N1 — 19 AC

[W1-N1](task-briefs/tuan-1.md#w1-n1) · Owner N1

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W1-N1-AC01](task-briefs/tuan-1.md#w1-n1-ac01) | README và bàn giao | REP-07 | — | — | Chưa xác minh |
| [W1-N1-AC02](task-briefs/tuan-1.md#w1-n1-ac02) | README và bàn giao | REP-07 | — | — | Chưa xác minh |
| [W1-N1-AC03](task-briefs/tuan-1.md#w1-n1-ac03) | Tạo và kích hoạt nhân viên | API-10, DB-09, REP-03 | — | — | Chưa xác minh |
| [W1-N1-AC04](task-briefs/tuan-1.md#w1-n1-ac04) | Tạo và kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W1-N1-AC05](task-briefs/tuan-1.md#w1-n1-ac05) | Tạo và kích hoạt nhân viên | API-10, DB-09 | — | — | Chưa xác minh |
| [W1-N1-AC06](task-briefs/tuan-1.md#w1-n1-ac06) | Ma trận quyền và lỗi | SEC-03, REP-01 | — | — | Chưa xác minh |
| [W1-N1-AC07](task-briefs/tuan-1.md#w1-n1-ac07) | Ma trận quyền và lỗi | SEC-03 | — | — | Chưa xác minh |
| [W1-N1-AC08](task-briefs/tuan-1.md#w1-n1-ac08) | Phiên đăng nhập | SEC-01, SEC-02, SEC-05, API-10 | — | — | Chưa xác minh |
| [W1-N1-AC09](task-briefs/tuan-1.md#w1-n1-ac09) | Phiên đăng nhập | SEC-08 | — | — | Chưa xác minh |
| [W1-N1-AC10](task-briefs/tuan-1.md#w1-n1-ac10) | Smoke mock Auth | API-10, API-12 | — | — | Chưa xác minh |
| [W1-N1-AC11](task-briefs/tuan-1.md#w1-n1-ac11) | Smoke mock Auth | API-10, API-12 | — | — | Chưa xác minh |
| [W1-N1-AC12](task-briefs/tuan-1.md#w1-n1-ac12) | Smoke mock Auth | API-10, API-11 | — | — | Chưa xác minh |
| [W1-N1-AC13](task-briefs/tuan-1.md#w1-n1-ac13) | Phân quyền và use case | SEC-03, REP-01 | — | — | Chưa xác minh |
| [W1-N1-AC14](task-briefs/tuan-1.md#w1-n1-ac14) | Phân quyền và use case | API-06, SEC-03, FR-STAFF | — | — | Chưa xác minh |
| [W1-N1-AC15](task-briefs/tuan-1.md#w1-n1-ac15) | Phân quyền và use case | API-07 | — | — | Chưa xác minh |
| [W1-N1-AC16](task-briefs/tuan-1.md#w1-n1-ac16) | Phân quyền và use case | REP-01, SEC-01, SEC-03, SEC-08, API-10 | — | — | Chưa xác minh |
| [W1-N1-AC17](task-briefs/tuan-1.md#w1-n1-ac17) | Chính sách mật khẩu và token | API-10, SEC-02 | — | — | Chưa xác minh |
| [W1-N1-AC18](task-briefs/tuan-1.md#w1-n1-ac18) | Chính sách mật khẩu và token | API-10, DB-09, FR-ADMIN | — | — | Chưa xác minh |
| [W1-N1-AC19](task-briefs/tuan-1.md#w1-n1-ac19) | Chính sách mật khẩu và token | API-11, DB-09 | — | — | Chưa xác minh |

<a name="w1-n2-evidence"></a>

### W1-N2 — 14 AC

[W1-N2](task-briefs/tuan-1.md#w1-n2) · Owner N2

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W1-N2-AC01](task-briefs/tuan-1.md#w1-n2-ac01) | Kế hoạch đo hiệu năng | DB-07, QA-06 | [#4](https://github.com/DucPham-it/cinema-order-web/pull/4) `18a0e9f` | [Runbook đo API](../runbooks/performance.md) và [manifest](../../database/perf-fixture/manifest.json). Xem [baseline list](../evidence/perf/t3-baseline-api-list.md) và [baseline seats](../evidence/perf/t3-baseline-api-seats.md). | Pass |
| [W1-N2-AC02](task-briefs/tuan-1.md#w1-n2-ac02) | Database và DTO báo cáo | DB-04, DB-08 | [#4](https://github.com/DucPham-it/cinema-order-web/pull/4) `18a0e9f` | [Database Contract](../design/database-contract.md) cùng [ERD Catalog và fixture](../../services/api/src/modules/catalog/README.md#2-erd-và-bàn-giao-id-theo-database001_init_schemasql) mô tả segment, khoảng chiếm phòng và kho snapshot. | Pass |
| [W1-N2-AC03](task-briefs/tuan-1.md#w1-n2-ac03) | Database và DTO báo cáo | API-08 | [#4](https://github.com/DucPham-it/cinema-order-web/pull/4) `18a0e9f` | [API Contract](../design/api-contract.md) và [quy ước giá](../../services/api/src/modules/catalog/README.md) cho phép 0 VND. Ca giá 0 trên HTTP thật có trong [Suite PostgreSQL](../../services/api/test/week3-n2.postgres.test.js). | Pass |
| [W1-N2-AC04](task-briefs/tuan-1.md#w1-n2-ac04) | Database và DTO báo cáo | API-09 | [#4](https://github.com/DucPham-it/cinema-order-web/pull/4) `18a0e9f` | [README Reporting](../../services/api/src/modules/reporting/README.md) và [API Contract](../design/api-contract.md) có DTO groupKey/label, các chiều nhóm và totals trước phân trang. | Pass |
| [W1-N2-AC05](task-briefs/tuan-1.md#w1-n2-ac05) | Fixture và bàn giao dữ liệu | DB-01, API-01, API-02 | [#4](https://github.com/DucPham-it/cinema-order-web/pull/4) `18a0e9f` | [Chuỗi smoke từ phim đến suất/ghế/combo](../../services/api/src/modules/catalog/README.md#4-cách-kiểm-thử) ghi kết quả Core thật trên local với fixture. | Pass |
| [W1-N2-AC06](task-briefs/tuan-1.md#w1-n2-ac06) | Fixture và bàn giao dữ liệu | DB-01, REP-03 | [#4](https://github.com/DucPham-it/cinema-order-web/pull/4) `18a0e9f` | [ID fixture và lệnh chạy lại cho N3](../../services/api/src/modules/catalog/README.md) nằm cùng README Catalog trong PR. | Pass |
| [W1-N2-AC07](task-briefs/tuan-1.md#w1-n2-ac07) | Trailer | API-01 | [#4](https://github.com/DucPham-it/cinema-order-web/pull/4) `18a0e9f` | [Fixture trailer và phản hồi Catalog](../../services/api/src/modules/catalog/README.md) ghi trường hợp phim có trailer và phim trả `null`. | Pass |
| [W1-N2-AC08](task-briefs/tuan-1.md#w1-n2-ac08) | Trailer | API-08 | [#4](https://github.com/DucPham-it/cinema-order-web/pull/4) `18a0e9f` | [Mẫu ghi Catalog](../../services/api/src/modules/catalog/README.md) mô tả tạo, cập nhật và xóa trailer bằng `null`. Xem [API Contract](../design/api-contract.md). | Pass |
| [W1-N2-AC09](task-briefs/tuan-1.md#w1-n2-ac09) | README và response mẫu | REP-07, API-01, DB-08 | [#4](https://github.com/DucPham-it/cinema-order-web/pull/4) `18a0e9f` | [Quy ước giờ VN và trạng thái ghế](../../services/api/src/modules/catalog/README.md) và [quy tắc chồng lấn lịch](../../services/api/src/modules/showtimes/README.md) có trong bộ README. | Pass |
| [W1-N2-AC10](task-briefs/tuan-1.md#w1-n2-ac10) | README và response mẫu | API-01, API-02 | [#4](https://github.com/DucPham-it/cinema-order-web/pull/4) `18a0e9f` | [Hai response Core thật](../../services/api/src/modules/catalog/README.md#response-core-thật-đã-ghi-nhận-ngày-08122026) có suất mở bán và snapshot ghế. | Pass |
| [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11) | ERD và lịch chiếu | DB-01, DB-04, DB-08, API-08, REP-03 | [#4](https://github.com/DucPham-it/cinema-order-web/pull/4) `18a0e9f` | [Database Contract](../design/database-contract.md) và [vòng đời suất, buffer và snapshot](../../services/api/src/modules/showtimes/README.md) mô tả các ràng buộc. | Pass |
| [W1-N2-AC12](task-briefs/tuan-1.md#w1-n2-ac12) | Báo cáo và bàn giao FE | DB-03, DB-04, API-09 | [#4](https://github.com/DucPham-it/cinema-order-web/pull/4) `18a0e9f` | [README Reporting](../../services/api/src/modules/reporting/README.md) mô tả ngày chiếu VN, doanh thu ròng, số vé, occupancy và groupBy/totals. | Pass |
| [W1-N2-AC13](task-briefs/tuan-1.md#w1-n2-ac13) | Báo cáo và bàn giao FE | API-01 | [#4](https://github.com/DucPham-it/cinema-order-web/pull/4) `18a0e9f` | [Các lệnh filter Catalog](../../services/api/src/modules/catalog/README.md#4-cách-kiểm-thử) và [mẫu lỗi theo hợp đồng](../design/api-contract.md). | Pass |
| [W1-N2-AC14](task-briefs/tuan-1.md#w1-n2-ac14) | Báo cáo và bàn giao FE | API-01, API-09 | [#4](https://github.com/DucPham-it/cinema-order-web/pull/4) `18a0e9f` | [Hợp đồng Catalog/Reporting](../design/api-contract.md) và [minh chứng tích hợp N5](../evidence/w1-n5-verification.md). N5 đã tích hợp Catalog và biểu đồ sau đó qua [#93](https://github.com/DucPham-it/cinema-order-web/pull/93). Chưa xác minh được bàn giao phần biểu đồ tại đúng mốc W1. | Chưa xác minh |

<a name="w1-n3-evidence"></a>

### W1-N3 — 33 AC

[W1-N3](task-briefs/tuan-1.md#w1-n3) · Owner N3

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W1-N3-AC01](task-briefs/tuan-1.md#w1-n3-ac01) | Fixture ghế và README | DB-07, QA-06 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §4.1`: chốt `PERF-SEAT-01`, manifest `showtimeId`, fixture 60 ghế và cách đo warm/cold theo `runbooks/performance.md`. | Pass |
| [W1-N3-AC02](task-briefs/tuan-1.md#w1-n3-ac02) | Fixture ghế và README | REP-07 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md` và `tickets/README.md` đủ 4 mục (chức năng, API, DB, kiểm thử); T1 chưa yêu cầu số đo. | Pass |
| [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03) | Contract và credential | API-02, API-03, API-06, REP-03 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `contracts/openapi.core.json` v0.2.0 (`JSON.parse` pass) mô tả đủ `X-Guest-Session`, `Idempotency-Key` (tạo hold), `expectedVersion`/`holdVersion`, `paymentRequired`, Ticket QR DTO; tổng hợp tại `booking/README.md §2.1`, `tickets/README.md §2.1`. | Pass |
| [W1-N3-AC04](task-briefs/tuan-1.md#w1-n3-ac04) | Contract và credential | DB-02, SEC-09, REP-07 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §3.6, §4.3` & `tickets/README.md §3.2, §4.2`: `CORE_CREDENTIAL_KEY` cố định + `issueCredential(purpose, UUID)` (không keyring/rotation), `hold.version` riêng, Hold/Booking 43 ký tự `base64url` (decode 32B pass), QR 5+3 & disclaimer, kế hoạch test T2–T3. | Pass |
| [W1-N3-AC05](task-briefs/tuan-1.md#w1-n3-ac05) | Chuỗi ví dụ nghiệp vụ | API-02, API-03, API-06, REP-03 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §2.2–2.3`, `tickets/README.md §2.2`: chuỗi ví dụ ghế → hold → PATCH → booking → payment → lookup/detail → check-in đồng bộ OpenAPI; smoke `node scripts/mock.mjs` (34/34 PASS). | Pass |
| [W1-N3-AC06](task-briefs/tuan-1.md#w1-n3-ac06) | Chuỗi ví dụ nghiệp vụ | API-03, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.4, §2.3`: Core chốt giá từ server (`95.000 + 65.000 = 160.000 VND`), bỏ qua giá client. | Pass |
| [W1-N3-AC07](task-briefs/tuan-1.md#w1-n3-ac07) | Chuỗi ví dụ nghiệp vụ | API-02, API-05, SEC-03 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.2, §2.3`: đối chiếu Customer (JWT) và Guest (`X-Guest-Session`, `X-Hold-Token`, `X-Booking-Code`, lookup body), ranh giới `401/403/404`. | Pass |
| [W1-N3-AC08](task-briefs/tuan-1.md#w1-n3-ac08) | Tình huống bắt buộc | API-02, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.6 #1, §3.4 #1`: tranh chấp cùng ghế dưới lock `showtime → showtime_seats` trả 1 thành công, 1 `409 SEAT_UNAVAILABLE`. | Pass |
| [W1-N3-AC09](task-briefs/tuan-1.md#w1-n3-ac09) | Tình huống bắt buộc | API-02, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.6 #2, §3.4 #3`: quá hạn theo `clock_timestamp()` chuyển `expired` và giải phóng đúng ghế thuộc hold/booking. | Pass |
| [W1-N3-AC10](task-briefs/tuan-1.md#w1-n3-ac10) | Tình huống bắt buộc | API-03, API-04, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.5 #2, §1.6 #3`: payment đến muộn sau mất ghế ghi thu và đẩy `outbox_events` hoàn tiền (`late_payment`, bỏ `duplicate_payment`), không phát vé. | Pass |
| [W1-N3-AC11](task-briefs/tuan-1.md#w1-n3-ac11) | Tình huống bắt buộc | API-06 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.6 #4`, `tickets/README.md §1.4`: QR soát 1 lần qua `UNIQUE(ticket_id)` trên `ticket_check_ins`, lần 2 trả `409 TICKET_ALREADY_USED`. | Pass |
| [W1-N3-AC12](task-briefs/tuan-1.md#w1-n3-ac12) | Smoke mock | API-02, API-12 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | Smoke `node scripts/mock.mjs`: `POST /showtimes/.../holds` → `201` (`holdToken` 43-char), `?__status=409` → `409 SEAT_UNAVAILABLE` PASS. | Pass |
| [W1-N3-AC13](task-briefs/tuan-1.md#w1-n3-ac13) | Smoke mock | API-05, API-06, API-12 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §2.3`, `tickets/README.md §2.2, §4.1`: ví dụ & smoke mock `POST /bookings/lookup?__status=404` (`404`) và `POST /ticket-check-ins` (`201/404/409`) PASS. | Pass |
| [W1-N3-AC14](task-briefs/tuan-1.md#w1-n3-ac14) | Smoke mock | DB-05, QA-02 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §3.4–3.5, §4.3`, `tickets/README.md §4.2`: 6 ca đua (gồm webhook trước response tạo Payment), worker tuần tự & startup recovery DB-06, `refund.failed` terminal và kế hoạch T2–T3. | Pass |
| [W1-N3-AC15](task-briefs/tuan-1.md#w1-n3-ac15) | Giữ và đổi ghế | DB-02, REP-03 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §3.5`: chống trùng DB-02 (chỉ Hold & Notification dùng `Idempotency-Key`; Booking `UNIQUE(hold_id)` + snapshot; Payment `UNIQUE(booking_id)`; Cancel theo state; không snapshot `*_result`/7 ngày). | Pass |
| [W1-N3-AC16](task-briefs/tuan-1.md#w1-n3-ac16) | Giữ và đổi ghế | API-02, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.3 #3, §2.3` & OpenAPI `maxItems: 8`: tối đa 8 vị trí (ghế đôi = 1), ví dụ 9 ghế `422` & smoke `?__status=422` PASS. | Pass |
| [W1-N3-AC17](task-briefs/tuan-1.md#w1-n3-ac17) | Giữ và đổi ghế | API-02, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.3 #4`: chặn ghế lẻ mới giữa 2 ghế không khả dụng cùng `segment_no`, không chặn mép/xuyên lối đi. | Pass |
| [W1-N3-AC18](task-briefs/tuan-1.md#w1-n3-ac18) | Giữ và đổi ghế | API-02, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.3 #5`: TTL 5 phút `min(now+5m, starts_at)`, không gia hạn khi `PATCH` hoặc tạo booking. | Pass |
| [W1-N3-AC19](task-briefs/tuan-1.md#w1-n3-ac19) | Giữ và đổi ghế | API-02, API-03, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.3 #6, §2.3`: `PATCH` `expectedVersion`, `POST /bookings` `holdVersion`, atomic trước booking, giữ TTL, rollback giữ ghế cũ. | Pass |
| [W1-N3-AC20](task-briefs/tuan-1.md#w1-n3-ac20) | Giữ và đổi ghế | API-02, API-12 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | Smoke `node scripts/mock.mjs`: `PATCH /holds/{id}` → `200`, `?__status=409` → `409`, `?__status=404` → `404`, `?__status=422` → `422` PASS. | Pass |
| [W1-N3-AC21](task-briefs/tuan-1.md#w1-n3-ac21) | Giữ và đổi ghế | API-02, API-03, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §3.4 #2`: phân tích race `PATCH` với `POST /holds`, `DELETE`, `POST /bookings` dưới lock `showtime`. | Pass |
| [W1-N3-AC22](task-briefs/tuan-1.md#w1-n3-ac22) | Giá, thanh toán, hủy và soát vé | API-03, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.4 #2`: chốt giá server tại booking, giá `0 VND` hợp lệ (tách biệt thiếu rule `409`). | Pass |
| [W1-N3-AC23](task-briefs/tuan-1.md#w1-n3-ac23) | Giá, thanh toán, hủy và soát vé | API-03, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.4 #3, §2.3`: đơn tổng `0` confirm atomic, phát vé/outbox không gọi Payment (`paymentRequired: false`). | Pass |
| [W1-N3-AC24](task-briefs/tuan-1.md#w1-n3-ac24) | Giá, thanh toán, hủy và soát vé | API-03, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.4 #1`: bắt buộc `contact` (`name`, `email`, `phone`), thiếu/sai `422`. | Pass |
| [W1-N3-AC25](task-briefs/tuan-1.md#w1-n3-ac25) | Giá, thanh toán, hủy và soát vé | API-03, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.4 #1`: combo đúng rạp active, quantity nguyên dương `int32`, không quản tồn kho/không cap nghiệp vụ. | Pass |
| [W1-N3-AC26](task-briefs/tuan-1.md#w1-n3-ac26) | Giá, thanh toán, hủy và soát vé | API-03, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.5 #2`: `payment.failed` hợp lệ chuyển `payment_failed` và nhả ghế về `available` ngay. | Pass |
| [W1-N3-AC27](task-briefs/tuan-1.md#w1-n3-ac27) | Giá, thanh toán, hủy và soát vé | API-03, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.5 #3` & smoke mock `POST /bookings/{id}/cancellations` (`200 cancelled`): hủy pending nhả ghế ngay. | Pass |
| [W1-N3-AC28](task-briefs/tuan-1.md#w1-n3-ac28) | Giá, thanh toán, hủy và soát vé | API-03 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.5 #3`: hủy `confirmed` toàn đơn chỉ khi `now <= starts_at - 120 phút` và chưa có vé `checked_in`. | Pass |
| [W1-N3-AC29](task-briefs/tuan-1.md#w1-n3-ac29) | Giá, thanh toán, hủy và soát vé | API-03, DB-05 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.5 #3`: hủy đơn free `confirmed` (`totalVnd = 0`) void vé, đổi `cancelled` và nhả ghế ngay (`200`). | Pass |
| [W1-N3-AC30](task-briefs/tuan-1.md#w1-n3-ac30) | Giá, thanh toán, hủy và soát vé | API-03 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.5 #3` & smoke mock `?__status=202`: hủy paid chuyển `cancellation_pending` (`202`), refund 100% gồm combo; `refund.failed` terminal giữ `cancellation_pending`/`sold`, chỉ `refund.succeeded` (`booking_cancellation`) mới nhả ghế. | Pass |
| [W1-N3-AC31](task-briefs/tuan-1.md#w1-n3-ac31) | Giá, thanh toán, hủy và soát vé | API-07 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.2, §1.5 #3` & smoke mock `POST /operations/bookings/{id}/cancellations` (`200/202/403`): Admin hủy cùng policy, không override. | Pass |
| [W1-N3-AC32](task-briefs/tuan-1.md#w1-n3-ac32) | Giá, thanh toán, hủy và soát vé | API-06 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `tickets/README.md §1.4 #2–3`: cửa sổ `starts_at ± 30 phút` và `< ends_at`; biểu mẫu nhập/dán `qrToken` gọi `POST /ticket-check-ins` (scope cập nhật bỏ camera). | Pass |
| [W1-N3-AC33](task-briefs/tuan-1.md#w1-n3-ac33) | Giá, thanh toán, hủy và soát vé | REP-01 | `bc12d3063854cb08d1c52844cf8766f8ba1c4e28` | `booking/README.md §1.2, §2.3, §4.3` & `tickets/README.md §1.4, §4.2`: bảng mapping FR/BR → test (gồm `DB-02`, `DB-06`, `refund.failed`), success/error và quyền. | Pass |

<a name="w1-n4-evidence"></a>

### W1-N4 — 19 AC

[W1-N4](task-briefs/tuan-1.md#w1-n4) · Owner N4

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W1-N4-AC01](task-briefs/tuan-1.md#w1-n4-ac01) | README dịch vụ | REP-07 | #12 · `825e94c` | Hai README dịch vụ và bốn README module tại `825e94c` có chức năng, endpoint, bảng dữ liệu và kiểm thử. | Đã ghi minh chứng |
| [W1-N4-AC02](task-briefs/tuan-1.md#w1-n4-ac02) | README dịch vụ | REP-02, TECH-07 | — | — | Chưa xác minh |
| [W1-N4-AC03](task-briefs/tuan-1.md#w1-n4-ac03) | Schema event và template | API-04, API-11, REP-03 | #12 · `825e94c` | PR #12 có bốn event và bốn ví dụ email. [Fixture hiện tại](../evidence/payment-notification-fixtures.json) kiểm theo schema W3, xem AC18. | Đã ghi minh chứng |
| [W1-N4-AC04](task-briefs/tuan-1.md#w1-n4-ac04) | Schema event và template | API-04, DB-06 | #12 · `825e94c` | README Refunds tại `825e94c` mô tả hoàn tự động, HTTP 409 và retry cùng `refundRef`. [Minh chứng](../evidence/w4-n4.md) | Đã ghi minh chứng |
| [W1-N4-AC05](task-briefs/tuan-1.md#w1-n4-ac05) | Ví dụ liên dịch vụ | API-04 | #12 · `825e94c` | [Đối chiếu định danh](../evidence/payment-notification-smoke.md#đối-chiếu-định-danh) giữa đơn, payment, refund và webhook cùng số tiền 160.000 VND. | Đạt mock |
| [W1-N4-AC06](task-briefs/tuan-1.md#w1-n4-ac06) | Ví dụ liên dịch vụ | API-04, DB-03 | #12 · `825e94c` | [Fixture](../evidence/payment-notification-fixtures.json) có bốn event. README Webhooks tại `825e94c` ghi điều kiện và trạng thái tương ứng. | Đã ghi minh chứng |
| [W1-N4-AC07](task-briefs/tuan-1.md#w1-n4-ac07) | Idempotency và xác thực | DB-02, API-04, API-11 | #12 · `825e94c` | README Payments, Refunds, Jobs và Webhooks tại `825e94c` phân biệt khóa theo từng thao tác. [Fixture](../evidence/payment-notification-fixtures.json) | Đã ghi minh chứng |
| [W1-N4-AC08](task-briefs/tuan-1.md#w1-n4-ac08) | Idempotency và xác thực | DB-02 | #12 · `825e94c` | README Refunds, Jobs và Webhooks tại `825e94c` mô tả replay cùng khóa và xử lý payload khác. [Minh chứng](../evidence/w4-n4.md) | Đã ghi minh chứng |
| [W1-N4-AC09](task-briefs/tuan-1.md#w1-n4-ac09) | Idempotency và xác thực | API-04, DB-03 | #12 · `825e94c` | Phát lại sau khi mất phản hồi từ Core không tạo thêm vé hoặc outbox email. [Minh chứng](../evidence/w4-n4.md) | Đạt local |
| [W1-N4-AC10](task-briefs/tuan-1.md#w1-n4-ac10) | Idempotency và xác thực | SEC-07 | #12 · `825e94c` | README Webhooks tại `825e94c` ghi các header, JWT, HMAC trên raw body và giới hạn thời gian. [Minh chứng](../evidence/w4-n4.md) | Đạt local |
| [W1-N4-AC11](task-briefs/tuan-1.md#w1-n4-ac11) | Smoke ba mock | API-03, API-04, API-11, API-12 | #12 · `825e94c` | [Output mock](../evidence/payment-notification-smoke.md#output-thực-tế) ghi lại Payment 4011, Core 4010 và Notification 4012. | Đạt mock |
| [W1-N4-AC12](task-briefs/tuan-1.md#w1-n4-ac12) | Smoke ba mock | API-03, API-04, API-11, API-12 | #12 · `825e94c` | [Output mock](../evidence/payment-notification-smoke.md#output-thực-tế) trả lần lượt HTTP 201, 200, 200. | Đạt mock |
| [W1-N4-AC13](task-briefs/tuan-1.md#w1-n4-ac13) | Smoke ba mock | API-11, DB-06 | #12 · `825e94c` | [Output mock](../evidence/payment-notification-smoke.md#output-thực-tế) mô phỏng HTTP 202 processing với cùng khóa. [Test DB](../../services/notification/test/notification-postgres.integration.test.js) kiểm tra dedup. | Đạt mock |
| [W1-N4-AC14](task-briefs/tuan-1.md#w1-n4-ac14) | Smoke ba mock | API-12, REP-03 | #12 · `825e94c` | [Fixture](../evidence/payment-notification-fixtures.json) dùng dữ liệu giả trong PR #12 (`825e94c`). | Đã ghi minh chứng |
| [W1-N4-AC15](task-briefs/tuan-1.md#w1-n4-ac15) | Projection và retry | API-04, DB-03 | #12 · `825e94c` | [Fixture](../evidence/payment-notification-fixtures.json) ghi đủ amountVnd, currency, các ID và occurredAt cho cả bốn event. [Schema](../../packages/contracts/schemas/payment.js) | Đã ghi minh chứng |
| [W1-N4-AC16](task-briefs/tuan-1.md#w1-n4-ac16) | Projection và retry | API-03, API-04, DB-03 | #12 · `825e94c` | README Webhooks tại `825e94c` phân biệt thu thất bại, thu muộn, giao dịch trùng và số tiền lệch cần đối soát. [Tích hợp](../evidence/w3-n4.md) | Đã ghi minh chứng |
| [W1-N4-AC17](task-briefs/tuan-1.md#w1-n4-ac17) | Projection và retry | DB-03, DB-06 | #12 · `825e94c` | Core lưu processed_payment_events. Payment phục hồi processing về pending, giữ số lượt và ID, tối đa bốn lượt. [Vận hành](../../services/payment/README.md) · [Minh chứng](../evidence/w4-n4.md) | Đạt local |
| [W1-N4-AC18](task-briefs/tuan-1.md#w1-n4-ac18) | Contract Notification | API-11 | #12 · `825e94c` | Fixture tại `825e94c` lưu bốn ví dụ email tuần 1. [Hợp đồng hiện tại](../../packages/contracts/schemas/notification.js) còn ba template theo W3-N1, đã bỏ `staff_activation`. | Đã ghi minh chứng |
| [W1-N4-AC19](task-briefs/tuan-1.md#w1-n4-ac19) | Contract Notification | API-11, REP-03 | — | [Test fixture](../../packages/contracts/test/payment-schema.test.js) đối chiếu ba payload email với Zod. [Smoke](../evidence/payment-notification-smoke.md) kiểm HTTP 200 và 202. Chưa đối chiếu toàn bộ ví dụ lỗi tuần 1. | Một phần |

<a name="w1-n5-evidence"></a>

### W1-N5 — 22 AC

[W1-N5](task-briefs/tuan-1.md#w1-n5) · Owner N5

**W1-N5 hoàn tất theo xác nhận N5 ngày 08/12/2026.** Nguồn nghiệm thu gồm kết quả chạy, rà thiết kế/cấu hình và xác nhận nhóm qua N5; xem từng dòng bên dưới. AC21 được đánh giá trong phạm vi README/workflow; phần 160 giờ không yêu cầu theo dõi. SHA là commit nền; bộ evidence và script bổ sung được bàn giao trong nhánh `chore/w1-n5-closeout`.

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W1-N5-AC01](task-briefs/tuan-1.md#w1-n5-ac01) | Kế hoạch đo và truy vết | QA-06, REP-02, REP-01 | `825e94c` (commit nền) | N5 xác nhận đã hoàn tất ngày 08/12/2026 trong hội thoại; nguồn là xác nhận của N5, không phải kết quả runner. [Ghi nhận](../evidence/w1-n5-verification.md) | Pass |
| [W1-N5-AC02](task-briefs/tuan-1.md#w1-n5-ac02) | Kế hoạch đo và truy vết | REP-07 | `825e94c` (commit nền) | Minh chứng ghi SHA/lệnh/kết quả và giới hạn mock; không đánh Done T2–3. [Minh chứng](../evidence/w1-n5-verification.md) | Pass |
| [W1-N5-AC03](task-briefs/tuan-1.md#w1-n5-ac03) | Mock và thiết kế nền tảng | API-12 | `825e94c` (commit nền) | [Smoke JSON](../evidence/w1-n5-smoke.json): tổng 703 example trên ba mock; chỉ nghiệm thu cơ chế mock. | Pass |
| [W1-N5-AC04](task-briefs/tuan-1.md#w1-n5-ac04) | Mock và thiết kế nền tảng | API-12 | `825e94c` (commit nền) | [Smoke JSON](../evidence/w1-n5-smoke.json), cors/fixture: OPTIONS 204, PATCH được cho phép, ID example liên kết đúng; response cancellation 202. | Pass |
| [W1-N5-AC05](task-briefs/tuan-1.md#w1-n5-ac05) | Mock và thiết kế nền tảng | API-12 | `825e94c` (commit nền) | [Smoke JSON](../evidence/w1-n5-smoke.json), [runner](../../scripts/smoke-w1.mjs): status/body khớp example; kiểm Set-Cookie khi có. | Pass |
| [W1-N5-AC06](task-briefs/tuan-1.md#w1-n5-ac06) | Mock và thiết kế nền tảng | TECH-09, SEC-09, DB-01 | `825e94c` (commit nền) | [Thiết kế N5 §3](../design/kien-truc-nen-tang-n5.md): kế hoạch contracts/tooling, interface HMAC/AES outbox và seed; rà tài liệu W1. | Pass |
| [W1-N5-AC07](task-briefs/tuan-1.md#w1-n5-ac07) | Mock và thiết kế nền tảng | SEC-09 | `825e94c` (commit nền) | Hai env example đã rà: DB demo local, khóa/password backend để trống. [Minh chứng](../evidence/w1-n5-verification.md) | Pass |
| [W1-N5-AC08](task-briefs/tuan-1.md#w1-n5-ac08) | Clone sạch và health | TECH-11, API-12 | `825e94c` (commit nền) | N5 xác nhận đã hoàn tất ngày 08/12/2026 trong hội thoại; nguồn là xác nhận của N5, không phải kết quả runner. [Ghi nhận](../evidence/w1-n5-verification.md) | Pass |
| [W1-N5-AC09](task-briefs/tuan-1.md#w1-n5-ac09) | Clone sạch và health | TECH-08, DB-01, TECH-11 | `825e94c` (commit nền) | [Smoke JSON](../evidence/w1-n5-smoke.json), database: PG17.12 localhost:15433, ba schema, suất on_sale được API trả. Tạo volume mới quan sát qua terminal, không có log Docker riêng. | Pass |
| [W1-N5-AC10](task-briefs/tuan-1.md#w1-n5-ac10) | Clone sạch và health | TECH-07, TECH-11 | `825e94c` (commit nền) | [Smoke JSON](../evidence/w1-n5-smoke.json), local: ba Express :3300/:3301/:3302 đều /health 200, database ready. | Pass |
| [W1-N5-AC11](task-briefs/tuan-1.md#w1-n5-ac11) | CI smoke | TECH-01 | `825e94c` (commit nền) | [CI trên SHA tích hợp](https://github.com/DucPham-it/cinema-order-web/actions/runs/48061470393/job/147460348293) success: Node 22, hai lockfile/npm ci, test/build. Local 3 test/build Pass trên Node 24. [Minh chứng](../evidence/w1-n5-verification.md) | Pass |
| [W1-N5-AC12](task-briefs/tuan-1.md#w1-n5-ac12) | CI smoke | REP-07 | `825e94c` (commit nền) | [PR N5 #2](https://github.com/DucPham-it/cinema-order-web/pull/2); [CI sau merge #12](https://github.com/DucPham-it/cinema-order-web/actions/runs/48061470393/job/147460348293) success, xác minh API GitHub 08/12/2026. [Minh chứng](../evidence/w1-n5-verification.md) | Pass |
| [W1-N5-AC13](task-briefs/tuan-1.md#w1-n5-ac13) | CI smoke | API-12 | `825e94c` (commit nền) | [Smoke JSON](../evidence/w1-n5-smoke.json), mock: movies 200, hold 409, Payment 201, Notification 200/202; không phải nghiệp vụ thật. | Pass |
| [W1-N5-AC14](task-briefs/tuan-1.md#w1-n5-ac14) | CI smoke | API-12 | `825e94c` (commit nền) | [Smoke JSON](../evidence/w1-n5-smoke.json) lưu tổng 703 example khớp và response tiêu biểu; [runner](../../scripts/smoke-w1.mjs) so sánh từng example. | Pass |
| [W1-N5-AC15](task-briefs/tuan-1.md#w1-n5-ac15) | Màn hình mẫu | TECH-02, REP-05 | `825e94c` (commit nền) | [Home](../evidence/w1-n5-home.png), [detail sau reload](../evidence/w1-n5-detail-reloaded.png): URL trực tiếp 200 trên Core + seed. [Minh chứng](../evidence/w1-n5-verification.md) | Pass |
| [W1-N5-AC16](task-briefs/tuan-1.md#w1-n5-ac16) | Màn hình mẫu | QA-07 | `825e94c` (commit nền) | [Trống](../evidence/w1-n5-empty.png), [404](../evidence/w1-n5-not-found.png) từ Core thật; [503](../evidence/w1-n5-error.png) là fixture Playwright. [Minh chứng](../evidence/w1-n5-verification.md) | Pass |
| [W1-N5-AC17](task-briefs/tuan-1.md#w1-n5-ac17) | Màn hình mẫu | SEC-09 | `825e94c` (commit nền) | Đã rà env/client/Vercel/Render: frontend chỉ base URL public; DB/key ở backend; Render secret sync:false. [Minh chứng](../evidence/w1-n5-verification.md) | Pass |
| [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18) | Stack và kiến trúc FE | TECH-01, TECH-02, TECH-03, TECH-04, TECH-05, TECH-06, TECH-07, TECH-08, TECH-09, TECH-10, TECH-11, REP-04 | `825e94c` (commit nền) | [Thiết kế N5 §1–2](../design/kien-truc-nen-tang-n5.md): TECH-01..11, route/Flux/state, polling 3s, giữ TTL khi đổi hold; rà thiết kế. | Pass |
| [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19) | Stack và kiến trúc FE | TECH-02, TECH-07, TECH-08, TECH-09, DB-01 | `825e94c` (commit nền) | [Thiết kế N5 §3](../design/kien-truc-nen-tang-n5.md): kế hoạch Router/Node/React, tooling, migration/service, CI/test; README khớp yêu cầu Node trong lockfile. | Pass |
| [W1-N5-AC20](task-briefs/tuan-1.md#w1-n5-ac20) | Bàn giao thiết kế | REP-01 | `825e94c` (commit nền) | N5 xác nhận đã hoàn tất ngày 08/12/2026 trong hội thoại; nguồn là xác nhận của N5, không phải kết quả runner. [Ghi nhận](../evidence/w1-n5-verification.md) | Pass |
| [W1-N5-AC21](task-briefs/tuan-1.md#w1-n5-ac21) | Bàn giao thiết kế | REP-07 | `825e94c` (commit nền) | README/workflow đã rà; phạm vi chốt W1-N5 không yêu cầu theo dõi phân bổ 160 giờ theo xác nhận N5. | Pass |
| [W1-N5-AC22](task-briefs/tuan-1.md#w1-n5-ac22) | Bàn giao thiết kế | REP-01, REP-02 | `825e94c` (commit nền) | [Thiết kế N5 §1/2/4](../design/kien-truc-nen-tang-n5.md): sơ đồ kiến trúc/Flux và FR/BR/user story; rà tài liệu. | Pass |

<a name="w2-n1-evidence"></a>

### W2-N1 — 21 AC


[W2-N1](task-briefs/tuan-2.md#w2-n1) · Owner N1

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W2-N1-AC01](task-briefs/tuan-2.md#w2-n1-ac01) | README Core HTTP/Auth/Users/Credentials | REP-07 | [#3](https://github.com/DucPham-it/cinema-order-web/pull/3), [#14](https://github.com/DucPham-it/cinema-order-web/pull/14), [#21](https://github.com/DucPham-it/cinema-order-web/pull/21), [#22](https://github.com/DucPham-it/cinema-order-web/pull/22) | Đã cập nhật tài liệu Core API, Auth/Users, Notification, cấu hình bảo mật, phân quyền và lệnh unit/API/integration tests theo implementation. | Pass |
| [W2-N1-AC02](task-briefs/tuan-2.md#w2-n1-ac02) | Điều phối route/middleware với N2/N3 | REP-07 | [#14](https://github.com/DucPham-it/cinema-order-web/pull/14), [#21](https://github.com/DucPham-it/cinema-order-web/pull/21), [#27](https://github.com/DucPham-it/cinema-order-web/pull/27), [#29](https://github.com/DucPham-it/cinema-order-web/pull/29) | Đã tích hợp Auth/Users, Catalog và Showtime Operations. Booking/Tickets tại PR #27 và Operations/Reporting tại PR #29 đã merge vào main. N1 đã thực hiện tích hợp router và middleware tương ứng tại PR #33 và #34, hiện đang chờ merge. | Pass |
| [W2-N1-AC03](task-briefs/tuan-2.md#w2-n1-ac03) | Đăng ký, verify email và login; seed Auth/Users | API-10, FR-CUSTOMER, QA-02, DB-01 | [#21](https://github.com/DucPham-it/cinema-order-web/pull/21) `7736ff3`, [#22](https://github.com/DucPham-it/cinema-order-web/pull/22) | `auth-postgres.integration.test.js`, `auth-login-profile.test.js`, `seed-users.sql`, `seed-auth.sql`. Đã kiểm tra đăng ký, xác thực email, login, sai mật khẩu và dữ liệu mẫu trên PostgreSQL test. | Pass |
| [W2-N1-AC04](task-briefs/tuan-2.md#w2-n1-ac04) | Refresh rotation và same-origin cookie | SEC-02, SEC-05 | [#21](https://github.com/DucPham-it/cinema-order-web/pull/21) `7736ff3` | `auth-postgres.integration.test.js`, `auth-refresh.test.js`. Kiểm tra refresh rotation, reuse detection, absolute expiry, cookie và Origin validation. | Pass |
| [W2-N1-AC05](task-briefs/tuan-2.md#w2-n1-ac05) | Logout và revoke refresh family | SEC-02 | [#21](https://github.com/DucPham-it/cinema-order-web/pull/21) `7736ff3` | `auth-logout.test.js`, `auth-postgres.integration.test.js`. Logout thu hồi phiên và refresh family, xóa refresh cookie, từ chối token đã thu hồi. | Pass |
| [W2-N1-AC06](task-briefs/tuan-2.md#w2-n1-ac06) | Role, cinema scope và cấm vận hành checkout | SEC-03, API-06, FR-STAFF, API-03 | [#14](https://github.com/DucPham-it/cinema-order-web/pull/14) `b59ee3f`, [#21](https://github.com/DucPham-it/cinema-order-web/pull/21), [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) | core-security.test.js, showtimes.scope.test.js, Auth/Users tests. Đã triển khai JWT role/scope authorization, kiểm tra giới hạn theo rạp và bảo vệ API quản trị. Booking/Tickets đã được N3 kiểm thử và merge tại PR #27. PR #33 thực hiện tích hợp Booking/Tickets với Auth middleware và rate limiter của Core, hiện đang chờ merge. | Pass |
| [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07) | Dependencies và Core HTTP/JWT middleware | TECH-10, SEC-01, SEC-02, SEC-03, SEC-05, SEC-06, TECH-11, QA-02 | [#14](https://github.com/DucPham-it/cinema-order-web/pull/14) `b59ee3f` | `core-security.test.js`, `server.test.js`. Kiểm tra JWT HS256, role/cinema scope, Origin, request ID, body limit, rate limit và HTTP 413/429. PR #14 ghi nhận security tests PASS. | Pass |
| [W2-N1-AC08](task-briefs/tuan-2.md#w2-n1-ac08) | Admin tạo Staff/Manager: unique, role, cinema, authorization | API-10, DB-09, FR-ADMIN, SEC-03 | [#21](https://github.com/DucPham-it/cinema-order-web/pull/21) `7736ff3` | `users-admin.test.js`, `auth-postgres.integration.test.js`. Tạo Staff/Manager active, không cần verify email, kiểm tra login/refresh, email trùng, cinema scope và tài khoản bị khóa. | Pass |
| [W2-N1-AC09](task-briefs/tuan-2.md#w2-n1-ac09) | Customer verify/reset TTL, đổi mật khẩu và Admin reset | API-10, DB-09, SEC-02, SEC-03, QA-02 | [#20](https://github.com/DucPham-it/cinema-order-web/pull/20), [#21](https://github.com/DucPham-it/cinema-order-web/pull/21) | `auth-users-schema.test.js`, `auth-postgres.integration.test.js`. Kiểm tra TTL verify/reset, bcrypt, PUT `/me/password`, Admin reset, revoke sessions, `auth_version`, transaction và race conditions. | Pass |
| [W2-N1-AC10](task-briefs/tuan-2.md#w2-n1-ac10) | Cấm chuyển Customer thành Staff/Manager | API-10, DB-09 | [#21](https://github.com/DucPham-it/cinema-order-web/pull/21) `7736ff3` | `users-admin.test.js`, `auth-postgres.integration.test.js`. Từ chối chuyển role không hợp lệ, không cho Customer nâng quyền thành Staff/Manager. | Pass |
| [W2-N1-AC11](task-briefs/tuan-2.md#w2-n1-ac11) | User response DTO và bảo mật dữ liệu | API-10, SEC-08 | [#20](https://github.com/DucPham-it/cinema-order-web/pull/20), [#21](https://github.com/DucPham-it/cinema-order-web/pull/21) | `auth-users-schema.test.js`, `auth-login-profile.test.js`. Validate User DTO, login/refresh responses, không trả password hash, refresh token hoặc dữ liệu nội bộ qua API. | Pass |
| [W2-N1-AC12](task-briefs/tuan-2.md#w2-n1-ac12) | Shared Zod/route metadata Auth/Users | TECH-09, API-10, API-12 | [#20](https://github.com/DucPham-it/cinema-order-web/pull/20) `420a4d0`, [#31](https://github.com/DucPham-it/cinema-order-web/pull/31) `289665d` | `auth-users-schema.test.js`, `responses-schema.test.js`, `test/contracts.test.js`. Có 8 Auth và 7 Users operations. PR #31 đã đăng ký metadata vào registry, sinh lại OpenAPI, kiểm tra security/permissions/operationId và CI verify PASS. | Pass |
| [W2-N1-AC13](task-briefs/tuan-2.md#w2-n1-ac13) | Auth Customer verify/reset outbox, AES-GCM khóa cố định | DB-09, SEC-09, API-11 | [#21](https://github.com/DucPham-it/cinema-order-web/pull/21), [#22](https://github.com/DucPham-it/cinema-order-web/pull/22) | `auth-email-actions.test.js`, `auth-postgres.integration.test.js`. Kiểm tra AES-256-GCM, IV/tag/AAD, token hiệu lực, outbox worker, retry và recovery. Không có Staff activation. | Pass |
| [W2-N1-AC14](task-briefs/tuan-2.md#w2-n1-ac14) | Credential Hold/Booking HMAC khóa cố định + ticket 5+3 HMAC helper | DB-02, SEC-09, QA-01 | [#14](https://github.com/DucPham-it/cinema-order-web/pull/14) `b59ee3f` | `credentials.test.js`. Kiểm tra HMAC Hold/Booking, Ticket public code 5+3, signature verification, sai mã, sai chữ ký, chuẩn hóa và tính ổn định sau restart. PR #14 báo credential tests PASS. | Pass |
| [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15) | Cấu hình ba khóa Core cố định, placeholder `.env.example` và replay | DB-02, SEC-09, API-05 | [#14](https://github.com/DucPham-it/cinema-order-web/pull/14), [#22](https://github.com/DucPham-it/cinema-order-web/pull/22) | `credentials.test.js`, `auth-email-actions.test.js`, `.env.example`. Kiểm tra validation của CORE_CREDENTIAL_KEY, CORE_OUTBOX_KEY, TICKET_SECRET; khóa độc lập và replay khi giữ nguyên khóa. | Pass |
| [W2-N1-AC16](task-briefs/tuan-2.md#w2-n1-ac16) | Core rate limit lookup/hold/check-in, Map single process | SEC-06 | [#14](https://github.com/DucPham-it/cinema-order-web/pull/14) `b59ee3f`, [#29](https://github.com/DucPham-it/cinema-order-web/pull/29) `dcb142e` | `check-in-limiter.test.js`, `core-security.test.js`, `week3-n2.test.js`, `week3-n2.postgres.test.js`. Limiter giới hạn 5 lỗi/5 phút, xử lý concurrent, phân biệt tài khoản. PR #29 đã merge vào main, sử dụng account limiter trong Check-in route. PR #34 thực hiện mount Operations/Reporting router vào Core và kiểm thử HTTP 429 trên PostgreSQL thật theo kết quả kiểm thử được ghi nhận trong PR. Hiện đang chờ merge. | Pass |
| [W2-N1-AC17](task-briefs/tuan-2.md#w2-n1-ac17) | Lighthouse/CSR/SSR/bundle measurement setup | QA-06, REP-02 | [#23](https://github.com/DucPham-it/cinema-order-web/pull/23) `8649af9` | Đã triển khai `scripts/perf/web.mjs`, `scripts/perf/web.test.mjs`, `scripts/perf/web.README.md`. CI PR #23 PASS. Chưa có production build, Core/fixture đồng bộ để chạy thử Lighthouse, CSR/SSR, bundle gzip và xuất `summary.json`. | Blocked |
| [W2-N1-AC18](task-briefs/tuan-2.md#w2-n1-ac18) | Review chéo theo phạm vi được giao | REP-07 | [#17](https://github.com/DucPham-it/cinema-order-web/pull/17), [#24](https://github.com/DucPham-it/cinema-order-web/pull/24), [#28](https://github.com/DucPham-it/cinema-order-web/pull/28), [#31](https://github.com/DucPham-it/cinema-order-web/pull/31) | Đã có GitHub Review của N1: review N2 tại #17, review Payment/security N4 tại #24, review frontend/SeatMap N5 tại #28 và approve OpenAPI/CI tại #31. Các review ghi nhận commit, lỗi và đề xuất chỉnh sửa trong phạm vi được giao. | Pass |
| [W2-N1-AC19](task-briefs/tuan-2.md#w2-n1-ac19) | Notification REST/Zod/route metadata, ba template, bỏ requestHash starter, dedup theo ID outbox và API tests | API-11 | [#22](https://github.com/DucPham-it/cinema-order-web/pull/22) `75adf0a`, [#26](https://github.com/DucPham-it/cinema-order-web/pull/26) `89d5dbd`, [#31](https://github.com/DucPham-it/cinema-order-web/pull/31) `289665d` | `notification-schema.test.js`, `notification-metadata.test.js`, `notification-api.test.js`, `notification-postgres.integration.test.js`. PR #22 triển khai 3 template, REST authentication, dedup và test. PR #26 đồng bộ issuer. PR #31 đăng ký metadata, sinh OpenAPI và CI PASS. | Pass |
| [W2-N1-AC20](task-briefs/tuan-2.md#w2-n1-ac20) | Demo mailbox Customer verify/reset và ticket QR | API-11, TECH-11, DB-09, DB-06 | [#22](https://github.com/DucPham-it/cinema-order-web/pull/22) `75adf0a` | `services/notification/README.md`, `scripts/demo-email.mjs`. Minh chứng ngày 13/12/2026: Mailpit 5 requests tạo 4 email, kiểm tra QR PNG/mã chữ; Resend gửi thành công 3 template và xử lý request lặp đúng idempotency. | Pass |
| [W2-N1-AC21](task-briefs/tuan-2.md#w2-n1-ac21) | Notification repository/job/delivery, README, idempotency/retry/recovery/evidence; seed Notification | DB-06, API-04, API-11, SEC-09, DB-01 | [#22](https://github.com/DucPham-it/cinema-order-web/pull/22) `75adf0a`, [#30](https://github.com/DucPham-it/cinema-order-web/pull/30) `5c9a415` | `delivery-policy.test.js`, `notification-postgres.integration.test.js`, `seed-notification.sql`, Notification README. Đã kiểm tra transaction/locking, idempotency, 1+3 attempts, backoff 5/30/120s, timeout, restart recovery, không gửi trùng và bảo toàn mã lỗi HTTP 409. | Pass |

<a name="w2-n2-evidence"></a>

### W2-N2 — 19 AC

[W2-N2](task-briefs/tuan-2.md#w2-n2) · Owner N2

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W2-N2-AC01](task-briefs/tuan-2.md#w2-n2-ac01) | Fixture và script đo API performance | DB-07, QA-06 | [#10](https://github.com/DucPham-it/cinema-order-web/pull/10) `8a96d7c` | [Manifest riêng](../../database/perf-fixture/manifest.json), [script API](../../scripts/perf/api.mjs), [baseline](../evidence/perf/t3-baseline-api-raw.json) và [final](../evidence/perf/t3-final-local-api-raw.json) gồm raw, median/p95 và EXPLAIN. | Pass |
| [W2-N2-AC02](task-briefs/tuan-2.md#w2-n2-ac02) | Catalog API smoke | API-01 | [#10](https://github.com/DucPham-it/cinema-order-web/pull/10) `8a96d7c` | Smoke Catalog qua Core thật với fixture. [Kiểm tra trước khi chốt](#n5-w2-2212). | Pass |
| [W2-N2-AC03](task-briefs/tuan-2.md#w2-n2-ac03) | Database snapshot/constraint và index | DB-04, DB-08, DB-07, API-08 | [#15](https://github.com/DucPham-it/cinema-order-web/pull/15) `bb0604d` | [Database Contract](../design/database-contract.md), [DDL](../../database/001_init_schema.sql) và [Suite PostgreSQL](../../services/api/test/week3-n2.postgres.test.js) kiểm snapshot, segment và exclusion constraint. | Pass |
| [W2-N2-AC04](task-briefs/tuan-2.md#w2-n2-ac04) | Report DTO và groupBy/pagination | API-09 | [#29](https://github.com/DucPham-it/cinema-order-web/pull/29) `baefd7c` | [README Reporting](../../services/api/src/modules/reporting/README.md) và [Suite PostgreSQL](../../services/api/test/week3-n2.postgres.test.js) kiểm grouping, validation và totals giữ nguyên theo phân trang. | Pass |
| [W2-N2-AC05](task-briefs/tuan-2.md#w2-n2-ac05) | CRUD catalog: public price/trailer và giá 0 | API-08, FR-ADMIN, API-01 | [#10](https://github.com/DucPham-it/cinema-order-web/pull/10) `8a96d7c` · [#17](https://github.com/DucPham-it/cinema-order-web/pull/17) `e8e7e8a` · local | [Suite PostgreSQL](../../services/api/test/week3-n2.postgres.test.js) tạo rạp/phòng/ghế/phim/giá/combo/suất qua Admin API. Public API trả đúng trailer, `null` sau khi xóa trailer và giá vé/combo 0 VND sau mở bán. | Pass |
| [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06) | Manager cinema scope trên Admin/report | API-08, SEC-03, FR-MANAGER, API-09 | [#17](https://github.com/DucPham-it/cinema-order-web/pull/17) `e8e7e8a` · [#29](https://github.com/DucPham-it/cinema-order-web/pull/29) `baefd7c` | [Regression HTTP](../../services/api/test/n2-regressions.test.js) kiểm scope Manager trên lịch chiếu. [Suite PostgreSQL](../../services/api/test/week3-n2.postgres.test.js) kiểm report theo rạp và truy cập chéo. | Pass |
| [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07) | Occupied_until 15 phút và lịch conflict/concurrency | DB-08, API-08 | [#15](https://github.com/DucPham-it/cinema-order-web/pull/15) `bb0604d` · [#47](https://github.com/DucPham-it/cinema-order-web/pull/47) `00098fa` | [Suite PostgreSQL](../../services/api/test/week3-n2.postgres.test.js) xác nhận ranh giới 15 phút, xung đột khi sớm hơn 1 giây và chỉ một request thành công khi tạo đồng thời. | Pass |
| [W2-N2-AC08](task-briefs/tuan-2.md#w2-n2-ac08) | Showtime open-sale inventory/lifecycle | DB-04, API-08, FR-MANAGER | [#10](https://github.com/DucPham-it/cinema-order-web/pull/10) `8a96d7c` · local | [Suite PostgreSQL](../../services/api/test/week3-n2.postgres.test.js) kiểm mở bán tạo snapshot, chuyển `started` rồi `completed` qua HTTP, từ chối vượt thứ tự hoặc chuyển sớm và giữ nguyên snapshot. | Pass |
| [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09) | Catalog filters/Zod/seed fixture API | DB-01, QA-02, API-01, API-08, SEC-03, SEC-04, TECH-09, QA-01 | [#17](https://github.com/DucPham-it/cinema-order-web/pull/17) `e8e7e8a` | [Regression HTTP](../../services/api/test/n2-regressions.test.js) kiểm UUID seed, filter và validation. [Zod dùng chung](../../packages/contracts/schemas/catalog.js) và [Suite PostgreSQL](../../services/api/test/week3-n2.postgres.test.js) kiểm filter Admin, giá và snapshot trên DB thật. | Pass |
| [W2-N2-AC10](task-briefs/tuan-2.md#w2-n2-ac10) | Baseline DDL theo Database Contract, runner và role isolation | TECH-08, DB-01, SEC-08, QA-02 | [#15](https://github.com/DucPham-it/cinema-order-web/pull/15) `bb0604d` · local | [Runner 001–005](../../database/w3-migrations.mjs) chạy trên DB trống và chạy lặp, đã xác minh role local. Cố ý làm 005 lỗi giữa chừng trên DB tạm, xác nhận rollback DDL và lịch sử, bỏ lỗi rồi chạy lại áp dụng đúng một lần. [Bàn giao DB](../runbooks/n5-cloud-readiness.md#bàn-giao-db-trước-và-sau-migration) có [migration Supabase trong PR #72](https://github.com/DucPham-it/cinema-order-web/pull/72/files), merge SHA `df55d78`. [Supabase SQL Editor](../evidence/n2-supabase-role-matrix.png) xác nhận ma trận 9/9 cặp role/schema. [Bảng lịch sử migration](../evidence/n2-supabase-migration-ledger.png) tồn tại và cả ba role đều không có quyền SELECT, INSERT, UPDATE, DELETE hoặc TRUNCATE trên bảng. [N5 xác nhận ba runtime login trực tiếp trên Supabase](../evidence/release.md#n5-supabase-runtime). Còn chờ đối chiếu cấu hình kết nối thực tế trên Render. | Đạt quyền và đăng nhập Supabase · chờ đối chiếu Render |
| [W2-N2-AC11](task-briefs/tuan-2.md#w2-n2-ac11) | Seed Catalog/Showtimes/Pricing và tích hợp seed module | DB-01, SEC-09 | [#10](https://github.com/DucPham-it/cinema-order-web/pull/10) `8a96d7c` · local | [Seed theo module](../../database/w3-seed.mjs) và [runner demo](../../database/seed-demo.mjs) chạy lặp trên PostgreSQL 17.12. Ngày 26/12, cả hai lượt seed trước worker giữ 5 phim, 8 booking, 3 payment và 0/0/0 bản ghi Core event/refund/webhook delivery. Trên Compose, sau khi stack sẵn sàng thấy 1/1/1, sau ca Playwright Guest trả tiền rồi hủy thấy 3/2/3. Dữ liệu này do worker tạo. Seed lịch sử Refund/Webhook vẫn chờ module N3/N4. | Seed N2 đạt local; chờ fixture chung |
| [W2-N2-AC12](task-briefs/tuan-2.md#w2-n2-ac12) | Bảo vệ sửa/xóa/archive referenced assets | API-08, DB-04 | [#17](https://github.com/DucPham-it/cinema-order-web/pull/17) `e8e7e8a` · [#47](https://github.com/DucPham-it/cinema-order-web/pull/47) `00098fa` | [Regression HTTP](../../services/api/test/n2-regressions.test.js) và [Suite PostgreSQL](../../services/api/test/week3-n2.postgres.test.js) kiểm draft-only, tài nguyên đã tham chiếu, layout khi chưa kết thúc và combo/giá đang sử dụng. [Đối chiếu ngày 28/12](../evidence/w3-n2-local.md#n2-release-check-2812). | Pass |
| [W2-N2-AC13](task-briefs/tuan-2.md#w2-n2-ac13) | Reporting ngày chiếu timezone Việt Nam | API-09 | [#29](https://github.com/DucPham-it/cinema-order-web/pull/29) `baefd7c` | [README Reporting](../../services/api/src/modules/reporting/README.md) và [Suite PostgreSQL](../../services/api/test/week3-n2.postgres.test.js) có filter theo ngày chiếu Việt Nam, rạp và phim. | Pass |
| [W2-N2-AC14](task-briefs/tuan-2.md#w2-n2-ac14) | Reporting net revenue/combo/refund/duplicate | API-09, DB-03, DB-04 | [#29](https://github.com/DucPham-it/cinema-order-web/pull/29) `baefd7c` · [#47](https://github.com/DucPham-it/cinema-order-web/pull/47) `00098fa` | [Suite PostgreSQL](../../services/api/test/week3-n2.postgres.test.js) đối soát thu/hoàn, snapshot vé/combo và callback lặp. Bản seed demo chưa có lịch sử tương ứng. | Pass |
| [W2-N2-AC15](task-briefs/tuan-2.md#w2-n2-ac15) | Reporting issued/void/active tickets | API-09 | [#29](https://github.com/DucPham-it/cinema-order-web/pull/29) `baefd7c` | [Suite PostgreSQL](../../services/api/test/week3-n2.postgres.test.js) kiểm đếm vé theo trạng thái từ booking và ticket snapshot. | Pass |
| [W2-N2-AC16](task-briefs/tuan-2.md#w2-n2-ac16) | Reporting snapshot occupancy và couple seats | DB-04, API-09 | [#29](https://github.com/DucPham-it/cinema-order-web/pull/29) `baefd7c` | [Suite PostgreSQL](../../services/api/test/week3-n2.postgres.test.js) kiểm mẫu số snapshot, bao gồm ghế đôi tính một vị trí. | Pass |
| [W2-N2-AC17](task-briefs/tuan-2.md#w2-n2-ac17) | Shared Zod/route metadata Catalog/Operations | TECH-09, API-08, API-09, API-12 | [#29](https://github.com/DucPham-it/cinema-order-web/pull/29) `baefd7c` · local | [Metadata Operations](../../packages/contracts/schemas/operations.metadata.js) và [metadata 49 API Catalog/Showtimes/Admin](../../packages/contracts/schemas/catalog.metadata.js). [Test generator](../../packages/contracts/test/catalog-metadata.test.js) xác nhận 85/85 khi ghép. N5 đăng ký `catalogModule(baselines.core)` vào [registry](../../packages/contracts/registry/modules.mjs) rồi sinh lại spec. | Pass phần N2 |
| [W2-N2-AC18](task-briefs/tuan-2.md#w2-n2-ac18) | Check-in API + attendees: HMAC, status và lỗi | API-06, SEC-03, DB-05, QA-02 | [#29](https://github.com/DucPham-it/cinema-order-web/pull/29) `baefd7c` · [#47](https://github.com/DucPham-it/cinema-order-web/pull/47) `00098fa` | [Suite PostgreSQL](../../services/api/test/week3-n2.postgres.test.js) kiểm attendees, raw QR, quyền chéo rạp, lỗi 422/404/409/429 và đúng một bản ghi. | Pass |
| [W2-N2-AC19](task-briefs/tuan-2.md#w2-n2-ac19) | Review chéo theo phạm vi được giao | REP-07 | N3 [review #19](https://github.com/DucPham-it/cinema-order-web/pull/19#pullrequestreview-6328864479) `db546cc` · N5 [review #44](https://github.com/DucPham-it/cinema-order-web/pull/44#pullrequestreview-6436265523) `2777563` · [review #46](https://github.com/DucPham-it/cinema-order-web/pull/46#pullrequestreview-6452350996) | Đã approve Booking/Tickets và cấu hình DB cloud. N5 đã [phản hồi và sửa](https://github.com/DucPham-it/cinema-order-web/pull/46#issuecomment-7948537165) bảo vệ project Compose và script Swagger. | Pass |

<a name="w2-n3-evidence"></a>

### W2-N3 — 29 AC

[W2-N3](task-briefs/tuan-2.md#w2-n3) · Owner N3

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W2-N3-AC01](task-briefs/tuan-2.md#w2-n3-ac01) | README Booking/Tickets | REP-07 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`) | Đã cập nhật `services/api/src/modules/booking/README.md` và `tickets/README.md` (file, endpoint, env/DB, lệnh `vitest`, seed & handoff fixture). | Pass |
| [W2-N3-AC02](task-briefs/tuan-2.md#w2-n3-ac02) | Shared Zod, OpenAPI, DTO Hold/Booking/Ticket | API-02, TECH-09, API-03, API-06, API-12 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#39](https://github.com/DucPham-it/cinema-order-web/pull/39) (`f5be5a3`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `services/api/test/booking-contracts.test.js` (12/12 pass, gồm 11 test ban đầu và 1 test seed UUID tại `3c92918`), `npm run contracts:check` & `contracts:lint` pass; đã đồng bộ UUID seed (`pgMd5Uuid` khớp `seed.sql`) và kiểm tra trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049/job/158804003594)). | Pass |
| [W2-N3-AC03](task-briefs/tuan-2.md#w2-n3-ac03) | Ticket public-code HMAC helper integration/replay | DB-02, API-02, API-06, SEC-09 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `tickets-issuance.test.js`, `booking-seed.test.js` & `week3-n3.postgres.test.js` (`AC10`/`AC11`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): dùng helper N1 `credentials/crypto.js`, chỉ lưu `ticket_public_code`, tái tạo canonical QR 8 ký tự. | Pass |
| [W2-N3-AC04](task-briefs/tuan-2.md#w2-n3-ac04) | Review baseline Booking/idempotency và seed module | DB-01, DB-02, TECH-08, DB-05 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `services/api/src/modules/booking/seed.js` + `booking-seed.test.js` (4/4 pass); đã tích hợp qua `database/seed-w3.mjs` (×2 idempotent) trên PostgreSQL 17 ([w3-n3-local.md](../evidence/w3-n3-local.md) & [CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)). | Pass |
| [W2-N3-AC05](task-briefs/tuan-2.md#w2-n3-ac05) | Chống trùng theo ID nghiệp vụ, retry/concurrent | API-02, DB-02, QA-02 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC05`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): concurrent `POST /holds`, `POST /bookings`, `POST .../payments`, `POST .../cancellations`. | Pass |
| [W2-N3-AC06](task-briefs/tuan-2.md#w2-n3-ac06) | X-Guest-Session khi tạo hold | API-02, SEC-06 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-contracts.test.js`, `booking-integration.test.js` & `week3-n3.postgres.test.js` pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): Guest thiếu `X-Guest-Session` -> `422`; phân biệt session với `X-Hold-Token`. | Pass |
| [W2-N3-AC07](task-briefs/tuan-2.md#w2-n3-ac07) | Giới hạn 8 vị trí hold | API-02, DB-05 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-contracts.test.js`, `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC14`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): 9 ghế -> `422 VALIDATION_ERROR`; ghế `couple` tính 1 vị trí. | Pass |
| [W2-N3-AC08](task-briefs/tuan-2.md#w2-n3-ac08) | Quy tắc ghế lẻ: unit/API | API-02, DB-05, QA-01 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-rules.test.js` (7/7), `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC14`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): chặn ghế lẻ mới giữa segment (`409 ORPHAN_SEAT`), không chặn mép hàng/xuyên lối đi. | Pass |
| [W2-N3-AC09](task-briefs/tuan-2.md#w2-n3-ac09) | Tranh chấp và atomic multi-seat hold | API-02, DB-05, QA-02 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC12`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): 2 request giữ cùng ghế -> 1 `201` + 1 `409 SEAT_UNAVAILABLE`; 1 ghế lỗi rollback toàn bộ. | Pass |
| [W2-N3-AC10](task-briefs/tuan-2.md#w2-n3-ac10) | Hold TTL/expiry, release và không hồi sinh | API-02, DB-05, QA-02 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-rules.test.js`, `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC13`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): TTL 5 phút (cap `starts_at`), `now >= expires_at` nhả ghế, hold cũ `409 HOLD_EXPIRED` không hồi sinh, `DELETE /holds/:id` idempotent. | Pass |
| [W2-N3-AC11](task-briefs/tuan-2.md#w2-n3-ac11) | Owner/scope của hold và booking | API-05, SEC-03, QA-02 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC05`/`AC17`/`AC19`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): sai chủ/sai token trả `404`; Staff/Manager/Admin checkout trả `403`; Manager scope rạp `403`/`404`. | Pass |
| [W2-N3-AC12](task-briefs/tuan-2.md#w2-n3-ac12) | Server pricing và snapshot: unit/API | API-03, DB-05, QA-01 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-rules.test.js`, `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC17`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): tính tổng phía server, giá `0 VND` hợp lệ, chặn overflow safe integer, bỏ qua giá client. | Pass |
| [W2-N3-AC13](task-briefs/tuan-2.md#w2-n3-ac13) | Combo đúng rạp và quantity | API-03, DB-05, QA-02 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-contracts.test.js`, `booking-integration.test.js` & `week3-n3.postgres.test.js` pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): combo khác rạp trả `409 COMBO_UNAVAILABLE`; quantity int32 dương không cap nghiệp vụ. | Pass |
| [W2-N3-AC14](task-briefs/tuan-2.md#w2-n3-ac14) | Contact bắt buộc | API-03, DB-05 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-contracts.test.js`, `booking-integration.test.js` & `week3-n3.postgres.test.js` pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): thiếu `name`/`email`/`phone` trả `422 VALIDATION_ERROR`. | Pass |
| [W2-N3-AC15](task-briefs/tuan-2.md#w2-n3-ac15) | Checkout Guest/Customer | API-03, FR-GUEST, FR-CUSTOMER | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-integration.test.js` & `week3-n3.postgres.test.js` pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): Guest và Customer đặt cùng loại ghế + combo nhận cùng `ticketSubtotalVnd`/`comboSubtotalVnd`/`totalVnd` từ Core. | Pass |
| [W2-N3-AC16](task-briefs/tuan-2.md#w2-n3-ac16) | PATCH đổi ghế atomic và no-op | API-02, DB-05 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC09`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): `PATCH /holds/:id` atomic giữ `holdId`/`expiresAt`, tăng `version`; no-op trả `200` không đổi `version`/TTL. | Pass |
| [W2-N3-AC17](task-briefs/tuan-2.md#w2-n3-ac17) | PATCH conflict/state và rollback | API-02, DB-05 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC09`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): lỗi ghế/version rollback giữ nguyên ghế cũ; expired/converted trả `409`. | Pass |
| [W2-N3-AC18](task-briefs/tuan-2.md#w2-n3-ac18) | PATCH và quy tắc ghế lẻ | API-02, DB-05 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-rules.test.js`, `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC14`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): PATCH tạo ghế lẻ giữa segment -> `409 ORPHAN_SEAT`; mép hàng hợp lệ. | Pass |
| [W2-N3-AC19](task-briefs/tuan-2.md#w2-n3-ac19) | PATCH owner và input invalid | API-02, SEC-03, QA-02 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-contracts.test.js`, `booking-integration.test.js` & `week3-n3.postgres.test.js` pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): sai chủ -> `404`; input invalid -> `422`. | Pass |
| [W2-N3-AC20](task-briefs/tuan-2.md#w2-n3-ac20) | Race PATCH/hold/release/booking | API-02, API-03, DB-05 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-integration.test.js` (dùng bộ mô phỏng transaction/lock trong bộ nhớ `createTestHarness`, hợp lệ cho Tuần 2) pass `Promise.all` cho cả 3 ca: `PATCH` vs `POST /bookings`, `PATCH` vs `POST /holds` (dòng 1719) và `PATCH` vs `DELETE /holds`. Trên PostgreSQL 17 thật ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)), `week3-n3.postgres.test.js` (`W3-N3-AC18`) mới chạy 2 ca `PATCH` vs `POST /bookings` và `PATCH` vs `DELETE /holds`; ca `PATCH` vs `POST /holds` chưa chạy đồng thời trên PostgreSQL thật. | Pass |
| [W2-N3-AC21](task-briefs/tuan-2.md#w2-n3-ac21) | Payment fail terminal: nhả ghế, không vé | API-03, DB-05, API-04 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC04`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): `payment.failed` chuyển `payment_failed`, nhả ghế `available`, 0 vé phát hành. | Pass |
| [W2-N3-AC22](task-briefs/tuan-2.md#w2-n3-ac22) | Payment webhook đến sớm, identity và replay | API-04, DB-03 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC02`/`AC03`/`AC06`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): bind `external_payment_id` khi `NULL`; sai refs/amount -> `409`; replay `200` no-op; khác payload -> `409`. | Pass |
| [W2-N3-AC23](task-briefs/tuan-2.md#w2-n3-ac23) | Ticket lookup valid/used/void | API-05 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `tickets-issuance.test.js`, `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC11`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): `confirmed`+`valid` trả canonical 8 ký tự; `checked_in`/`void` trả `null`; operations không có `qrToken`. | Pass |
| [W2-N3-AC24](task-briefs/tuan-2.md#w2-n3-ac24) | Ticket collision UNIQUE(public_code), 10 tries/rollback | API-06, DB-05, QA-02 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `tickets-issuance.test.js`, `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC10`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): `ON CONFLICT (ticket_public_code) DO NOTHING`, retry tối đa 10 lần (1+9), hết lượt rollback toàn bộ transaction confirm. | Pass |
| [W2-N3-AC25](task-briefs/tuan-2.md#w2-n3-ac25) | Booking free và outbox ticket_issued | API-03, DB-05, DB-02, SEC-09, API-11 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-integration.test.js`, `tickets-issuance.test.js` & `week3-n3.postgres.test.js` (`AC15`/`AC11`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): đơn `0 VND` confirm ngay không gọi Payment; immutable outbox không lưu raw QR; DB-06 worker đồng bộ `sendNotification`. | Pass |
| [W2-N3-AC26](task-briefs/tuan-2.md#w2-n3-ac26) | Guest booking lookup: mã sai trả 404 | API-05, SEC-03 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-integration.test.js` & `week3-n3.postgres.test.js` pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): `POST /bookings/lookup` với mã đúng định dạng nhưng sai -> `404 NOT_FOUND`. | Pass |
| [W2-N3-AC27](task-briefs/tuan-2.md#w2-n3-ac27) | Cancellation pending/free/confirmed và policy | API-03, DB-05, QA-02 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | `booking-integration.test.js` & `week3-n3.postgres.test.js` (`AC08`/`AC16`/`AC19`) pass trên PostgreSQL 17 ([CI 51396395049](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049)): pending `200`, free `200`, paid `>=120m` `202` + refund outbox, `<120m` `409`, `checked_in` `409`, `refund.failed` terminal, `refund.succeeded` nhả ghế, Admin cancel cùng policy. | Pass |
| [W2-N3-AC28](task-briefs/tuan-2.md#w2-n3-ac28) | Bàn giao N5 fixture và test case Booking | API-02, API-03, TECH-03, TECH-04, TECH-06 | [#27](https://github.com/DucPham-it/cinema-order-web/pull/27) (`aca4012`), [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`) | `services/api/src/modules/booking/handoff-fixtures.js` + `services/api/test/booking-handoff.test.js` (4/4 pass): tách `showtimeSeatsPaidResponse200` strict OpenAPI, đủ 3 vé A1/B1/C1 khớp 1–1 với 3 ghế. | Pass |
| [W2-N3-AC29](task-briefs/tuan-2.md#w2-n3-ac29) | Review chéo GitHub | REP-07 | — | Cần thực hiện review PR của N1 (`W2-N1`), N2 (`W2-N2`), N4 (`W2-N4`) trên GitHub và gắn link/SHA. | Chưa xác minh |

<a name="w2-n4-evidence"></a>

### W2-N4 — 16 AC

[W2-N4](task-briefs/tuan-2.md#w2-n4) · Owner N4

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|

| [W2-N4-AC01](task-briefs/tuan-2.md#w2-n4-ac01) | README Payment | REP-07 | — | Lệnh test và cấu hình đã có trong README Payment/Jobs/Payments/Refunds/Webhooks. [Chi tiết](../evidence/w2-n4.md) | Đạt local |
| [W2-N4-AC02](task-briefs/tuan-2.md#w2-n4-ac02) | Worker tuần tự, retry tối đa 4 lượt, recovery | DB-06 | — | Test worker tuần tự, recovery giữ attempts, dừng ở lượt 4. [Chi tiết](../evidence/w2-n4.md) | Đạt local |
| [W2-N4-AC03](task-briefs/tuan-2.md#w2-n4-ac03) | Payment event schema/identity/idempotency | API-04, DB-02, API-03 | — | Test 4 event schema và request tạo đồng thời; replay cùng business identity. [Chi tiết](../evidence/w2-n4.md) | Đạt local |
| [W2-N4-AC04](task-briefs/tuan-2.md#w2-n4-ac04) | Caller service JWT/API key/HMAC auth | SEC-07 | — | Supertest kiểm issuer/audience/scope/API key, HMAC và timestamp. [Chi tiết](../evidence/w2-n4.md) | Đạt local |
| [W2-N4-AC05](task-briefs/tuan-2.md#w2-n4-ac05) | Payment Core mock 200/409 và delivery evidence | API-04, DB-06 | — | Core mock 200 ghi sent, 409 ghi failed và giữ nguyên định danh. [Chi tiết](../evidence/w2-n4.md) | Đạt local |
| [W2-N4-AC06](task-briefs/tuan-2.md#w2-n4-ac06) | Payment timeout/5xx retry giữ eventId/refund identity | API-04, DB-06 | — | Core mock timeout/503 giữ event ID/bytes và ký lại timestamp. Đã kiểm 200 sau retry và dừng đúng lượt thứ 4 khi 503 liên tục. [Chi tiết](../evidence/w2-n4.md) | Đạt local |
| [W2-N4-AC07](task-briefs/tuan-2.md#w2-n4-ac07) | Refund retry identity, duplicate/stale/restart | DB-06, API-04, API-03 | — | Refund mô phỏng lỗi hết 4 lượt và phát refund.failed; replay giữ refundRef, DB terminal. [Chi tiết](../evidence/w2-n4.md) | Đạt local |
| [W2-N4-AC08](task-briefs/tuan-2.md#w2-n4-ac08) | Raw-body HMAC/shared transport, event dedup | SEC-07, SEC-06, DB-06, API-04 | — | Core adapter xác minh raw bytes và giao dedup cho Booking. Test dùng handler fixture. [Chi tiết](../evidence/w2-n4.md) | Đạt với mock |
| [W2-N4-AC09](task-briefs/tuan-2.md#w2-n4-ac09) | Unit/schema/API integration signature/negative; seed Payment/Refund/Webhook | SEC-07, QA-01, QA-02, API-03, DB-02, DB-01 | — | Vitest/Supertest với DB Payment riêng; baseline PG17 và seed giao dịch đã thu đã tích hợp trên runner test, giữ trạng thái khi chạy lại. Seed lịch sử refund/webhook có fixture riêng; cần N2 chốt seed demo chung. [Minh chứng W4](../evidence/w4-n4.md) | Một phần |
| [W2-N4-AC10](task-briefs/tuan-2.md#w2-n4-ac10) | Shared Zod/metadata Payment/Webhooks | TECH-09, API-04, API-12 | #39 · `238242d` | PR #39 đã tích hợp `paymentModules` vào [registry](../../packages/contracts/registry/modules.mjs). Kiểm tra schema, OpenAPI và mock đạt. [Minh chứng](../evidence/w4-n4.md) | Đạt local |
| [W2-N4-AC11](task-briefs/tuan-2.md#w2-n4-ac11) | Core receiver webhook transport adapter | API-04, SEC-06, DB-03, DB-06 | — | Core gắn route trước JSON parser, truyền event đã xác thực vào handler Booking N3. Kiểm thử HTTP Core–Payment với PostgreSQL riêng đã đạt từ #36; [minh chứng W4](../evidence/w4-n4.md). | Đạt local |
| [W2-N4-AC12](task-briefs/tuan-2.md#w2-n4-ac12) | Checkout/Payment mock Guest/Customer | API-03, FR-GUEST, FR-CUSTOMER, QA-03, TECH-05, QA-07 | — | RTL và Playwright mock Checkout/Payment, 202, đơn miễn phí và 409. [Chi tiết](../evidence/w2-n4.md) | Đạt với mock |
| [W2-N4-AC13](task-briefs/tuan-2.md#w2-n4-ac13) | Guest lookup/cancellation pending mock | API-03, QA-03, TECH-05, QA-07 | — | RTL và Playwright mock tra cứu/hủy, kiểm độ dài mã theo contract, 404/409, phản hồi đến muộn và ghế được nhả. [Chi tiết](../evidence/w2-n4.md) | Đạt với mock |
| [W2-N4-AC14](task-briefs/tuan-2.md#w2-n4-ac14) | Customer booking history/detail/free cancellation mock | API-03, QA-03, TECH-05, QA-07 | — | RTL và Playwright mock lịch sử, chi tiết, hủy miễn phí, 401/404/409. [Chi tiết](../evidence/w2-n4.md) | Đạt với mock |
| [W2-N4-AC15](task-briefs/tuan-2.md#w2-n4-ac15) | Ticket QR 4-4/copy mock | API-05, FR-GUEST, FR-CUSTOMER, QA-03, TECH-05, QA-07 | — | RTL kiểm đầu vào bộ tạo QR là mã canonical, clipboard dùng mã 4-4 và ẩn mã theo trạng thái vé. Playwright kiểm hiển thị và sao chép. [Chi tiết](../evidence/w2-n4.md) | Đạt với mock |
| [W2-N4-AC16](task-briefs/tuan-2.md#w2-n4-ac16) | Review chéo theo phạm vi được giao | REP-07 | — | Đã đối chiếu ba SHA trong [ghi chú review](../evidence/w2-n4.md). PR #16 và #22 có review duyệt. Chưa xác minh đủ review cho #19. | Một phần |

<a name="w2-n5-evidence"></a>

### W2-N5 — 20 AC

[W2-N5](task-briefs/tuan-2.md#w2-n5) · Owner N5

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W2-N5-AC01](task-briefs/tuan-2.md#w2-n5-ac01) | Theo dõi tiến độ và evidence | REP-01 | `5643962 + local` · 22/12 · [844e37b · 25/12](#n5-w2-2512) | [#16](https://github.com/DucPham-it/cinema-order-web/pull/16), [#25](https://github.com/DucPham-it/cinema-order-web/pull/25) và [#28](https://github.com/DucPham-it/cinema-order-web/pull/28) đã merge. [#31](https://github.com/DucPham-it/cinema-order-web/pull/31) đã merge tại `9c98e07`. [#39](https://github.com/DucPham-it/cinema-order-web/pull/39) đã merge tại `238242d`. [#41](https://github.com/DucPham-it/cinema-order-web/pull/41) đã merge tại `49cc221`. [Merge #44 và #45, CI #46 và phụ thuộc](#n5-w2-2212). [#48](https://github.com/DucPham-it/cinema-order-web/pull/48) đã merge tại [01ee94a](https://github.com/DucPham-it/cinema-order-web/commit/01ee94ad7eb01c05d9c00f5847eb856486ec72f3). | Đã cập nhật |
| [W2-N5-AC02](task-briefs/tuan-2.md#w2-n5-ac02) | OpenAPI mock/fixture | API-12, SEC-05 | `b263880` · 20/12 | [Mock smoke](../../scripts/smoke-mock.mjs) kiểm tra 44 ví dụ request body, 94 tham số và 703 response qua 743 request HTTP, gồm CORS cho PATCH, ID vé giữa tra cứu và check-in, ID phim/rạp của bộ lọc doanh thu và các lỗi 404/409/422/429. Metadata còn thiếu theo AC05. | Pass mock |
| [W2-N5-AC03](task-briefs/tuan-2.md#w2-n5-ac03) | Env, secret và mail sandbox | SEC-09 | `5643962 + local` · 22/12 · [844e37b · 25/12](#n5-w2-cloud-2512) | [Secret check](../../scripts/check-secrets.mjs) đạt trên source và bundle. Regression test cho mã check-in 8 ký tự, mật khẩu seed từ 8 ký tự, biến VITE và khóa dịch vụ tạm. Mailpit chỉ bind loopback. [TLS và quyền Supabase ngày 26/12](../evidence/release.md#n5-supabase-runtime) đã được xác minh. [HTTP công khai đạt 16/16](../evidence/release.md#n5-cloud-2712). Còn chờ kiểm tra cấu hình bí mật trên cloud. [Kiểm tra role trên PostgreSQL test](#n5-w2-2012). [Quét artifact và kiểm tra trước triển khai](#n5-w2-2212). | Một phần |
| [W2-N5-AC04](task-briefs/tuan-2.md#w2-n5-ac04) | CI đầy đủ và tích hợp tooling | TECH-01, QA-01, QA-02, TECH-09, API-12, TECH-11, QA-05 | `f6e9a73` · 22/12 | [CI #46](https://github.com/DucPham-it/cinema-order-web/actions/runs/51039152265) đạt cả ba job. Coverage API 84,74%. [Kết quả và artifact](#n5-w2-2212). | Pass CI |
| [W2-N5-AC05](task-briefs/tuan-2.md#w2-n5-ac05) | OpenAPI generator, registry, Redocly và drift | TECH-09, API-12 | [#99 · c209d02](https://github.com/DucPham-it/cinema-order-web/pull/99) sau [#98](https://github.com/DucPham-it/cinema-order-web/pull/98) · `e9efa2d` | [Registry](../../packages/contracts/registry/modules.mjs) dùng metadata cho [99/99 operation](../evidence/w2-n5-registry.json). [Kết quả sau #98](#n5-registry-after-98) · [CI #99 · c209d02](https://github.com/DucPham-it/cinema-order-web/actions/runs/52118406576) [CI main `e9efa2d`](../evidence/release.md#n5-handoff-2812). | Đạt CI sau #99 |
| [W2-N5-AC06](task-briefs/tuan-2.md#w2-n5-ac06) | Stack FE và test framework | TECH-02, TECH-03, TECH-04, TECH-05, TECH-06, QA-06 | `09e6ebe` + local 14/12 | [FE package](../../apps/web/package.json), provider/reducer, shared button/input, Tailwind 4 và lazy routes; build/Data Router mock smoke pass. | Pass local |
| [W2-N5-AC07](task-briefs/tuan-2.md#w2-n5-ac07) | Stack FE và test framework | TECH-03, TECH-05 | `09e6ebe` + local 14/12 | Form RHF/Zod + Query tải rạp và tạo Staff; [RTL](../../apps/web/src/features/auth/forms.test.jsx) và Playwright mock pass. | Pass mock/local |
| [W2-N5-AC08](task-briefs/tuan-2.md#w2-n5-ac08) | Stack FE và test framework | QA-01, QA-02, QA-03, QA-04 | `5643962 + local` · 22/12 | 60/60 Playwright mock đạt. [Compose API thật](#n5-w2-2212) đạt 2/2 và 10/10 với [hai stack lần lượt](../../tests/e2e/README.md#running-all-compose-suites) để tách hạn mức đăng nhập. | Pass theo nhóm |
| [W2-N5-AC09](task-briefs/tuan-2.md#w2-n5-ac09) | Dockerfile/Compose/DB test | TECH-11, DB-01, SEC-06, SEC-09, REP-07, TECH-07, TECH-08, QA-02 | `5643962 + local` · 22/12 | [Compose test](../../docker-compose.w2-test.yml) chạy trên PostgreSQL 17 tmpfs, health đạt ở cả hai lượt. [Smoke Catalog trước đó](#n5-w2-2112). [Chạy lại migration và seed](#n5-w2-2012) trên DB test riêng. Seed demo chung xem W2-N4-AC09. [Hai stack test local và giới hạn demo](#n5-w2-2212). | Pass Compose test |
| [W2-N5-AC10](task-briefs/tuan-2.md#w2-n5-ac10) | Admin tạo Staff/Manager có password – mock | API-10, FR-ADMIN, QA-03 | `09e6ebe` + local 14/12 | Staff/Manager form password masked, validation/409/422/loading; RTL + luồng Admin tạo Staff mock pass; password xóa sau thành công, không đưa vào DTO/UI. | Pass mock/local |
| [W2-N5-AC11](task-briefs/tuan-2.md#w2-n5-ac11) | Staff login trực tiếp, đổi/reset mật khẩu UI mock | API-10, DB-09, QA-03, SEC-02 | `09e6ebe` + local 14/12 | Mock Staff/Manager tạo→logout→login trực tiếp; login locked/invalid; mọi role self đổi password clear phiên, Admin reset giữ phiên; UTF-8/401/403/404/422/429 có RTL/mock. | Pass mock/local |
| [W2-N5-AC12](task-briefs/tuan-2.md#w2-n5-ac12) | Form nhập/dán qrToken – mock | API-06, FR-STAFF, QA-03 | `09e6ebe` + local 14/12 | [Check-in form](../../apps/web/src/features/operations/check-in.jsx): raw canonical/lowercase/dash/whitespace, body chỉ qrToken, format/copy/loading/success/error 422/404/409/429; RTL/mock browser pass. | Pass mock/local |
| [W2-N5-AC13](task-briefs/tuan-2.md#w2-n5-ac13) | Mốc UI T2 (mock/fixture) | QA-03, QA-07 | `b263880` · 20/12 | Auth/Profile/Catalog/Admin/Operations/SeatMap UI; RTL validation/loading/error/409 và [Playwright](../../tests/e2e/n5-responsive.spec.js) kiểm tra bàn phím, liên kết bỏ qua điều hướng, tạo/reset nhân viên, hồ sơ, đổi mật khẩu và soát vé ở 360/768/1280 px. Đã ghép route Checkout của N4 và chạy [Booking Flow](../../tests/e2e/booking-flow.spec.js). | Pass mock/local |
| [W2-N5-AC14](task-briefs/tuan-2.md#w2-n5-ac14) | E2E và responsive | API-02, QA-07 | `09e6ebe` + local 14/12 | [Responsive](../../tests/e2e/n5-responsive.spec.js) kiểm Catalog, Login và SeatMap ở 360/768/1280 px. [SeatMap](../../tests/e2e/seatmap.spec.js) kiểm hold 409. | Pass mock/local |
| [W2-N5-AC15](task-briefs/tuan-2.md#w2-n5-ac15) | Nghiệm thu UI theo nghiệp vụ | TECH-03, API-02 | `09e6ebe` + local 14/12 | [SeatMap RTL](../../apps/web/src/features/seatmap/page.test.jsx): polling mỗi 3 giây, dừng request và clear interval khi unmount. | Pass mock/local |
| [W2-N5-AC16](task-briefs/tuan-2.md#w2-n5-ac16) | Nghiệm thu UI theo nghiệp vụ | API-02 | `09e6ebe` + local 14/12 | SeatMap RTL chọn 8 ghế, ghế thứ 9 bị disable. | Pass mock/local |
| [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17) | Nghiệm thu UI theo nghiệp vụ | API-02 | `09e6ebe` + local 14/12 | Mock `409 ORPHAN_SEAT` phản ánh lỗi ghế lẻ, thông báo ghế sát mép vẫn chọn được; ca A1 sát mép vẫn gửi request, không chặn bằng suy đoán client. Không chứng minh rule server. | Pass mock/local |
| [W2-N5-AC18](task-briefs/tuan-2.md#w2-n5-ac18) | Nghiệm thu UI theo nghiệp vụ | API-02 | `3c4d23f` + local 16/12 | [SeatMap RTL](../../apps/web/src/features/seatmap/page.test.jsx) giữ deadline và token ban đầu. Từ chối PATCH kéo dài TTL, thử lại thành công khi phản hồi hợp lệ. Chỉ giữ nguyên version khi bộ ghế không đổi. | Pass mock/local |
| [W2-N5-AC19](task-briefs/tuan-2.md#w2-n5-ac19) | Nghiệm thu UI theo nghiệp vụ | API-02 | `3c4d23f` + local 16/12 | [SeatMap](../../apps/web/src/features/seatmap/page.jsx) cho thử lại cùng key khi POST thiếu dữ liệu hoặc timeout, giữ key và ghế khi retry liên tiếp gặp 429. PATCH 404 xóa hold. PATCH 200 thiếu version hoặc retry gặp 422 sau timeout vẫn khóa Checkout. Lỗi từ chối đổi ghế xác định khôi phục lựa chọn đã xác nhận. [Phản hồi N1](https://github.com/DucPham-it/cinema-order-web/pull/28#issuecomment-7764599575). | Pass mock/local |
| [W2-N5-AC20](task-briefs/tuan-2.md#w2-n5-ac20) | Review chéo GitHub | REP-07 | `5643962 + local` · 22/12 | N5 đã review [#26](https://github.com/DucPham-it/cinema-order-web/pull/26#pullrequestreview-6342141542) tại `5f64ed1` và [#30](https://github.com/DucPham-it/cinema-order-web/pull/30#pullrequestreview-6351939697) tại `5c9a415`. [Rà soát local #22, #23 và #24](#n5-w2-1612). Đã yêu cầu sửa [#24](https://github.com/DucPham-it/cinema-order-web/pull/24#pullrequestreview-6371590445) tại `0fb50d8` và [#32](https://github.com/DucPham-it/cinema-order-web/pull/32#pullrequestreview-6371215580) tại `a7c6f02`. N5 đã approve [#32](https://github.com/DucPham-it/cinema-order-web/pull/32#pullrequestreview-6383553351) tại `89c3ef1`. [Kiểm tra lại hold và review bổ sung](#n5-w2-2012). [Đối chiếu review #45 và #46](#n5-w2-2212). | Đã review |

<a id="n5-registry-after-98"></a>
#### W2-N5-AC05 và W3-N5-AC02 · Sau khi tích hợp #98 ngày 27/12/2026

- [#98](https://github.com/DucPham-it/cinema-order-web/pull/98) đã vào main tại [1b32e63](https://github.com/DucPham-it/cinema-order-web/commit/1b32e639063fb85b12594360248f91437a40d0e9). [#99](https://github.com/DucPham-it/cinema-order-web/pull/99) đồng bộ tại [c209d02](https://github.com/DucPham-it/cinema-order-web/commit/c209d02adbf62f81679f3c06702ae48e71b3767c). Ba ca HTTP Showtimes dùng router và service thật với repository giả lập đạt 3/3 (201, 200, 200), có đúng `auditoriumName`. [CI #99 · c209d02](https://github.com/DucPham-it/cinema-order-web/actions/runs/52118406576) đạt 5/5 job Actions, tổng cộng 7/7 kiểm tra gồm Vercel.
- **Bản sửa local sau [review N1](https://github.com/DucPham-it/cinema-order-web/pull/99#issuecomment-8122629092), chưa có CI mới.** [Registry](../../packages/contracts/registry/build.mjs) giữ `uniqueItems: true` tại 2 request và 5 response chứa `genreIds`, cùng `additionalProperties: false` tại 17 request Catalog. [Hai test mới](../../test/contracts.test.js) đều thất bại trước khi sửa và đạt sau khi sinh lại Core. So sánh 49 operation với baseline độc lập, kiểm tra required, enum, nullable, uniqueItems và additionalProperties. Các khác biệt đã đối chiếu với mã N2 gồm tên phòng bắt buộc trên danh sách Operations và ba phản hồi ghi, cùng `deleted: true` trên tám phản hồi xóa thành công.
- **Compose tách biệt, API thật.** Zod của N2 chấp nhận mảng UUID trùng và bỏ khóa ngoài schema. Khi gửi cùng một ID thể loại hai lần, POST và PUT phim đều trả 409 `RESOURCE_CONFLICT` từ ràng buộc `movie_genres_pkey`. GET sau PUT thất bại vẫn trả slug cũ và một thể loại. OpenAPI quy định dữ liệu client cần gửi. Không thay đổi validation runtime của N2.
- **Local trên nền c209d02.** Bộ Node bên dưới đạt 94/94. Vitest contracts, n2-regressions và showtimes.scope đạt 108/108. Registry 99/99, cả ba spec khớp ở chế độ mặc định và preview. Redocly còn ba cảnh báo localhost. Mock đạt 807 ví dụ qua 847 yêu cầu HTTP.

<a id="n5-catalog-registry-2712"></a>
#### W2-N5-AC05 · Registry trên main sau #90, ngày 27/12/2026

Nền [75eb130](https://github.com/DucPham-it/cinema-order-web/commit/75eb130344649444cfd50751c79bfe9069243838) cùng thay đổi N5 local. [Registry](../../packages/contracts/registry/modules.mjs) nạp đủ 49 operation từ [Catalog N2](../../packages/contracts/schemas/catalog.metadata.js). [Kiểm kê](../evidence/w2-n5-registry.json) tăng từ 50 lên 99 operation có metadata, gồm Core 95, Payment 3, Notification 1. Không còn operation dùng nguyên baseline. Vẫn giữ baseline cho tài liệu và ví dụ dùng chung.

- Node 24.21.0, Windows. `npm run contracts:generate`, `npm run contracts:check` và hai lệnh tương ứng với `-- --catalog-preview` khớp ba spec. `node packages/contracts/registry/inventory.mjs` đạt 99/99. So với main, đúng 49 operation Core thay đổi, tập phương thức và đường dẫn giữ nguyên. Payment và Notification không đổi.
- `npm run contracts:lint` còn ba cảnh báo localhost. Generator chỉ loại Pagination, Showtime và ShowtimeDetail khi hết tham chiếu. `npm run test:mock` đạt 807 ví dụ qua 847 yêu cầu HTTP. Vitest tại `packages/contracts/test` đạt 92/92.
- **Lịch sử trước #98, đã xử lý ở [mốc sau tích hợp](#n5-registry-after-98).** Chạy lại [bộ Node bên dưới](#n5-catalog-registry-2612) đạt 89/92. Cả ba [ca HTTP Showtimes](#n5-showtimes-contract-2612) trả đúng mã 201/200/200 nhưng thiếu `data.auditoriumName`. Khi nạp riêng mã Showtimes từ [645bc65](https://github.com/DucPham-it/cinema-order-web/commit/645bc653ebcac2f590c9c4ee7808979af53f5054) trong tiến trình thử, đạt 92/92. Ba ca dùng router và service thật với repository giả lập. Kết quả ghép thử không thay thế kiểm tra PostgreSQL hoặc CI trên bản đã tích hợp.

<a id="n5-catalog-registry-2612"></a>
#### W2-N5-AC05 · Tích hợp Catalog ngày 26/12/2026

N5 đăng ký trực tiếp [49 operation Catalog của N2](../../packages/contracts/schemas/catalog.metadata.js) từ [#60](https://github.com/DucPham-it/cinema-order-web/pull/60) trong registry mặc định. Trên nền `a83a8c1`, số operation dùng metadata tăng từ 38 lên 87 (Core 83, Payment 3, Notification 1). Không còn operation dùng nguyên baseline. Generator vẫn dùng baseline cho ví dụ và tài liệu dùng chung.

Kiểm tra local trên Windows, Node 22.24.0, nhánh `fix/w3-n5-catalog-registry`.

- `node packages/contracts/registry/inventory.mjs` khớp snapshot. `npm run contracts:generate` và `npm run contracts:check` đạt cả ba spec OpenAPI 3.1. Preview Catalog khớp bản mặc định. Chỉ 49 operation Core thay đổi. Generator loại bỏ hai schema Pagination và Showtime do không còn tham chiếu.
- `npm run contracts:lint` không có lỗi, còn ba cảnh báo URL localhost. [Regression test](../../test/contracts.test.js) phát hiện mất metadata GET /movies dù đường dẫn vẫn tồn tại, đăng ký trùng, drift từng spec và lỗi tham chiếu schema. Trước khi tích hợp, kiểm tra số operation còn dùng baseline thất bại với 49 thay vì 0.
- `node --test test/contracts.test.js test/n5-readiness.test.js test/booking-adapter.test.js test/mock-*.test.js test/n5-release.test.js test/secret-hygiene.test.js test/payment-event-adapter.test.js test/ticket-assertions.test.js` đạt 83/86 sau khi thêm ba ca HTTP bên dưới. Cả 83 ca cũ vẫn đạt. `npx vitest run --no-file-parallelism packages/contracts/test` đạt 90/90.
- `npm run test:mock` đạt 718 ví dụ phản hồi qua 758 yêu cầu HTTP, gồm PATCH/CORS preflight. Kiểm tra hợp đồng giữ đầu vào check-in 8–64 ký tự, ví dụ chữ thường, dấu gạch và khoảng trắng, lỗi 422/404/409/429 và định dạng QR chuẩn 8 ký tự của Ticket/Notification.

<a id="n5-showtimes-contract-2612"></a>
#### W2-N5-AC05 và W3-N5-AC02 · Phản hồi Showtimes ngày 26/12/2026

**Trên nền a83a8c1, chưa chốt AC05.** Registry đã nhận đủ 87 operation nhưng ba phản hồi HTTP thiếu `data.auditoriumName` theo [spec Core](../../contracts/openapi.core.json). [Metadata Catalog của N2](../../packages/contracts/schemas/catalog.metadata.js) yêu cầu tên phòng và bổ sung trường này vào ví dụ. Vì vậy mock đạt dù phản hồi của service thiếu trường.

| Phép thử | HTTP mong đợi và nhận được | Schema trên `a83a8c1` | Ghép thử `645bc65` |
|---|---|---|---|
| `POST /operations/showtimes` | 201 | Thiếu `data.auditoriumName` | Đúng phòng được tạo suất |
| `PUT /operations/showtimes/{showtimeId}` | 200 | Thiếu `data.auditoriumName` | Đúng phòng đích sau khi đổi |
| `PUT /operations/showtimes/{showtimeId}/status` | 200 | Thiếu `data.auditoriumName` | Giữ đúng phòng khi mở bán |

Chạy `node --test --test-name-pattern="Showtimes HTTP contract" test/contracts.test.js` từ thư mục gốc. [Kiểm thử N5](../../test/contracts.test.js) dùng Supertest gọi [router](../../services/api/src/modules/showtimes/routes.js) và [service](../../services/api/src/modules/showtimes/service.js) với phiên Admin và repository giả lập. Ajv kiểm tra toàn bộ JSON trả về theo schema của từng mã HTTP. Không dùng DB hay dịch vụ cloud. Lệnh trả mã 1 khi còn sai lệch.

**Kiểm tra tách biệt ngày 26/12/2026.** Dùng bản sao [commit N2 645bc65](https://github.com/DucPham-it/cinema-order-web/commit/645bc653ebcac2f590c9c4ee7808979af53f5054) cùng thay đổi N5 chưa commit. Fixture `getAuditorium` trả tên theo ID, phân biệt phòng hiện tại với phòng đích. Cùng ba ca kiểm tra mã HTTP, schema, ID phòng, tên phòng và trạng thái đạt 3/3 trên bản ghép, còn thiếu tên ở cả ba trên nền cũ. Đối chứng tráo tên hai phòng trong bộ nhớ khiến cả ba ca thất bại.

Trên bản ghép, Node đạt 86/86, Vitest contracts đạt 90/90, ba spec khớp, Redocly còn ba cảnh báo và mock đạt 758 yêu cầu HTTP. Chạy riêng hai bộ test N2 `services/api/test/n2-regressions.test.js` và `services/api/test/week3-n2.postgres.test.js` với PostgreSQL 17.12 tạm đạt tổng cộng 20/20. Xem [kết quả sau tích hợp và CI](#n5-registry-after-98).

<a id="n5-w2-2512"></a>
#### Đối chiếu W2-N5 ngày 25/12/2026

Rà lại 20 tiêu chí trên [main 844e37b](https://github.com/DucPham-it/cinema-order-web/commit/844e37b20e47c4cf2cde5e3588537fbfc4b95681). Giữ phạm vi và kết quả lịch sử trong bảng. AC03 và AC05 còn một phần. Lần kiểm tra local này dùng Windows và Node 24.21.0, khác Node 22 của dự án.

- **AC01, AC02, AC04.** Đối chiếu [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51738918012) với các mốc mock và CI trong bảng. Sau khi cài phụ thuộc ở gốc và `apps/web`, lệnh `node --test test/n5-*.test.js test/contracts.test.js test/secret-hygiene.test.js` đạt 105/105. Giữ số liệu mock và coverage theo lần chạy gốc.
- **AC04 · [#48](https://github.com/DucPham-it/cinema-order-web/pull/48).** Tách fixture Playwright và Git index, kiểm tra artifact và cập nhật minh chứng hồi quy. Head [333ca4d](https://github.com/DucPham-it/cinema-order-web/commit/333ca4d2bd2506c4d1ba2f4bc2d14080bde41873) đạt [3 job GitHub Actions](https://github.com/DucPham-it/cinema-order-web/actions/runs/51070843955) và 2 kiểm tra Vercel. Merge lúc 20:23:08 ngày 23/12/2026 (UTC+7).
- **AC06–AC09.** Build frontend thành công. Vitest frontend đạt 238/238 trên 9 file. [Bốn nhóm Compose](#n5-db-clean) trên DB test bổ sung minh chứng cho runner và hạ tầng.
- **AC10–AC14.** Playwright mock trên Edge với `n5-forms.spec.js`, `n5-responsive.spec.js` và `seatmap.spec.js` đạt 39/39 không retry. Phạm vi gồm tài khoản, soát vé, Catalog, SeatMap và điều hướng 360/768/1280 px.
- **AC15–AC19.** Đối chiếu [SeatMap RTL](../../apps/web/src/features/seatmap/page.test.jsx) và [Playwright](../../tests/e2e/seatmap.spec.js) về polling, tối đa tám ghế, lỗi ghế lẻ, hạn giữ ghế và lựa chọn đã xác nhận sau lỗi PATCH. Các ca RTL nằm trong tổng Vitest ở trên.
- **AC20.** N5 đã duyệt sau sửa [N1 #38 tại c517617](https://github.com/DucPham-it/cinema-order-web/pull/38#pullrequestreview-6427811094) và [N4 #43 tại 00e2903](https://github.com/DucPham-it/cinema-order-web/pull/43#pullrequestreview-6480603221).

<a id="n5-w2-cloud-2512"></a>
##### AC03 · Bằng chứng local và phần cần kiểm tra trên cloud

- [#52 · e217dc8](https://github.com/DucPham-it/cinema-order-web/pull/52) bổ sung kiểm tra cấu hình DB và [minh chứng Compose](../evidence/w3-n5-db-compose.json) trên SHA `ab226bf`. Auth Staff 2/2, Auth Customer 3/3, Operations 2/2 và Booking 10/10 dùng DB test tạm.
- [#58 · 92c4a84](https://github.com/DucPham-it/cinema-order-web/pull/58) khôi phục liên kết minh chứng AC21–23 và kiểm thử hồi quy. [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) bổ sung kiểm tra dữ liệu Compose và cấu hình origin cloud. Các PR này xác minh công cụ và bằng chứng local.
- Sau build, `npm run check:secrets` đạt trên các mẫu được quét trong source và bundle. Ba URL DB và các origin dịch vụ kiểm tra offline đang dùng môi trường local/Compose. Hai rewrite API và share trong [Vercel](../../apps/web/vercel.json) còn dùng URL mẫu. Chưa có đủ hồ sơ để kiểm tra [TLS và phân quyền trên Supabase](../evidence/release.md#n5-supabase-runtime).
- **Điều kiện chốt.** Theo [runbook](../runbooks/n5-cloud-readiness.md), đối chiếu project ref độc lập, kiểm tra ba profile DB với TLS verify-full, phối hợp N2 xác minh role/schema. Kiểm tra cấu hình từng dịch vụ, rewrite HTTPS và quyền riêng tư của inbox demo. Chỉ ghi SHA, thời điểm và kết quả đã ẩn thông tin nhạy cảm. Lượt này không kết nối DB hoặc triển khai cloud.

<a id="n5-w2-registry-2512"></a>
##### AC05 · Đối chiếu registry chính thức và preview Catalog

- **Chính thức.** [Registry trên main](../evidence/w2-n5-registry.json) có 36/85 operation dùng metadata, 49 còn dùng baseline. `npm run contracts:check` khớp ba spec đã commit. `npm run contracts:lint` đạt với ba cảnh báo `no-server-example.com`.
- **Preview tách biệt.** Với [generator N5 ce05f65](https://github.com/DucPham-it/cinema-order-web/commit/ce05f652f3165fcb5e09c41f1b9954d3edd41f88) và hai file Catalog từ [N2 #60 tại f7ec2f2](https://github.com/DucPham-it/cinema-order-web/commit/f7ec2f221b771939488b53a234589043752afe53), tám module cung cấp 85/85 operation gồm Core 81, Payment 3, Notification 1. Ba spec khớp bản preview vừa sinh, Redocly còn ba cảnh báo cùng loại. Đổi riêng `info.title` của Core trong bản thử khiến kiểm tra dừng với mã 1 và `SPEC DRIFT: core`. Khôi phục file rồi chạy lại đạt.
- **Khác biệt với main.** Payment và Notification tương đương khi so sánh JSON. Core giữ nguyên 81 cặp phương thức/đường dẫn và các `operationId`. Có thay đổi ở `components` và 49 operation có `responses` khác, trong đó 35 thay đổi `parameters` và 17 thay đổi `requestBody`. Các nhóm có thể trùng nhau. Kết quả preview chưa xác nhận tương thích nghiệp vụ.
- **Điều kiện chốt.** Sau khi metadata N2 được merge, tích hợp Catalog vào registry chính thức, rà khác biệt schema với N2, sinh lại spec và inventory, chạy kiểm tra contract, drift, lint và lưu CI đúng SHA. Kiểm lại tổng operation nếu các module khác thay đổi trước khi tích hợp.

###### Tái lập AC05 trong thư mục tạm

**Không chạy trực tiếp trên main tại `844e37b`.** Generator ở SHA này bỏ qua `--catalog-preview`. Lệnh kiểm tra có thể trả mã 0 với 7 module dù vẫn dùng baseline. Khi thiếu `--check`, generator cũ còn ghi vào thư mục spec chính thức.

Chạy từ gốc repo bằng PowerShell 7.3+ với Git, tar và npm. Nếu thiếu commit, chạy `git fetch --no-tags origin refs/heads/test/w3-n5-catalog-acceptance refs/pull/60/head` trước. Dùng đúng hai SHA dưới đây. Giải nén N5 trước để lấy cả lockfile, sau đó bổ sung đúng hai file N2. Lệnh cài dependencies ngay trong thư mục tạm và chỉ chấp nhận kết quả 85/85, 3 spec khớp và 8 module.

```powershell
$n5 = 'ce05f652f3165fcb5e09c41f1b9954d3edd41f88'
$n2 = 'f7ec2f221b771939488b53a234589043752afe53'
$tmp = [System.IO.Directory]::CreateTempSubdirectory('n5-ac05-').FullName
Write-Output $tmp
git archive -o "$tmp/n5.tar" $n5
if ($LASTEXITCODE) { throw 'Thiếu nguồn N5' }
git archive -o "$tmp/n2.tar" $n2 packages/contracts/schemas/catalog.js packages/contracts/schemas/catalog.metadata.js
if ($LASTEXITCODE) { throw 'Thiếu nguồn N2' }
Push-Location -LiteralPath $tmp -ErrorAction Stop
try {
  foreach ($source in 'n5.tar', 'n2.tar') {
    tar -xf $source
    if ($LASTEXITCODE) { throw "Không giải nén được $source" }
  }
  npm ci --no-audit --no-fund
  if ($LASTEXITCODE) { throw 'Không cài được dependencies' }
  $gen = 'packages/contracts/scripts/generate-openapi.mjs'
  node $gen --catalog-preview
  if ($LASTEXITCODE) { throw 'Không sinh được preview' }
  $result = node $gen --catalog-preview --check
  if ($LASTEXITCODE -or $result -cne 'Catalog preview: 85/85 operations with metadata. OpenAPI: 3 specs match; 8 owner modules registered.') {
    throw 'Sai phạm vi preview hoặc spec bị lệch'
  }
  Write-Output $result
  $out = 'packages/contracts/dist/catalog-preview'
  npm run contracts:lint -- "$out/openapi.core.json" "$out/openapi.payment.json" "$out/openapi.notification.json"
  if ($LASTEXITCODE) { throw 'Redocly thất bại' }
} finally {
  Pop-Location
}
```

Đối chiếu file trong `packages/contracts/dist/catalog-preview/` của thư mục tạm được in ra với `contracts/` tại `844e37b`. Nếu kiểm tra drift, chỉ sửa bản preview trong thư mục tạm. Sau khi xác nhận mã 1, sinh lại preview rồi kiểm tra lại trước khi dùng kết quả.

<a id="n5-w2-2212"></a>
#### Đối chiếu W2-N5 ngày 22/12/2026

**AC01, AC03, AC04 và AC20**

- Sau [góp ý N1](https://github.com/DucPham-it/cinema-order-web/pull/45#pullrequestreview-6441975543), [99b723b](https://github.com/DucPham-it/cinema-order-web/commit/99b723b) bổ sung kiểm tra `DEMO_SEED_PASSWORD` cho hai scanner. Sau [lần audit lỗi](https://github.com/DucPham-it/cinema-order-web/actions/runs/50929153367), [b96d636](https://github.com/DucPham-it/cinema-order-web/commit/b96d636) cập nhật jsdom và parse5. Xem [CI đạt](https://github.com/DucPham-it/cinema-order-web/actions/runs/50935851547), [phản hồi N5](https://github.com/DucPham-it/cinema-order-web/pull/45#issuecomment-7932680434), [N1 duyệt](https://github.com/DucPham-it/cinema-order-web/pull/45#pullrequestreview-6451396817) và [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/50948614330) sau khi [#45](https://github.com/DucPham-it/cinema-order-web/pull/45) merge tại `c7185da`.
- [#46](https://github.com/DucPham-it/cinema-order-web/pull/46) gồm [22e08e1](https://github.com/DucPham-it/cinema-order-web/commit/22e08e1) kiểm Swagger, vòng đời Compose và fixture GitHub Actions cùng [9962f44](https://github.com/DucPham-it/cinema-order-web/commit/9962f44) đồng bộ #45. [N1 đã duyệt](https://github.com/DucPham-it/cinema-order-web/pull/46#pullrequestreview-6451782027). Sau [góp ý N2](https://github.com/DucPham-it/cinema-order-web/pull/46#pullrequestreview-6452350996), [f6e9a73](https://github.com/DucPham-it/cinema-order-web/commit/f6e9a73) khóa thao tác Compose theo project và kiểm tra loại script Swagger. Xem [phản hồi N5](https://github.com/DucPham-it/cinema-order-web/pull/46#issuecomment-7948537165). [CI #46](https://github.com/DucPham-it/cinema-order-web/actions/runs/51039152265) đạt 3/3 job, [coverage API](https://github.com/DucPham-it/cinema-order-web/actions/runs/51039152265/artifacts/17538088735) 2.100/2.478 dòng (84,74%). Xem [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/51039152265/artifacts/17539601089) và [benchmark N2](https://github.com/DucPham-it/cinema-order-web/actions/runs/51039152265/artifacts/17538302406).
- Trên `chore/w2-n5-evidence-integrity`, nền local `5643962` ghép `f6e9a73` với [main sau #38](https://github.com/DucPham-it/cinema-order-web/commit/509735a). [verify:w2](../evidence/w2-n5-checks.json) đạt 9/9 bước trên Node 22, Edge và PostgreSQL 17 tạm với 5 biến DB test. Có 777 Vitest backend, 128 RTL và 60 Playwright mock đạt. [Coverage local](../evidence/w2-n5-api-coverage.json) đạt 2101/2478 dòng (84,78%). Cả hai báo cáo có cùng `runId`, `baseSha`, `branch` và `dirty=true`. Kết quả local bao gồm phần đang sửa, tách riêng với CI #46.
- [Test Git](../../test/n5-coverage.test.js) kiểm tra checkout sạch và thay đổi chưa theo dõi, đã stage hoặc chưa stage. Repo tạm có index và cấu hình riêng. Test xác nhận index ngoài không đổi khi truyền biến Git của repo khác. [Test Playwright](../../test/n5-readiness.test.js) chạy mock hai lần, thử chuyển hướng HTML và JSON, kiểm tra lại dữ liệu Compose, benchmark và báo cáo ngoài. Lượt mock trong `verify:w2` cũng bỏ qua biến chuyển hướng báo cáo. Bộ kiểm tra riêng đạt 86 test Node và 11 test Python.

**AC05, AC08 và AC09**

- Chạy lại [hai stack tách biệt](../../tests/e2e/README.md#running-all-compose-suites) trên nền `5643962` với `dirty=true`. [Operations](../evidence/n5-compose/operations.json) đạt 2/2 và [Booking](../evidence/n5-compose/booking.json) đạt 10/10. Cả hai lượt đều đạt kiểm tra health, không có ca bỏ qua, flaky hoặc retry. Hai bản tóm tắt giữ nguyên sau khi chạy mock.
- Ở lần kiểm tra trước trên stack Booking tại `9962f44`, [smoke HTTP](../../scripts/cloud-smoke.mjs) nhận 16/16 phản hồi 200, gồm Swagger Core và Payment. Bộ kiểm tra ánh xạ origin sang dịch vụ local và thay origin trong trang chia sẻ để mô phỏng URL web. Chưa xác minh triển khai cloud, [Supabase](../evidence/release.md#n5-supabase-runtime) hoặc secret cloud.
- Registry có 36/85 operation. Chờ metadata N2 cho 9 Catalog, 5 Operations và 35 Admin. Compose demo mặc định còn chờ runner N2 và seed N4. Xem [runbook](../runbooks/n5-cloud-readiness.md) và [lịch sử review chéo](#n5-w2-2112).

<a id="n5-w2-2112"></a>
#### Đối chiếu W2-N5 ngày 21/12/2026

[Main sau #41](https://github.com/DucPham-it/cinema-order-web/actions/runs/50645448971) tại `49cc221` đã đạt CI. Sau [N2 approve](https://github.com/DucPham-it/cinema-order-web/pull/44#pullrequestreview-6436265523) tại `2777563`, [#44](https://github.com/DucPham-it/cinema-order-web/pull/44) đã merge thành [`2c14fd0`](https://github.com/DucPham-it/cinema-order-web/commit/2c14fd019afc5042703475a89bf4befc5cc13e68). [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/50816327949) đạt.

[#45](https://github.com/DucPham-it/cinema-order-web/pull/45) tại [`6035d2f`](https://github.com/DucPham-it/cinema-order-web/commit/6035d2f62a8a9c85623fcd2b5c764e9877342881) đã yêu cầu N1–N4 review. [CI #45](https://github.com/DucPham-it/cinema-order-web/actions/runs/50816393477) đạt 3/3 job và cả hai kiểm tra Vercel đều đạt. [Coverage API](https://github.com/DucPham-it/cinema-order-web/actions/runs/50816393477/artifacts/17444366658) đạt 2.098/2.478 dòng (84,66%). Có thể tải [benchmark N2](https://github.com/DucPham-it/cinema-order-web/actions/runs/50816393477/artifacts/17445030375), [kết quả frontend](https://github.com/DucPham-it/cinema-order-web/actions/runs/50816393477/artifacts/17443574256) và [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/50816393477/artifacts/17445190096) trong thời hạn lưu của Actions.

**AC03, AC04 và AC05**

- [GitHub Actions #44 tại `2777563`](https://github.com/DucPham-it/cinema-order-web/actions/runs/50724436726) đạt 3/3 job. Cùng Vercel và Vercel Preview Comments, PR có 5/5 kiểm tra thành công. Log ghi nhận 747 Vitest backend, 122 RTL, 53 Playwright mock, 16 test readiness và 9 test scanner Python. [Coverage API](https://github.com/DucPham-it/cinema-order-web/actions/runs/50724436726/artifacts/17405504582) đạt 2.098/2.478 dòng (84,66%), vượt ngưỡng 60%. [Benchmark N2](https://github.com/DucPham-it/cinema-order-web/actions/runs/50724436726/artifacts/17405657571) trên DB test ghi nhận p95 danh sách suất và sơ đồ ghế lần lượt 78,818 và 14,915 ms khi khởi động nguội, 5,501 và 4,444 ms sau làm nóng. N2 kết luận hiệu năng. Có thể tải [artifact trình duyệt](https://github.com/DucPham-it/cinema-order-web/actions/runs/50724436726/artifacts/17406210167) trong thời hạn lưu của Actions.
- [N1 góp ý](https://github.com/DucPham-it/cinema-order-web/pull/44#pullrequestreview-6433500464) tại `8565c43`. Bản `8371aee` bỏ snippet vẫn lỗi. [`9564daf`](https://github.com/DucPham-it/cinema-order-web/actions/runs/50708773616) tắt nhúng Git diff, [`5b6ef88`](https://github.com/DucPham-it/cinema-order-web/actions/runs/50718920149) bổ sung scanner. [N2 yêu cầu sửa](https://github.com/DucPham-it/cinema-order-web/pull/44#pullrequestreview-6434244595) tại `9564daf`. Bản `2777563` kiểm tra cổng và file CA. Sau [phản hồi N5](https://github.com/DucPham-it/cinema-order-web/pull/44#issuecomment-7901079837), [N1 approve](https://github.com/DucPham-it/cinema-order-web/pull/44#pullrequestreview-6434689821) tại `2777563`. N2 đã xác nhận lại như ghi ở trên.
- [Runbook](../runbooks/n5-cloud-readiness.md) hướng dẫn xác minh cloud. Trên nhánh local từ `2777563`, Blueprint đạt kiểm tra tĩnh. Dùng PostgreSQL 17 tạm, chạy migration test của N2 và lần lượt `SET ROLE` cho Core, Payment và Notification. Cả ba lần đọc [ma trận quyền](../../database/verify-w3-roles.sql) đạt. Chưa xác minh TLS, đăng nhập từng role, secret cloud, proxy và mail thật. Hai rewrite Vercel còn địa chỉ mẫu.
- [Registry](../evidence/w2-n5-registry.json) vẫn có Core 32/81, Payment 3/3, Notification 1/1. Cả ba spec khớp generator. Chờ [N2](#w2-n2-evidence) bàn giao metadata của 9 Catalog, 5 Operations và 35 Admin.

**AC08 và AC09**

- Từ worktree sạch `6035d2f`, Node 22.24.0 và Edge, chạy [hai nhóm riêng](../../tests/e2e/README.md#running-all-compose-suites) bằng `node scripts/w2-compose.mjs` rồi `node scripts/w2-compose-check.mjs operations` hoặc `booking`. Dùng `database/migrate-w3.mjs` rồi `database/seed-w3.mjs` với mật khẩu tạm. Hạ project test và tạo lại DB tmpfs cùng Core giữa hai lượt. [Operations](https://github.com/DucPham-it/cinema-order-web/blob/9962f44e7847d90f5a8b08631b37470e92e206f1/docs/evidence/n5-compose/operations.json) đạt 2/2 và [Booking](https://github.com/DucPham-it/cinema-order-web/blob/9962f44e7847d90f5a8b08631b37470e92e206f1/docs/evidence/n5-compose/booking.json) đạt 10/10. Cả hai báo cáo có `dirty=false`, health đạt, không bỏ qua, flaky hoặc retry, đã quét bằng `python scripts/check-artifacts.py test-results/n5-compose`.
- Trên cả hai stack test `6035d2f`, ba endpoint `/health` và Catalog qua proxy SPA trả 200. Core và Payment trả 200 cho `/docs/` và `/openapi.json` (OpenAPI 3.1.0, lần lượt 55 và 3 đường dẫn). Notification trả 404 cho cả hai URL tài liệu. Đây là kiểm tra HTTP nội bộ, chưa xác minh URL công khai.
- Các ca sử dụng fixture Admin và Operations của [N2](#w2-n2-evidence), luồng thanh toán và hoàn tiền của [N1](#w2-n1-evidence), Booking/Tickets của [N3](#w2-n3-evidence) và Booking Flow của [N4](#w2-n4-evidence). N5 điều phối stack và kiểm tra SPA qua proxy. [Compose demo](../runbooks/n5-cloud-readiness.md#demo-compose) mới kiểm tra cấu hình local. Chờ runner demo N2 và seed chung Payment/Refund/Webhook với N4. Chưa nghiệm thu full stack bằng `docker compose up` mặc định.

**Kiểm tra local bổ sung sau `6035d2f`**

- Trên nhánh `chore/w2-n5-verification-closeout`, 78 test Node và 9 test Python đạt. [Test Playwright mô phỏng GitHub Actions](../../test/n5-readiness.test.js) dùng thư mục đầu ra riêng. File kiểm chứng trong `test-results` chung vẫn nguyên vẹn sau khi chạy. Ba spec khớp generator, Redocly còn 3 cảnh báo. [Test drift](../../test/contracts.test.js) kiểm tra thêm spec Notification bị sửa, JSON hỏng và file bị thiếu trong thư mục tạm.
- [Smoke HTTP](../../scripts/cloud-smoke.mjs) nhận 16 phản hồi 200 từ một stack Compose test riêng, gồm 6 lượt tải JavaScript Swagger của Core và Payment. Các fixture lỗi kiểm tra thiếu script, đường dẫn sai, response rỗng, mã thành công ngoài contract và thiếu phiên bản API. Bộ kiểm tra local chuyển các origin giả lập tới container và đổi origin localhost trong liên kết chia sẻ sang origin SPA giả lập trong bộ nhớ. Chưa xác minh TLS hoặc proxy cloud thật.
- [Test vòng đời demo](../../test/n5-deployment.test.js) dùng Docker giả lập để kiểm tra từ chối endpoint từ xa và nhãn không khớp. Trên Docker Desktop đã xác minh context local, cấu hình và danh sách container, mô phỏng hai lệnh thay đổi trạng thái `up` và `down`. Thử riêng lệnh khởi tạo trong container không nối mạng với runner giả cho thấy migration trả 19 thì seed không chạy, trả 0 thì seed chạy sau migration. Chưa chạy runner demo thật của N2.

**AC20 và minh chứng đóng góp**

- N5 review N1 và N4 theo [phân công](task-briefs/tuan-2.md#w2-n5). Xem [review #24, #38, #40](#n5-w2-2012) cho lỗi hold, đo bundle, retry logout và tích hợp Checkout. #24 có yêu cầu sửa của N5 tại `0fb50d8`, kết quả kiểm tra lại trên main được ghi riêng. Không tính [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) hoặc [#43](https://github.com/DucPham-it/cinema-order-web/pull/43) vào review tuần 2.
- Trên [#41](https://github.com/DucPham-it/cinema-order-web/pull/41), N4 [yêu cầu sửa](https://github.com/DucPham-it/cinema-order-web/pull/41#pullrequestreview-6430925170) đường dẫn Playwright tại `bec7125`. N5 [phản hồi](https://github.com/DucPham-it/cinema-order-web/pull/41#pullrequestreview-6431021405) kèm regression test và N4 [approve](https://github.com/DucPham-it/cinema-order-web/pull/41#pullrequestreview-6431034262) tại [`93828aa`](https://github.com/DucPham-it/cinema-order-web/commit/93828aae6a92301de4c98d4209b0a36714232b98).
- Khi demo, đối chiếu STT trong sheet Tasks trước khi ghi caption. Mã nội bộ AC12 ứng với soát vé và xóa kết quả cũ [`374837e`](https://github.com/DucPham-it/cinema-order-web/commit/374837e894262c43de6a6d8370956ac1be55424d) trên [#16](https://github.com/DucPham-it/cinema-order-web/pull/16). Trên [#28](https://github.com/DucPham-it/cinema-order-web/pull/28), AC18 dùng [`41ee442`](https://github.com/DucPham-it/cinema-order-web/commit/41ee4423db4e7632c7544367fdfb5e28e08e7e52) để minh họa đổi ghế giữ nguyên hạn và kiểm tra version. AC19 dùng [`0e83986`](https://github.com/DucPham-it/cinema-order-web/commit/0e8398600081cc433d75103c2fc6709f5abdd212) cho PATCH timeout, khóa Checkout và thử lại. Minh chứng bổ sung cho POST retry 429 giữ ghế và idempotency key là [`3c4d23f`](https://github.com/DucPham-it/cinema-order-web/commit/3c4d23f9e7a770c76b0bb684993e98d507e92bfd). AC08–09 ứng với hai nhóm Compose và bản sửa Playwright trên #41. Phân biệt màn hình mock với luồng API trên DB test.

<a id="n5-w2-2012"></a>
#### Đối chiếu W2-N5 ngày 20/12/2026

Nền [main `b263880`](https://github.com/DucPham-it/cinema-order-web/commit/b26388023a8f7a4954b52cfea01aa5701c682fc2) sau [#40](https://github.com/DucPham-it/cinema-order-web/pull/40). Còn thiếu [xác nhận Supabase](../evidence/release.md#n5-supabase-runtime) và metadata N2 cho 49 operation Core. Seed demo chung cần đối chiếu với N2 và N4.

**CI và kiểm thử local (AC02, AC04, AC05)**

- [CI main, lần 2](https://github.com/DucPham-it/cinema-order-web/actions/runs/50524990347/attempts/2) chạy với `W2_MIGRATE_SCRIPT=database/migrate-w3.mjs`, `W2_SEED_SCRIPT=database/seed-w3.mjs` và `W2_API_PERF=true`. Cả ba job thành công. [Job backend](https://github.com/DucPham-it/cinema-order-web/actions/runs/50524990347/job/156057825883) chạy migration, seed, 726 test Vitest và đo 2.098/2.478 dòng API (84,66%). [Artifact api-perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/50524990347/artifacts/17345660555) có p95 sau làm nóng 4,352 ms cho danh sách và 2,576 ms cho ghế. N2 phụ trách kết luận hiệu năng.
- Sau khi merge #40, [CI main #40](https://github.com/DucPham-it/cinema-order-web/actions/runs/50576124476) đạt 747 Vitest backend, 122 RTL, 53 Playwright mock và coverage API 84,66%. [Artifact api-perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/50576124476/artifacts/17345586288) ghi nhận p95 sau làm nóng 3,733 ms cho danh sách và 2,456 ms cho ghế.
- Trên nhánh chốt tuần từ `b263880` với Node 22.24.0, cài hai lockfile bằng `npm ci --offline --no-audit --no-fund`. Chạy `npm run verify:w2` trên PostgreSQL 17 tạm với 5 biến DB test và Edge. [Báo cáo](https://github.com/DucPham-it/cinema-order-web/blob/9962f44e7847d90f5a8b08631b37470e92e206f1/docs/evidence/w2-n5-checks.json) đạt 9/9, gồm build, quét secret, 122 RTL, 53 Playwright mock, drift 3 spec và Redocly với 3 cảnh báo. [Coverage local](https://github.com/DucPham-it/cinema-order-web/blob/9962f44e7847d90f5a8b08631b37470e92e206f1/docs/evidence/w2-n5-api-coverage.json) đạt 2.099/2.478 dòng. Benchmark local trên `238242d` có p95 danh sách 8,058 ms và ghế 9,268 ms.

**Compose và E2E (AC08, AC09)**

- Dựng [stack test](../../README.md#compose-test-riêng-của-n5) bằng `node scripts/w2-compose.mjs` với hai runner trên và mật khẩu seed tạm. Core, Payment và Notification trả HTTP 200 tại `/health`. SPA truy cập Catalog qua proxy. Mailpit chỉ mở trên loopback.
- Trong container API test, chạy [fixture N4](../../scripts/seed-booking-e2e-fixtures.mjs) với cùng mật khẩu seed và chuyển các biến xuất ra vào tiến trình Playwright. Với N2, dùng [fixture check-in](../evidence/w3-n2-local.md) tại rạp 1, đặt suất trước cách hiện tại 3 giờ và suất cần soát sau hiện tại 15 phút trên DB tạm. Dùng helper N1 dựng mã từ public code và chỉ truyền qua môi trường test.
- Trên `238242d`, `npm run test:e2e:compose` với toàn bộ fixture trên stack mới đạt **11/12**. Sáu ca Guest/Customer N4, ba ca thanh toán và hoàn tiền N1, Admin N2 và smoke N5 đạt. Operations nhận 404 đúng khi khác rạp, sau đó đăng nhập Staff trả 429 ở [bước chờ điều hướng](../../tests/e2e-compose/n2-operations.spec.js#L19). Core giới hạn [10 lần đăng nhập/IP trong 15 phút](../../services/api/src/middleware/http-security.js#L48).
- Sau khi khởi động lại riêng Core test và chờ healthy, chạy `npm run test:e2e:compose -- n2-operations.spec.js` với vé chưa soát đạt **1/1**, gồm 404 khác rạp, 201 lần đầu và 409 khi dùng lại. Khi tái lập, tách nhóm Operations sang stack test mới có fixture riêng hoặc chờ hết cửa sổ giới hạn. Giữ nguyên limiter và test của owner.
- Trên `b263880`, chạy [hai nhóm Playwright](../../tests/e2e/README.md#running-all-compose-suites) lần lượt với DB tmpfs và tiến trình Core mới cho từng nhóm. Admin và Operations đạt 2/2. Booking Flow, thanh toán, hoàn tiền và smoke đạt 10/10. Đã chạy lại bằng [runner N5](../../scripts/w2-compose-check.mjs) trên nhánh chốt tuần từ nền này. Cả 12 ca dùng API Compose, không có ca bỏ qua hoặc chạy lại. [Test điều phối](../../test/n5-compose.test.js) kiểm tra số ca từng file và từ chối báo cáo lỗi, thiếu ca hoặc retry.

**Supabase và giới hạn kiểm chứng (AC03, AC09)**

- Trên nền `238242d`, dùng DB phụ trống trong PostgreSQL 17 test, chạy hai lần liên tiếp cặp `database/migrate-w3.mjs` và `database/seed-w3.mjs`. Mỗi lần ghi nhận 5 migration, 7 user, 8 booking, 5 ticket và 3 payment. Kiểm tra quyền bằng `has_schema_privilege` và `has_table_privilege` cho thấy ba role NOLOGIN chỉ có USAGE trong schema tương ứng giữa ba schema ứng dụng. Core đọc 22 bảng nghiệp vụ, không đọc bảng lịch sử migration. Payment đọc 3 bảng và Notification đọc 1 bảng.
- Chưa có minh chứng cloud. Theo [runbook Supabase](../runbooks/deploy-free-and-email.md), N5 cần xác nhận project, [kết nối bảo mật và ba role](../evidence/release.md#n5-supabase-runtime) với N2, dùng quy trình migration/seed demo do N2 bàn giao và kiểm tra lại quyền bằng từng tài khoản dịch vụ. Chỉ lưu kết quả đã ẩn thông tin kết nối. Hai runner W3 ở trên giới hạn cho DB test, không dùng trực tiếp cho cloud.

**Review (AC20)**

- Lỗi hold cũ của [#24](https://github.com/DucPham-it/cinema-order-web/pull/24#pullrequestreview-6371590445) đã có [guard theo hold](../../apps/web/src/app/providers.jsx#L16). [Regression Playwright](../../tests/e2e/booking-flow.spec.js#L205) đạt trên main.
- N1 [#38 yêu cầu sửa](https://github.com/DucPham-it/cinema-order-web/pull/38#pullrequestreview-6422604907) tại `c4d6f04`, [phản hồi](https://github.com/DucPham-it/cinema-order-web/pull/38#pullrequestreview-6423776394) tại `6edb1a8`, [approve](https://github.com/DucPham-it/cinema-order-web/pull/38#pullrequestreview-6427811094) tại `c517617` sau khi kiểm tra retry logout hai tab. N4 [#40 approve](https://github.com/DucPham-it/cinema-order-web/pull/40#pullrequestreview-6427937142) tại `b34fcde` sau khi kiểm tra Checkout và webhook. Main `b263880` đã có #40. #38 chưa nằm trong bản kiểm tra này.

<a id="n5-w2-1912"></a>
#### Kiểm tra sau khi đồng bộ main ngày 19/12/2026

Kiểm tra lại [PR #39](https://github.com/DucPham-it/cinema-order-web/pull/39) trên nền `96d6384`, nhánh `feat/w2-n5-registry-evidence`. Kết quả dưới đây dùng thay đổi N5 chưa commit trên Node 22.24.0 và Edge tại local.

- **AC04.** PostgreSQL 17 tạm trên tmpfs, dùng migration và seed N2 cùng ba database riêng cho Payment. Lần kiểm tra lại dùng trực tiếp cổng loopback 55432. Test cấu hình DB sai xác nhận lệnh thoát với mã 1, thay kết quả PASS cũ bằng báo cáo lỗi và đánh dấu coverage không khả dụng. Khi không cấu hình hai runner, bước chuẩn bị vẫn cấp đủ ba URL của Payment và báo bỏ qua Core và Notification.
- **Kiểm thử.** [Báo cáo local](https://github.com/DucPham-it/cinema-order-web/blob/cf50a19/docs/evidence/w2-n5-checks.json) đạt 9/9 bước. Có 46 test Node, 726 Vitest backend, 12 test kiểm tra coverage và báo cáo, 117 RTL và 53 Playwright mock đạt. [Coverage API](https://github.com/DucPham-it/cinema-order-web/blob/cf50a19/docs/evidence/w2-n5-api-coverage.json) đạt 2.099/2.478 dòng (84,7%). Test outbox W3-N3-AC10/11 từng trượt ở lần chạy trước, sau đó đạt khi chạy riêng và chạy chung trên DB mới. Chưa xác định nguyên nhân.
- **AC02.** Sau [review của N1](https://github.com/DucPham-it/cinema-order-web/pull/39#pullrequestreview-6422735135), fixture đặt thời gian soát vé trước giờ chiếu 15 phút. [Test mock](../../test/mock-examples.test.js) kiểm tra biên ±30 phút, thời điểm kết thúc, trạng thái đơn và vé, lịch chiếu, vị trí ghế, liên kết giao dịch và hoàn tiền. Smoke gửi đủ 6 payload có tên cho mô phỏng và webhook. Kết quả chỉ xác minh fixture và HTTP mock.
- **AC05.** Sinh lại Core từ schema UUID mới của N3, giữ cách viết header công khai và dùng chung component Ticket cho các schema trùng khớp. Cả ba spec khớp generator.
- **AC05 Payment.** [Metadata N4](../../packages/contracts/schemas/payment.metadata.js) cung cấp 3 POST phía Payment và 1 POST webhook phía Core. Registry giữ đủ 2 ví dụ mô phỏng và 4 ví dụ webhook. [Regression test](../../test/contracts.test.js) xác minh sai lệch spec khi xóa đường dẫn refund, cấu hình xác thực và mã lỗi. [Test mock](../../test/mock-examples.test.js) phát hiện thiếu trường trong ví dụ thất bại. Trong Compose, `/openapi.json` của Core và Payment trả HTTP 200, `paths` và `components` khớp bản sinh. Hai dịch vụ dùng URL tương đối `/api/v1`, Core cũng thay mô tả khi phục vụ.
- **AC08 và AC09.** Compose smoke qua proxy đạt. Benchmark N2 sau kiểm thử backend cho p95 khi đã làm nóng là 10,931 ms với danh sách và 9,224 ms với ghế. Chưa xác minh trên GitHub với đủ biến hoặc trên cloud.

<a id="n5-w2-1812"></a>
#### Kết quả tích hợp ngày 18/12/2026

Nền `cc5accf` đã có [#28](https://github.com/DucPham-it/cinema-order-web/pull/28) và [#29](https://github.com/DucPham-it/cinema-order-web/pull/29). Nhánh `feat/w2-n5-registry-evidence` dựa trên `c35a97d` của #31. Các báo cáo ghi nhận thay đổi local chưa commit. Các báo cáo JSON bên dưới ghi lần chạy mới nhất. Mốc 16/12 mô tả lần chạy trước.

- **AC02 và AC05.** Dùng metadata Operations của N2 để sinh attendees, check-in và sales. Ví dụ check-in dùng mã `k7m9 - q3xa` liên kết đúng vé `K7M9Q3XA` của Booking lookup. Kiểm thử âm phát hiện sai ID vé và mất ví dụ lỗi 422. Không sửa schema do N2 hoặc N3 sở hữu.
- **AC03, AC08 và AC09.** Cài theo hai lockfile bằng `npm ci --offline --no-audit --no-fund` ở thư mục gốc và `apps/web` trên bản sao không có node_modules ban đầu. Chạy [Compose test](../../README.md#compose-test-riêng-của-n5) với hai runner N2, kiểm tra `/health` bên trong từng container và chạy `npm run test:e2e:compose -- smoke.spec.js` qua Edge. Chỉ SPA và Mailpit mở cổng loopback. Quét secret trên mã và bundle đạt. Chưa kiểm tra [Supabase](../evidence/release.md#n5-supabase-runtime) và cloud.
- **AC04 local.** PostgreSQL 17 tách biệt tại loopback cổng 55432, DB `cinema_w2_test` trên tmpfs. Đặt `CI=true`, hai biến runner, `W2_API_PERF=true`. Chạy `node scripts/ci-postgres.mjs`, cấp hai URL test cho Core và Notification sau khi seed thành công, rồi chạy `npm run verify:w2` bằng Node 22.24.0 và Edge. Kết quả local ngày 18/12 trên nền `cc5accf` gồm 34 test Node, 603 Vitest backend, 9 kiểm tra coverage và báo cáo, 91 RTL và 42 Playwright mock đạt. Coverage đạt 1.857/2.321 dòng (80%) trên 43 file. Hai báo cáo gốc chỉ lưu local. Xem [lần kiểm tra ngày 20/12](#n5-w2-2012) để đối chiếu kết quả mới.
- **Kiểm tra tính nhất quán AC03/AC04.** Bản sao của nhánh tích hợp trên `cc5accf` không cấp URL DB đạt 9/9 bước, 537 Vitest đạt, 66 bỏ qua, 1.468/2.321 dòng (63,24%). Hai JSON dùng cùng `runId` cho từng lần chạy. Khi mô phỏng lỗi thu thập coverage, cả hai bỏ số cũ và tiến trình trả lỗi. Kiểm tra dữ liệu giả trong stdout, stderr và lỗi tiến trình cho thấy báo cáo chỉ lưu chỉ số và trạng thái. Báo cáo đính kèm là lần chạy có DB.
- **Benchmark local.** `node scripts/ci-api-perf.mjs` chạy fixture và script N2 sau backend test, xuất `test-results/api-perf/results.json`. Trên nền `cc5accf`, p95 warm list đạt 7,483 ms và seats 7,04 ms. Lần chạy lại trên nhánh mới từ `c35a97d` trong lúc chạy Playwright ghi nhận list 19,718 ms và seats 17,047 ms. Hai lần chạy có tải máy khác nhau. N2 phụ trách nghiệm thu hiệu năng chính thức.
- **GitHub.** [CI #31](https://github.com/DucPham-it/cinema-order-web/actions/runs/50196766896) tại `c35a97d` chạy 537 Vitest, bỏ qua 46 Auth, 8 Operations và 12 Notification. Ba biến runner và benchmark chưa được cấp trong lần chạy này. [Verify main](https://github.com/DucPham-it/cinema-order-web/actions/runs/50015909112) đã đạt sau khi merge #28.
- **AC20.** Sau [yêu cầu sửa #32](https://github.com/DucPham-it/cinema-order-web/pull/32#pullrequestreview-6371215580), N5 đã approve [#32](https://github.com/DucPham-it/cinema-order-web/pull/32#pullrequestreview-6383553351). Vẫn chờ phản hồi [review #24](https://github.com/DucPham-it/cinema-order-web/pull/24#pullrequestreview-6371590445) tại `0fb50d8` về response cũ xóa hold mới.
- **Tham chiếu tuần 3.** [#33](https://github.com/DucPham-it/cinema-order-web/pull/33#pullrequestreview-6383602102) tại `2d5bc25` và [phản hồi](https://github.com/DucPham-it/cinema-order-web/pull/33#issuecomment-7828383453) tại `1092013` xác nhận test outbox. Đã approve [#34](https://github.com/DucPham-it/cinema-order-web/pull/34#pullrequestreview-6403830167) tại `28a80b6` và [#35](https://github.com/DucPham-it/cinema-order-web/pull/35#pullrequestreview-6403829859) tại `1c7d6ef` theo phạm vi tích hợp. Chưa ghép các PR này vào lần chạy local trên.

<a id="n5-w2-1612"></a>
#### Tích hợp và rà soát ngày 16/12/2026

12 AC đạt local/mock, 7 AC đang làm hoặc một phần, AC20 chờ kiểm tra lại sau phản hồi của N1 và N4. Hai PR N5 chưa merge. Mỗi PR có 8/8 check thành công tại thời điểm kiểm tra, gồm kiểm tra push, PR và Vercel.

- [CI #28](https://github.com/DucPham-it/cinema-order-web/actions/runs/49756727793) tại [3c4d23f](https://github.com/DucPham-it/cinema-order-web/commit/3c4d23f9e7a770c76b0bb684993e98d507e92bfd) và [phản hồi SeatMap](https://github.com/DucPham-it/cinema-order-web/pull/28#issuecomment-7764599575).
- [CI #31](https://github.com/DucPham-it/cinema-order-web/actions/runs/49693184400) tại [289665d](https://github.com/DucPham-it/cinema-order-web/commit/289665d8cdd4cb46b3bcfcea611fe977f0904b1f) và [phản hồi Compose, kiểm tra bundle](https://github.com/DucPham-it/cinema-order-web/pull/31#issuecomment-7756102963).
- **AC05** — [Phản hồi N1](https://github.com/DucPham-it/cinema-order-web/pull/28#issuecomment-7770902324). Registry dùng `bookingTicketRoutes` do N3 bàn giao tại `8ad388c`. Đã kiểm 6 request body, 16 response thành công, các lỗi baseline và quyền truy cập. Ticket và Notification dùng mã chuẩn 8 ký tự, Ticket cho phép null theo schema. Check-in vẫn dùng baseline cho input thô 8–64 ký tự, gồm ví dụ chữ thường, dấu gạch và khoảng trắng, có 404/409/422/429. Chỉ Core thay đổi so với #31. Đây là kiểm tra spec và mock, chưa xác nhận route đã mount vào Core.
- Bản ghép local dùng main `aca4012` và phần N5 của hai SHA trên. Hợp nhất các dòng W2-N5 trong hai tài liệu nghiệm thu. Không đưa mã #24 hoặc #29 vào nhánh. Dùng Node 22.24.0 và Edge, cài theo hai lockfile rồi chạy `npm run verify:w2` với `PLAYWRIGHT_CHANNEL=msedge` và `CI=true`. Báo cáo ngày 16/12 ghi nhận 29 Node, 531 Vitest backend, 4 kiểm tra coverage, 91 frontend (41 SeatMap) và 42 Playwright mock đạt. Bỏ qua 58 test DB. API V8 ngày 16/12 đạt 1.407/2.205 dòng trên 37 file. Build, drift, lint, mock và quét bundle đạt. Chưa chạy lại Compose với DB thật.
- [Hướng dẫn Compose](../../README.md#compose-test-riêng-của-n5) ghi cách dùng chung mật khẩu seed, cấp mã vé kiểm thử và xử lý khi khởi tạo thất bại. [CI và coverage](../../README.md#ci-và-coverage-của-n5) ghi điều kiện bật benchmark. Chưa thay đổi biến GitHub hoặc cấu hình cloud.

**AC20 · N4**

[PR #24](https://github.com/DucPham-it/cinema-order-web/pull/24) tại [0fb50d8](https://github.com/DucPham-it/cinema-order-web/commit/0fb50d8). Thử trong bản sao riêng với các file thay đổi của #24 trong `apps/web` và `tests/e2e`, gồm lockfile có `qrcode`. Bốn route từ [booking-routes.js](https://github.com/DucPham-it/cinema-order-web/blob/0fb50d8/apps/web/src/features/checkout/booking-routes.js) dùng chung router, Session và Booking Context. [Checkout](https://github.com/DucPham-it/cinema-order-web/blob/0fb50d8/apps/web/src/features/checkout/checkout-page.jsx) kiểm tra hạn trước khi gửi, dùng `hold.id`, `hold.version` và header Guest. Lần thử bổ sung với #28 tại `3c4d23f` đạt 117 RTL và 16 Playwright mock, nhưng phát hiện lỗi ở ca riêng khi response booking A đến muộn và xóa hold B. Đã [yêu cầu N4 sửa](https://github.com/DucPham-it/cinema-order-web/pull/24#pullrequestreview-6371590445). Không kết luận về backend hoặc CI toàn PR.

- Lần thử trước với `41ee442`, `npm --prefix apps/web test` đạt 115/115, production build đạt. `npx playwright test booking-flow.spec.js seatmap.spec.js` đạt 15/15 mock. Luồng N4 dùng trang thử với hash router ở 360, 768, 1280 px, kiểm tra focus và Enter. SeatMap dùng Data Router chính ở 360 px. Chưa đánh giá WCAG toàn SPA.
- Kiểm tra bổ sung trên Data Router chính với API mock ở 360 px. Cho refresh trả 401 để giữ phiên Guest. Giữ A1, thêm A2, cho PATCH đầu trả 200 thiếu dữ liệu, kiểm tra ẩn link Checkout. Thử lại với version tăng một, giữ nguyên hạn. Dùng Enter vào Checkout và gửi liên hệ. POST đặt vé có đúng holdId, version mới và token Guest. Ca này chạy riêng ngoài 15 test trên.

**AC20 · N1**

- [PR #22](https://github.com/DucPham-it/cinema-order-web/pull/22) tại [75adf0a](https://github.com/DucPham-it/cinema-order-web/commit/75adf0a) đã merge. [Notification](https://github.com/DucPham-it/cinema-order-web/blob/75adf0a/services/notification/src/server.js) khôi phục job trước khi lắng nghe. Kiểm tra [Compose](../../docker-compose.w2-test.yml) cấp khóa công khai cho Notification và khóa riêng cho Core, cấu hình loopback, healthcheck từng dịch vụ. [Registry](../../packages/contracts/registry/modules.mjs) nạp metadata Notification cùng Auth và Users. #26 cập nhật issuer, #30 xử lý response của client Core. Các review này chỉ bao phủ phần thay đổi tương ứng. Còn cần startup với DB đích và smoke trước triển khai.
- [PR #23](https://github.com/DucPham-it/cinema-order-web/pull/23) tại [8649af9](https://github.com/DucPham-it/cinema-order-web/commit/8649af9) đã merge. `npx vitest run scripts/perf/web.test.mjs` đạt 18/18 và `node scripts/perf/web.mjs --help` hoạt động. N5 đã build SPA. [Nginx](../../apps/web/nginx.conf) chuyển tiếp `/api/v1/` và `/share/` tới Core, hỗ trợ tải lại route SPA. Để đo thật, cần xác minh origin Compose `http://localhost:4180` với Core SSR và manifest trùng fixture N2, rồi N1 chạy [hướng dẫn đo web](../../scripts/perf/web.README.md) một lượt khi không chạy E2E. Chưa có kết quả Lighthouse, CSR/SSR hoặc bundle trên origin thật.
- Đây là rà soát sau merge đối với #22 và #23. Không ghi nhận hai PR này là GitHub Review của N5. [Nhận xét #18](https://github.com/DucPham-it/cinema-order-web/pull/18#issuecomment-7669127864) và [#19](https://github.com/DucPham-it/cinema-order-web/pull/19#issuecomment-7669135136) là lịch sử phối hợp.

#### Các lần kiểm tra trước

**Ngày 14/12/2026** — 12 AC pass local/mock, 7 AC đang làm hoặc một phần, 1 AC chờ review N4. Kết quả local ngày đó trên Node 22.24.0 và Edge gồm 174 test đạt trên bản làm việc sau `09e6ebe` (51 Node, 17 Vitest API, 65 Vitest frontend và 41 Playwright mock). CI tại SHA trên chạy 142 test. [README frontend](../../apps/web/README.md). [Ảnh check-in](../evidence/w2-n5-checkin-mock-mobile.png). Audit mới nhất ghi nhận 0 lỗ hổng ở cả hai lockfile. Hai báo cáo audit ngày 10/12 là lịch sử trước khi đồng bộ main.

- [Catalog](../../tests/e2e/n5-catalog.spec.js) kiểm gợi ý bằng bàn phím, tên rạp, bộ lọc ngày/giờ Việt Nam và định dạng, kết quả rỗng, phân trang và tải lại URL. [Auth](../../tests/e2e/n5-states.spec.js) kiểm 6 form công khai ở 360/768/1280 px, focus và mô tả lỗi. Kiểm tra tương phản một số thành phần đăng nhập, chưa đánh giá WCAG toàn SPA.
- [SeatMap](../../apps/web/src/features/seatmap/page.test.jsx) thử lại cùng key và payload khi mất phản hồi, kể cả khi polling thấy ghế vừa chuyển sang held. Tách header Guest/Customer, loại ghế không còn trống, dừng PATCH với hold hết hạn hoặc xung đột phiên bản. [Playwright](../../tests/e2e/seatmap.spec.js) kiểm tọa độ từ 0 và màu ghế chọn. [Reducer](../../apps/web/src/app/providers.test.jsx) kiểm cập nhật, xóa và action lạ.
- [Playwright Compose](../../playwright.compose.config.js) tách khỏi mock. `docker compose -f docker-compose.w2-test.yml config --quiet` và hai [test kiểm tra môi trường](../../test/n5-compose.test.js) đạt. Playwright nhận diện một smoke test. Lần chạy mới dừng trước khi mở trình duyệt vì Docker chưa chạy. Chưa nghiệm thu full stack.
- [Review N5 trên #17](https://github.com/DucPham-it/cinema-order-web/pull/17#issuecomment-7673601674) tại `803d609` ghi nhận lỗi ID seed, genreIds và DTO. Thử ghép riêng với #16 tại `09e6ebe` đạt 67 test backend/tooling, coverage theo dòng 64,84%. Đây là kết quả bản ghép thử.

- [Check-in](../../tests/e2e/n5-forms.spec.js) trên Edge với mock xóa kết quả ngay khi đổi mã. Mã mới sai không phát sinh POST. [RTL](../../apps/web/src/features/auth/forms.test.jsx) kiểm tra thêm việc xóa lỗi cũ và hiển thị đúng ghế của vé tiếp theo.
- [Booking adapter](../../test/booking-adapter.test.js) giữ summary, description, tags, x-permissions và x-error-codes từ baseline nếu metadata thiếu hoặc trống. Mã lỗi được ghép theo HTTP status. Thử trên bản sao #19 tại `db546cc` và khi bỏ metadata tùy chọn, cả 13 route đều qua kiểm tra.
- [Review N3](https://github.com/DucPham-it/cinema-order-web/pull/16#pullrequestreview-6321049974) đã được xử lý local cho adapter và hạn giữ ghế. [Test Context](../../apps/web/src/app/providers.test.jsx) xác nhận xóa hold dù đã rời SeatMap, kiểm tra lại khi quay về tab, timer cũ không xóa hold mới. [Test SeatMap](../../apps/web/src/features/seatmap/page.test.jsx) xác nhận PATCH đến muộn không hồi sinh hold.

**Thử tích hợp riêng** — Bản sao #18 và #19 trên main `bb0604d` cho 16 operation N1 và 13 operation N3, gồm đủ 6 request body N3. Thử lại với OpenApiGeneratorV31, kiểm tra ví dụ và liên kết UUID đạt. Redocly còn 10 cảnh báo trên bản ghép thử (7 component chưa dùng và 3 localhost). Chưa đưa schema chưa merge vào registry chính thức.

- Session được khôi phục một lần ở root, kể cả trang công khai; SeatMap chờ xác định role trước khi cho giữ ghế. Test StrictMode và Staff mở URL trực tiếp.
- [Test hai tab dùng chung cookie](../../tests/e2e/n5-session.spec.js) trên Edge với API mock. Client xác minh ID qua GET /me trước khi dùng token mới. Khi khác tài khoản, tab A về đăng nhập, không gửi lại PUT /me/password. Tab B vẫn giữ phiên. [Test client](../../apps/web/src/api/client.test.js) kiểm tra thêm lỗi /me, ID thiếu, phiên khôi phục, request đồng thời và phản hồi đến muộn.
- Request cũ không retry hoặc trả dữ liệu sau đổi phiên; login/refresh/logout được tuần tự để response Set-Cookie cũ không ghi đè phiên mới. Có test concurrency và response đến muộn.
- SeatMap tách state theo suất, abort mutation khi rời trang và bỏ response sau logout/chuyển suất; PATCH vẫn giữ TTL/token và phục hồi lựa chọn cũ khi lỗi.
- Profile lưu thành công cập nhật cache, quay lại trang vẫn thấy dữ liệu mới.
- DB runner kiểm realpath/file Node, ép các DATABASE_URL theo dịch vụ về DB test và không in URL cấu hình sai. Test không kết nối DB.
- Secret check so sánh giá trị backend trong RAM với bundle HTML/JS/CSS/map và phát hiện biến VITE_ chứa secret; không in giá trị. Registry giữ đúng body example false/0.
- Lần kiểm tra Docker trước đó dùng project riêng. Nginx kiểm cấu hình và trả 200 tại /login khi thử riêng SPA. Backend chạy Node với UID 1000, nạp được bcrypt, pg và Knex. PostgreSQL 17.12 dùng tmpfs. Kiểm tra kết nối CI thành công, chưa có schema đích. Không chạy SQL starter. Các container thử nghiệm đã được dừng.

#### Bàn giao theo phạm vi N5 ngày 14/12/2026

- **N1** — [#20](https://github.com/DucPham-it/cinema-order-web/pull/20), [#21](https://github.com/DucPham-it/cinema-order-web/pull/21), [#22](https://github.com/DucPham-it/cinema-order-web/pull/22) và [#23](https://github.com/DucPham-it/cinema-order-web/pull/23) đã merge. Còn xác minh Notification startup với DB đích và evidence hiệu năng web của owner.
- **N2** — [#17](https://github.com/DucPham-it/cinema-order-web/pull/17) tại `15331a9` đã merge. Trong [Verify #25](https://github.com/DucPham-it/cinema-order-web/actions/runs/49298635401), `W2_MIGRATE_SCRIPT` và `W2_SEED_SCRIPT` đều trống. Chờ runner và seed chung, kiểm tra role, benchmark API và metadata Catalog/Operations. Không nạp SQL starter vào DB test.
- **N3** — [#19](https://github.com/DucPham-it/cinema-order-web/pull/19) tại `db546cc` đã merge. Đã thử adapter với metadata Booking/Tickets. DB thật và seed tích hợp còn chờ runner.
- **N4** — [#24](https://github.com/DucPham-it/cinema-order-web/pull/24) tại `0fb50d8` còn mở. Bản ghép tạm với nhánh N5 build đạt, 26 test RTL và 10 Playwright của N4 đạt ở các kích thước 360/768/1280 px. [Test router chính](../../tests/e2e/seatmap.spec.js) tại 360 px đi từ SeatMap đến Checkout bằng Enter, truy cập được trường Họ tên và không tràn ngang. [RTL SeatMap](../../apps/web/src/features/seatmap/page.test.jsx) kiểm giữ nguyên hold trong Context, ẩn liên kết khi đổi ghế, thiếu token Guest, thiếu route hoặc hết hạn. Router nhận 4 route từ manifest N4. Chưa thấy lỗi chặn trong phạm vi giao diện đã thử. [CI #24](https://github.com/DucPham-it/cinema-order-web/actions/runs/49259668492) vẫn lỗi coverage. Chờ cập nhật sau khi [#25](https://github.com/DucPham-it/cinema-order-web/pull/25) được merge.
- **Cloud và review** — Chưa kiểm tra [Supabase](../evidence/release.md#n5-supabase-runtime) hoặc deploy. Cần lưu link review GitHub theo AC20 cho N1 và N4. Các lần thử tích hợp trên máy chỉ là bằng chứng local.
- [Nhận xét #18](https://github.com/DucPham-it/cinema-order-web/pull/18#issuecomment-7669127864) tại `16f903a` về metadata, CI và cột DB còn thiếu. #18 đã đóng, tách thành #20 và #21. Chờ xác nhận startup. [Nhận xét #19](https://github.com/DucPham-it/cinema-order-web/pull/19#issuecomment-7669135136) tại `db546cc` hỗ trợ phối hợp, không thay review N4.

#### Kết quả tích hợp ngày 15/12/2026

- **Nhánh N5** `codex/w2-n5-openapi-ci-integration` từ `4944d8b` chạy Node 22, 23 test Node, 511 Vitest backend, 4 test coverage, 65 RTL và 41 Playwright mock đạt. 58 test PostgreSQL bỏ qua khi chưa có runner. Coverage 1.323/2.159 dòng. Build, audit hai lockfile và quét secret đạt. Xem [báo cáo #28 trước khi ghép](https://github.com/DucPham-it/cinema-order-web/blob/41ee442/docs/evidence/w2-n5-checks.json) và [Verify #25](https://github.com/DucPham-it/cinema-order-web/actions/runs/49298635401).
- **N1** đã merge [#26](https://github.com/DucPham-it/cinema-order-web/pull/26) với metadata issuer sửa tại `89d5dbd`. Đã đăng ký Auth (8), Users (7), Notification (1). [#30](https://github.com/DucPham-it/cinema-order-web/pull/30) đã được N5 approve. Chờ Core gắn router Operations và Reporting của N2.
- **N2** đã merge [#17](https://github.com/DucPham-it/cinema-order-web/pull/17). [Review #29](https://github.com/DucPham-it/cinema-order-web/pull/29#pullrequestreview-6351939389) yêu cầu bổ sung metadata tại `dcb142e`. Khi thử operationsModule với generator mới trong bộ nhớ, cả ba operation giữ operationId, quyền, 5 ví dụ tham số và 3 mã lỗi check-in 409. Chưa đăng ký module N2 trên nhánh này.
- **Thử riêng với #29** bằng cách ghép `4944d8b` và `dcb142e` rồi áp dụng tooling N5. Chạy [hướng dẫn Compose](../../README.md#compose-test-riêng-của-n5) với DB test mới và [runner PostgreSQL](../../scripts/ci-postgres.mjs) trong container Node 22 dùng loopback của PostgreSQL 17. Bản thử DB đạt 580/580 Vitest, coverage 1.764/2.268 dòng. [Benchmark](../../scripts/ci-api-perf.mjs) trên fixture riêng đạt p95 warm list 14,046 ms và seats 28,055 ms, 30 mẫu mỗi API. Đây là số đo local. Chưa thay đổi biến repository.
- **N3** đã bổ sung SeatMap DTO và vé B1 tại `432460d`. [Review #27](https://github.com/DucPham-it/cinema-order-web/pull/27#pullrequestreview-6349852207) tại `600be77` đã approve. Chờ merge để tích hợp metadata và fixture chính thức.
- **N4** đã bàn giao bốn route trên [#24](https://github.com/DucPham-it/cinema-order-web/pull/24). Thử riêng phần ứng dụng của `0fb50d8` với `0e83986` trên [#28](https://github.com/DucPham-it/cinema-order-web/pull/28) bằng `npm --prefix apps/web run test -- src/features/checkout/booking-flow.test.jsx src/features/tickets/ticket-list.test.jsx src/features/seatmap/page.test.jsx` và `npx playwright test booking-flow.spec.js seatmap.spec.js`. Đạt 50 RTL và 15 Playwright mock, gồm bàn giao hold qua Context và thao tác bàn phím ở 360 px. Không thấy lỗi chặn ở giao diện đã thử. Hai nhánh có xung đột tài liệu traceability khi ghép trực tiếp. Chưa kiểm E2E thanh toán thật.
- **Còn chờ** review GitHub N4 cho AC20, các module chưa merge, seed Payment/Refund, bộ E2E đầy đủ và [xác minh Supabase](../evidence/release.md#n5-supabase-runtime). Chưa deploy.

**Cập nhật ngày 17/12/2026.** N5 đã gửi review #24 ngày 16/12. [#27](https://github.com/DucPham-it/cinema-order-web/pull/27), [#28](https://github.com/DucPham-it/cinema-order-web/pull/28), [#29](https://github.com/DucPham-it/cinema-order-web/pull/29), [#30](https://github.com/DucPham-it/cinema-order-web/pull/30) đã merge. Các số liệu thử riêng ở trên thuộc bản ghép ngày 15/12.

<a name="w3-n1-evidence"></a>

### W3-N1 — 26 AC

[W3-N1](task-briefs/tuan-3.md#w3-n1) · Owner N1

#### Kiểm thử hồi quy Booking và Payment — PR #54, #55

- [PR #54](https://github.com/DucPham-it/cinema-order-web/pull/54)
  và [PR #55](https://github.com/DucPham-it/cinema-order-web/pull/55)
  bổ sung kiểm thử hồi quy cho khôi phục checkout, tiếp tục thanh toán,
  xử lý đơn hết hạn, điều kiện hủy vé và tính nhất quán trạng thái booking.

| Phạm vi | Test suite | Môi trường |
|---|---|---|
| Frontend regression | `apps/web/src/features/checkout/booking-flow.test.jsx` | Vitest, React Testing Library, Mock API |
| Booking E2E | `tests/e2e/booking-flow.spec.js` | Playwright trên trình duyệt với Mock API |
| Booking integration | `services/api/test/booking-core.postgres.test.js` | Core API và PostgreSQL test local |
| Catalog integration | `services/api/test/week3-n2.postgres.test.js` | Core API và PostgreSQL test local |

**Giới hạn minh chứng**

Playwright trong `tests/e2e/booking-flow.spec.js` xác minh hành vi
giao diện, điều hướng và tương tác với API giả lập. Kết quả này
không thay thế kiểm thử đầu-cuối trên hệ thống tích hợp Core API,
PostgreSQL và các service liên quan.

Kết quả E2E sử dụng Docker Compose và các service thật được ghi nhận
riêng trong minh chứng kiểm thử tích hợp tương ứng.

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W3-N1-AC01](task-briefs/tuan-3.md#w3-n1-ac01) | Logout/revocation sau Core API thật | API-10, SEC-02, SEC-05, SEC-01 | `342fe07`, `3d3c77c` | PostgreSQL integration 49/49 passed. Logout trả 200, xóa refresh cookie đúng Path, thu hồi toàn bộ refresh family, refresh token cũ trả 401. Docker Compose 24/12/2026, Auth Customer và Auth Staff pass với Core API thật. Kiểm tra restore session sau reload, logout qua SPA, xóa cookie, UI chuyển về trạng thái chưa đăng nhập và refresh sau logout trả 401. Đối chiếu [client](../../apps/web/src/api/client.js) xóa access token trong memory và [evidence N5](../evidence/release.md). | Pass |
| [W3-N1-AC02](task-briefs/tuan-3.md#w3-n1-ac02) | Role, scope, 401/403/404, Staff GET | SEC-03, API-06, FR-STAFF | 605c507 | `booking-core.postgres.test.js` (28/28 passed), `core-security.test.js` (20/20 passed), `showtimes.scope.test.js` (11/11 passed). JWT thật và PostgreSQL 17 local: Guest 401, Customer 403, Staff/Manager chỉ đọc suất thuộc rạp mình, truy vấn rạp khác trả 403, Staff không có quyền ghi, Manager thao tác tài nguyên rạp khác trả 404. Snapshot showtimes không thay đổi sau các request bị từ chối. | Pass |
| [W3-N1-AC03](task-briefs/tuan-3.md#w3-n1-ac03) | Vận hành không checkout Customer | SEC-03, API-03 | 8f2afa0 | `booking-core.postgres.test.js` (27/27 passed). JWT thật và PostgreSQL 17 local: Staff/Manager/Admin gọi API giữ ghế và checkout đều trả 403 FORBIDDEN. Không tạo hold/booking trái phép, trạng thái ghế và hold không thay đổi sau request bị từ chối. | Pass |
| [W3-N1-AC04](task-briefs/tuan-3.md#w3-n1-ac04) | Phối hợp N5 verify/reset/profile UI | API-10, API-05, SEC-02, SEC-03, FR-CUSTOMER, QA-07 | 99d557b | [Customer E2E](../../tests/e2e-compose/auth-customer.spec.js) 3/3 passed trên Compose thật. Verify/reset UI hiển thị lỗi, profile validation/update, checkout autofill từ /me, không gộp Guest booking cùng email, sai chủ trả 404, access/refresh cũ sau reset trả 401. [Staff E2E](../../tests/e2e-compose/auth-staff.spec.js) 2/2 passed, kiểm session revocation sau lock. | Pass |
| [W3-N1-AC05](task-briefs/tuan-3.md#w3-n1-ac05) | Refresh HTTPS và same-origin | SEC-05 | — | — | Chưa xác minh |
| [W3-N1-AC06](task-briefs/tuan-3.md#w3-n1-ac06) | Direct Staff provisioning và đổi/reset mật khẩu regression | API-10, DB-09, SEC-02, SEC-03, QA-02 | 342fe07 | `auth-postgres.integration.test.js` (49/49 passed). Hồi quy tạo Staff/Manager active trực tiếp, kiểm role/cinema scope, email trùng, password bcrypt, đổi/reset mật khẩu, thu hồi phiên, auth_version, transaction rollback và refresh race. Customer verify/reset vẫn hoạt động. | Đạt hồi quy cục bộ |
| [W3-N1-AC07](task-briefs/tuan-3.md#w3-n1-ac07) | Từ chối promotion Customer | API-10, DB-09 | 342fe07 | `auth-postgres.integration.test.js` (49/49 passed). PostgreSQL integration xác minh từ chối chuyển Customer thành tài khoản vận hành. | Pass |
| [W3-N1-AC08](task-briefs/tuan-3.md#w3-n1-ac08) | User DTO privacy | API-10, SEC-08 | 342fe07 | `auth-postgres.integration.test.js` (49/49 passed), `core-security.test.js` (20/20 passed). Kiểm User DTO, hồ sơ cá nhân và quản lý tài khoản; response không trả password_hash hoặc refresh token thô trong JSON. | Pass |
| [W3-N1-AC09](task-briefs/tuan-3.md#w3-n1-ac09) | Bộ ca JWT, Origin, IDOR, refresh reuse | SEC-01, SEC-02, SEC-03, SEC-05, QA-02, SEC-08, SEC-09 | 46774b2 | `booking-core.postgres.test.js` (30/30 passed), `auth-postgres.integration.test.js` (49/49 passed), `core-security.test.js` (20/20 passed), `showtimes.scope.test.js` (11/11 passed). Kiểm JWT tampered payload, alg none, invalid signature, expired, sai issuer/audience, auth_version, refresh rotation/reuse, reset/lock, Origin, IDOR, cinema scope và DTO privacy. | Đạt kiểm thử cục bộ |
| [W3-N1-AC10](task-briefs/tuan-3.md#w3-n1-ac10) | CI Auth/security trên DB test | QA-02 | `33a369f` | GitHub Actions verify PASS. PostgreSQL 17, migration/seed W3 thành công, Auth PostgreSQL integration và Core security tests chạy trên CI. [50445288660](https://github.com/DucPham-it/cinema-order-web/actions/runs/50445288660) | Pass |
| [W3-N1-AC11](task-briefs/tuan-3.md#w3-n1-ac11) | Evidence không lộ cookie/token | SEC-08, SEC-09 | 46774b2 | `npm run check:secrets` passed: targeted tracked-file/bundle secret checks. Minh chứng Auth Integration chỉ ghi test case, HTTP status, số lượng test và kết quả; không chứa giá trị cookie, JWT, refresh token hoặc secret thực tế. Không bao gồm kiểm tra cấu hình cloud. | Pass |
| [W3-N1-AC12](task-briefs/tuan-3.md#w3-n1-ac12) | Tài khoản demo đúng role | REP-07 | `6c6936a` | Compose PostgreSQL và Core API thật: 7/7 kiểm tra đạt. Admin, Customer đã verify, 2 Staff và 2 Manager login 200, /me đúng role/cinemaId; Customer chưa verify login 403. Không ghi mật khẩu/token vào evidence. | Đạt cục bộ |
| [W3-N1-AC13](task-briefs/tuan-3.md#w3-n1-ac13) | E2E Customer đăng ký/verify/login | API-10, DB-09, QA-04, FR-CUSTOMER | `37d3e67` | [Playwright Compose](../../tests/e2e-compose/auth-customer.spec.js) 1/1 passed. Customer đăng ký qua SPA, nhận email Mailpit, login trước verify trả 403, verify thành công, replay token trả 409, sai mật khẩu trả 401, login đúng role, Admin/Operations API trả 403. Kiểm refresh cookie, reload session, logout và refresh sau logout trả 401. | Pass |
| [W3-N1-AC14](task-briefs/tuan-3.md#w3-n1-ac14) | E2E Admin create, Staff login/refresh/đổi/reset mật khẩu | API-10, SEC-03, QA-04, FR-ADMIN, FR-STAFF, SEC-02 | `6c6936a` | [Playwright Compose](../../tests/e2e-compose/auth-staff.spec.js) 2/2 passed. Admin tạo Staff/Manager qua UI, DTO không lộ credential, login trực tiếp không verify, refresh và cinema scope đúng. Negative duplicate/invalid/non-admin. Staff đổi mật khẩu, Admin reset, access/refresh cũ trả 401, khóa Staff, reset không mở khóa hoặc đổi role/scope, phiên Admin không bị ảnh hưởng, không gửi activation email cho Staff test. | Đạt cục bộ |
| [W3-N1-AC15](task-briefs/tuan-3.md#w3-n1-ac15) | HMAC helper Hold/Booking, Ticket public-code integration | DB-02, SEC-09 | f1513f498324ba7e29dd6a0c897f9db7c9d12ca4 | `services/api/test/credentials.test.js`, `booking-integration.test.js`, `tickets-issuance.test.js` pass. Kiểm tra HMAC purpose/UUID/hash, UUID normalization, public code 5 ký tự, signature 3 ký tự bằng HMAC-SHA256 full digest modulo 27³/base27 với 3 known-answer vectors, QR normalization, sai public code/signature và tích hợp Booking/Ticket. | Pass |
| [W3-N1-AC16](task-briefs/tuan-3.md#w3-n1-ac16) | Khóa credential/outbox cố định, restart và fail-closed | DB-02, SEC-09 | 930fdb8b34eab275a58f4160e14afb9c05fc7ea5 | Core API thật và PostgreSQL 17 local: restart tiến trình Node, replay Hold giữ nguyên ID/token/expiry, Booking giữ nguyên ID/code. Startup fail-closed 6/6 trường hợp thiếu hoặc sai CORE_CREDENTIAL_KEY, CORE_OUTBOX_KEY, TICKET_SECRET (exit code 1). `credentials.test.js` xác minh Ticket QR ổn định khi khởi tạo lại helper, thay secret vô hiệu vé mẫu cũ. `auth-postgres.integration.test.js` 49/49 passed: Outbox retry/recovery giữ nguyên link gốc, sai key/tag/AAD chuyển job sang failed với AUTH_OUTBOX_INVALID_PAYLOAD, không gửi Notification, không lộ token/key trong log worker. | Pass |
| [W3-N1-AC17](task-briefs/tuan-3.md#w3-n1-ac17) | HTTP body limit và 413 | SEC-06 | 6664b69515a6b8075e5bc8d31827e03d449af9d2 | `npx vitest run test/core-security.test.js` (18/18 passed). Kiểm tra body vượt giới hạn 100 KB bị chặn trước API Router (spy 0 lần gọi), không lộ secret. Kiểm thử Core API thật với PostgreSQL 17 local: `POST /api/v1/auth/login` với payload 110.000 ký tự trả HTTP 413 `BODY_TOO_LARGE`, có `X-Request-Id` khớp `requestId` trong response, không lộ password hoặc stack trace. | Pass |
| [W3-N1-AC18](task-briefs/tuan-3.md#w3-n1-ac18) | Rate limit 429, Map/mutex/restart regression | SEC-06 |c7a8e1c | Vitest + Supertest + PostgreSQL thật. Hồi quy 5 lỗi 404/422 trong 5 phút, 409 không đếm, success không reset, window expiry, account isolation, cleanup entry/lock và restart reset. Login request 11, lookup request 11 và hold request 31 trả 429. Check-in bằng JWT Staff thật với 9 request đồng thời cho 5×422 và 4×429. Snapshot tickets, bookings, ticket_check_ins không đổi sau 429; cùng JWT và QR check-in 201 sau khi khởi tạo lại Core. Log 429 có request ID, không chứa JWT/QR token. Regression 60/60 tests passed trên 6 files. | Pass |
| [W3-N1-AC19](task-briefs/tuan-3.md#w3-n1-ac19) | Compression, security/cache headers | QA-06, TECH-03 | 5a639e8375d5c25d7c88430ff715588e4e052266| `npx vitest run test/core-security.test.js` (19/19 passed). Kiểm thử Core API thật `GET /api/v1/movies` với PostgreSQL 17 local và perf fixture: identity 2294 bytes, gzip 705 bytes (giảm 69,27%). Response dưới ngưỡng 1024 bytes (116 bytes), request có Authorization hoặc Cookie đều không nén. Xác minh `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, CSP, HSTS, Referrer-Policy và X-Request-Id. Automated test xác nhận nội dung sau giải nén không thay đổi. | Pass |
| [W3-N1-AC20](task-briefs/tuan-3.md#w3-n1-ac20) | Web performance baseline và tách cold/warm/cloud | REP-02, QA-06 | `6c6936a` · PR performance evidence | [Baseline web](../evidence/perf/t3-baseline-web.md), [raw](../evidence/perf/t3-baseline-web-raw/summary.json). Local Compose production build, fixture v2, median Lighthouse 99/100. Bổ sung [production evidence 28/12/2026](../perf/production-2026-12-28/readme.md): Lighthouse desktop 3 lượt, mobile 1 lượt, CSR/SSR 12 lượt cold/warm trên Vercel/Render/Supabase. Phân biệt browser cold/warm với service cold start; chưa đo riêng cloud service cold start. | Đạt baseline cục bộ, đã bổ sung cloud evidence; còn thiếu service cold start |
| [W3-N1-AC21](task-briefs/tuan-3.md#w3-n1-ac21) | Initial gzip JS/CSS bundle, threshold 250 KB | QA-06 | `6c6936a` · PR performance evidence | [Bundle baseline](../evidence/perf/t3-baseline-web-raw/bundle-raw.json): 156605/250000 gzip byte, đạt ngưỡng. [Final bundle](../perf/production-2026-12-28/bundle/): entry JS gzip 169,83 kB; initial JS gzip 243,19 kB; tổng initial JS/CSS gzip ước tính 260,29 kB. Vượt ngưỡng khoảng 10,29 kB, cần xác nhận đầy đủ chunk/manifest, chuyển N4/N5 tối ưu theo phạm vi sở hữu và N1 đo lại. | Đạt baseline, final chưa đạt |
| [W3-N1-AC22](task-briefs/tuan-3.md#w3-n1-ac22) | Final Lighthouse/CSR/SSR và ngưỡng perf | QA-06, REP-02, REP-06 | PR performance evidence | [Lighthouse](../perf/production-2026-12-28/lighthouse/): desktop 94/98/96, median 96/100 đạt ngưỡng 80; mobile 82/100. [CSR/SSR](../perf/production-2026-12-28/csr-ssr/): 12 lượt đo, 3 lượt mỗi điều kiện. Median LCP CSR Cold 1285,76 ms, SSR Cold 562,99 ms, CSR Warm 315,30 ms, SSR Warm 561,45 ms. Initial JS/CSS gzip ước tính 260,29 kB chưa đạt. Chưa đầy đủ phép đo Playwright, baseline-final cùng fixture và nghiệm thu lại sau tối ưu. | Đạt Lighthouse, chưa đạt toàn bộ AC |
| [W3-N1-AC23](task-briefs/tuan-3.md#w3-n1-ac23) | Tổng hợp REP-02/06 web SOA performance | REP-02, REP-06 | PR performance evidence | [Báo cáo tổng hợp](../perf/production-2026-12-28/readme.md): Lighthouse, bundle, CSR/SSR cold/warm, Autocannon 280/280 HTTP 200, đối chứng Vercel/Render, EXPLAIN ANALYZE 8 truy vấn dưới 5 ms. HTTP latency trung bình tại concurrency 1: Movies 629,55 ms, Genres 636,55 ms, Showtimes 654,80 ms, Seats 635,50 ms. Đã phân tích ảnh hưởng browser cache, rendering và độ trễ giao tiếp SOA. Chưa xác định chính xác nguồn độ trễ backend; chưa có đầy đủ P95 local theo runbook. | Đã tổng hợp thực nghiệm, còn hạn chế |
| [W3-N1-AC24](task-briefs/tuan-3.md#w3-n1-ac24) | Review chéo theo phạm vi được giao | REP-07 | #49 `36f05ab`, #50 `081c93c`, #51 `3d3c77c` | N5: [Review #49](https://github.com/DucPham-it/cinema-order-web/pull/49#pullrequestreview-6471641662) kiểm thử Compose với Core thật, kiểm tra phân quyền Admin/Operations. [Review #50](https://github.com/DucPham-it/cinema-order-web/pull/50#pullrequestreview-6479283821) kiểm tra session, cache isolation, quyền Admin và regression logout. [Review #51](https://github.com/DucPham-it/cinema-order-web/pull/51#pullrequestreview-6480973000) kiểm tra Auth regression, session và Compose runner. Đã approve trong phạm vi N1, đề nghị hoàn thiện UI/UX bằng PR riêng. | Đã review N5, chờ tổng hợp N3/N4 |
| [W3-N1-AC25](task-briefs/tuan-3.md#w3-n1-ac25) | N1 Notification Core integration, ba email template, dedup/replay, mail demo và deploy handoff | API-11, DB-09, TECH-11 | `feat/auth-integration` | Notification regression 53/53, Auth Outbox + Notification 106/106, Booking Outbox Runner 10/10. Docker Compose 19/12/2026: gửi đủ verify_email/reset_password/ticket_issued qua Mailpit; Core và Notification đều sent, UUID outbox khớp idempotency_key 3/3; metadata Auth {}, metadata vé chỉ có bookingId/seatLabels; QR canonical khớp mã chữ 4-4. Replay vé giữ nguyên UUID/payload, Core attempts 1→2, Notification attempts giữ 1, không phát thêm thư. README Notification ghi nhận Resend demo 13/12/2026. | Đạt cục bộ, chờ xác nhận deploy handoff và link reset |
| [W3-N1-AC26](task-briefs/tuan-3.md#w3-n1-ac26) | Email delivery fail: N1 Notification job evidence, N3 Booking outbox evidence | DB-06, API-11 | `feat/auth-integration` | Docker Compose 19/12/2026: dừng Mailpit, job ticket_issued pending, attempts=2, last_error_code=MAIL_DELIVERY_FAILED. Khôi phục SMTP, worker tự retry thành sent, attempts=3, last_error_code=NULL, không phát thư trùng. Job cũ không bị ảnh hưởng. Đối chiếu [N3 evidence](../evidence/w3-n3-local.md) về immutable outbox và startup recovery. | Đạt phần N1, chờ evidence hậu điều kiện Booking/Ticket của N3. Mailpit sử dụng temporary storage nên inbox cũ bị xóa khi stop/start.
Sau khi khôi phục SMTP, inbox nhận đúng 1 email ticket_issued mới.
Các Notification job cũ trong PostgreSQL vẫn giữ nguyên trạng thái sent.|


<a name="w3-n2-evidence"></a>

### W3-N2 — 17 AC

[W3-N2](task-briefs/tuan-3.md#w3-n2) · Owner N2

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W3-N2-AC01](task-briefs/tuan-3.md#w3-n2-ac01) | API list benchmark baseline/final, median/p95/EXPLAIN | DB-07, QA-06, REP-06 | Baseline/final cục bộ · CI #47 `6a77072` | CI manifest v2: median/p95 warm 2,440/4,154 ms, 2 truy vấn/request. [Artifact raw và EXPLAIN](https://github.com/DucPham-it/cinema-order-web/actions/runs/50964723337/artifacts/17507707184) · [Baseline](../evidence/perf/t3-baseline-api-list.md) · [Final local](../evidence/perf/t3-final-api-list.md) | Đạt cục bộ và CI |
| [W3-N2-AC02](task-briefs/tuan-3.md#w3-n2-ac02) | API seats benchmark baseline/final, p95/EXPLAIN | DB-07, QA-06 | Baseline/final cục bộ · CI #47 `6a77072` | CI manifest v2: median/p95 warm 2,118/3,566 ms, 2 truy vấn/request. [Artifact raw và EXPLAIN](https://github.com/DucPham-it/cinema-order-web/actions/runs/50964723337/artifacts/17507707184) · [Baseline](../evidence/perf/t3-baseline-api-seats.md) · [Final local](../evidence/perf/t3-final-api-seats.md) | Đạt cục bộ và CI |
| [W3-N2-AC03](task-briefs/tuan-3.md#w3-n2-ac03) | Refund/duplicate/late fixtures và đối soát | API-09, DB-03 | Booking handler thật và report trước/sau | [PostgreSQL suite](../../services/api/test/week3-n2.postgres.test.js) | Đạt cục bộ |
| [W3-N2-AC04](task-briefs/tuan-3.md#w3-n2-ac04) | 15 phút cleanup, lịch conflict và concurrency | DB-08, API-08, DB-04 | Lịch dọn phòng, hai request đồng thời, layout lock | [PostgreSQL suite](../../services/api/test/week3-n2.postgres.test.js) | Đạt cục bộ |
| [W3-N2-AC05](task-briefs/tuan-3.md#w3-n2-ac05) | Nghiệp vụ mismatch: report before/after theo N3/N4 | API-09, DB-03, API-04 | `c7185da` + test hồi quy N2 | [PostgreSQL suite](../../services/api/test/week3-n2.postgres.test.js): Payment sender ký webhook thật, Core trả 409 cho amount, attemptRef và refundRef sai. Cùng filter report ghi nhận tiền, số vé và occupancy giữ nguyên. | Pass |
| [W3-N2-AC06](task-briefs/tuan-3.md#w3-n2-ac06) | Review Admin UI/filter/dashboard cùng N5 | API-01, API-08, API-09, TECH-04 | N5 [#49](https://github.com/DucPham-it/cinema-order-web/pull/49) · local trên `3e4a89b` | Chromium trên Compose test dùng autocomplete để mở phim, kết hợp rạp/ngày/định dạng/khoảng giờ và nhận đúng suất từ Core. Đã thao tác Admin Catalog và xác nhận bảng, tổng kỳ và biểu đồ Recharts hiển thị báo cáo thật. [Các ca mock](../../tests/e2e/n5-catalog.spec.js) kiểm thêm bàn phím, kết quả rỗng và các kích thước màn hình. | Đạt trên Chromium |
| [W3-N2-AC07](task-briefs/tuan-3.md#w3-n2-ac07) | Regression giá 0 VND | API-08 | Giá 0 và snapshot qua HTTP thật | [PostgreSQL suite](../../services/api/test/week3-n2.postgres.test.js) | Đạt cục bộ |
| [W3-N2-AC08](task-briefs/tuan-3.md#w3-n2-ac08) | Report scope, VND, event projection và occupancy | API-09, SEC-03, DB-03, DB-04 | Doanh thu tách snapshot, totals/occupancy và role | [PostgreSQL suite](../../services/api/test/week3-n2.postgres.test.js) | Đạt cục bộ |
| [W3-N2-AC09](task-briefs/tuan-3.md#w3-n2-ac09) | ERD/constraint/index và database evidence | REP-03, REP-06 | Quan hệ DB, constraints, indexes và query plan | [ERD và chỉ mục](../evidence/w3-n2-local.md#quan-hệ-db-và-chỉ-mục) | Đạt cục bộ |
| [W3-N2-AC10](task-briefs/tuan-3.md#w3-n2-ac10) | Injection, sort whitelist, pagination và N+1 | SEC-04, DB-07, QA-06 | Group whitelist, phân trang và hai SQL statement/request | [PostgreSQL suite](../../services/api/test/week3-n2.postgres.test.js) · [EXPLAIN](../evidence/perf/t3-baseline-api-raw.json) | Đạt cục bộ |
| [W3-N2-AC11](task-briefs/tuan-3.md#w3-n2-ac11) | Playwright Admin CRUD/report E2E | API-08, API-09, QA-04, FR-ADMIN | PR #60 | **UI (Playwright Chromium trên Core thật):** [Admin spec](../../tests/e2e-compose/n2-admin.spec.js) tạo rạp, phòng, ghế, phim, giá vé, combo và suất qua biểu mẫu, sửa phim, sửa/xóa suất nháp và mở báo cáo nhóm theo rạp. **API (Playwright request):** kiểm quyền Manager (403) và số liệu báo cáo theo rạp. **Thủ công:** không có. [Kết quả Compose](../evidence/w3-n2-operations.json): 2/2 pass. [Đối chiếu ngày 28/12](../evidence/w3-n2-local.md#n2-release-check-2812). | Đạt trên Compose Core local |
| [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12) | Playwright Staff/Manager/Admin vận hành suất, xem khán giả và soát vé | API-06, API-08, QA-04, FR-STAFF, FR-MANAGER | PR #60 | **UI (Playwright Chromium trên Core thật):** [Staff/Manager/Admin spec](../../tests/e2e-compose/n2-operations.spec.js) Staff xem danh sách khán giả đã che tên rồi nhập/dán mã soát vé; Staff02/Staff/Manager/Admin nhận 404/201/409. Lượt chạy Compose ngày 26/12 bổ sung 422 qua HTTP trên tài khoản Staff02, rồi xác nhận form hiển thị 429 từ Core và giữ nguyên mã. Sau lượt chạy, vé fixture ở trạng thái `checked_in` với đúng một dòng soát vé. [Admin spec](../../tests/e2e-compose/n2-admin.spec.js) Admin thao tác trên suất nháp. **API:** [PostgreSQL suite](../../services/api/test/week3-n2.postgres.test.js) kiểm thêm 422/429 và cửa sổ soát. **Thủ công:** không có. [Kết quả Compose](../evidence/w3-n2-operations.json): 2/2 pass. [Đối chiếu ngày 28/12](../evidence/w3-n2-local.md#n2-release-check-2812). | Đạt trên Compose Core local |
| [W3-N2-AC13](task-briefs/tuan-3.md#w3-n2-ac13) | Attendees/scope API thật | API-06, SEC-03, FR-STAFF | Attendees che tên, pagination và scope | [PostgreSQL suite](../../services/api/test/week3-n2.postgres.test.js) | Đạt cục bộ |
| [W3-N2-AC14](task-briefs/tuan-3.md#w3-n2-ac14) | Check-in một lần, time window và DB regression | API-06, DB-05 | Check-in một lần, window, chữ ký và rate limit | [PostgreSQL suite](../../services/api/test/week3-n2.postgres.test.js) | Đạt cục bộ |
| [W3-N2-AC15](task-briefs/tuan-3.md#w3-n2-ac15) | Race cancellation/check-in theo locking đã chốt | API-03, API-06, DB-05 | Cạnh tranh check-in/hủy dùng khóa suất | [PostgreSQL suite](../../services/api/test/week3-n2.postgres.test.js) | Đạt cục bộ |
| [W3-N2-AC16](task-briefs/tuan-3.md#w3-n2-ac16) | Role/schema isolation cloud/DB test | DB-01, SEC-03 | `c7185da` | [Migration](../../database/migrate-w3.mjs) và [seed tích hợp](../../database/seed-w3.mjs), gồm Payment, chạy hai lần trên PostgreSQL 17.12. Ba runtime login đạt ma trận quyền, 12 phép đọc/ghi chéo bị từ chối. [Runner demo](../../database/migrate-demo.mjs) đạt hai lượt trên PostgreSQL 17.12, với 9 cặp role/schema qua login thật. [SQL cloud](../../database/verify-w3-roles.sql) và [runbook](../runbooks/n5-cloud-readiness.md) đã sẵn sàng. Đã có [migration Supabase #72](https://github.com/DucPham-it/cinema-order-web/pull/72/files) tại merge SHA `df55d78`. [Supabase SQL Editor](../evidence/n2-supabase-role-matrix.png) xác nhận ma trận 9/9 cặp role/schema qua phiên `postgres`. [Bảng lịch sử migration](../evidence/n2-supabase-migration-ledger.png) tồn tại và cả ba role đều không có quyền SELECT, INSERT, UPDATE, DELETE hoặc TRUNCATE trên bảng. [N5 xác nhận ba runtime login trực tiếp trên Supabase](../evidence/release.md#n5-supabase-runtime). Còn chờ đối chiếu cấu hình kết nối thực tế trên Render. | Đạt quyền và đăng nhập Supabase · chờ đối chiếu Render |
| [W3-N2-AC17](task-briefs/tuan-3.md#w3-n2-ac17) | Review chéo theo phạm vi được giao | REP-07 | N3 [review #35](https://github.com/DucPham-it/cinema-order-web/pull/35#pullrequestreview-6452555748) tại `1c7d6ef` · N5 [review #49](https://github.com/DucPham-it/cinema-order-web/pull/49#pullrequestreview-6473469595) tại `36f05ab` · [review #53](https://github.com/DucPham-it/cinema-order-web/pull/53#pullrequestreview-6493732507) tại `d411f64` | Đã ghi nhận kết luận về khóa và DB state sau khi #35 merge. Đã approve phần tích hợp UI của N5 và hồi quy acceptance trên #49, #53. | Pass |

<a name="w3-n3-evidence"></a>

### W3-N3 — 21 AC

[W3-N3](task-briefs/tuan-3.md#w3-n3) · Owner N3

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W3-N3-AC01](task-briefs/tuan-3.md#w3-n3-ac01) | Đối chiếu Core OpenAPI/shared schema | API-02, API-03, API-06, TECH-09 | PR #35 (`1c7d6ef`), PR #39 (`f5be5a3`) | [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC01`) + `npm run contracts:check` (7 owner modules registered, 3 specs match) & `contracts:lint` pass: đủ `X-Guest-Session`, `Idempotency-Key`, `expectedVersion`/`holdVersion`, `paymentRequired` và DTO QR canonical 8 ký tự. | Pass |
| [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02) | Amount/reference mismatch | API-04, DB-03, DB-05 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#36](https://github.com/DucPham-it/cinema-order-web/pull/36) (`d4397b2`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC02`) + [Minh chứng N3](../evidence/w3-n3-local.md) (sai `amountVnd`, sai/thiếu `attemptRef`, sai `bookingRef`/`currency` → `409`, snapshot PostgreSQL không đổi); phối hợp signed transport N4 ([PR #36](https://github.com/DucPham-it/cinema-order-web/pull/36)). | Pass |
| [W3-N3-AC03](task-briefs/tuan-3.md#w3-n3-ac03) | Payment event hợp lệ và DB transaction | API-04, QA-02, DB-03 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#33](https://github.com/DucPham-it/cinema-order-web/pull/33) (`bb969e0`), [#36](https://github.com/DucPham-it/cinema-order-web/pull/36) (`d4397b2`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC03`) + [Minh chứng N3](../evidence/w3-n3-local.md) (`payment.succeeded` gồm early bind commit nguyên tử booking/attempt/ghế/vé/outbox/processed events); đã tích hợp với N1/N4 trên `main`. | Pass |
| [W3-N3-AC04](task-briefs/tuan-3.md#w3-n3-ac04) | Payment fail terminal, booking mới và 409 | API-03, DB-05 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC04`) (`payment.failed` nhả ghế, chặn thanh toán lại cùng booking failed `409`, hold/booking mới thanh toán thành công). | Pass |
| [W3-N3-AC05](task-briefs/tuan-3.md#w3-n3-ac05) | Chống trùng theo nghiệp vụ và concurrency | DB-02 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC05`) (concurrent hold/booking/payment/cancel chỉ tạo 1 bản ghi; auth trước state; replay terminal `409` không cấp lại token). | Pass |
| [W3-N3-AC06](task-briefs/tuan-3.md#w3-n3-ac06) | Payment success trùng | API-04, DB-03 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC06`) + [Booking integration](../../services/api/test/booking-integration.test.js) (replay cùng `eventId` hoặc `eventId` mới cùng định danh trả `200` no-op, không phát thêm vé; replay chính `eventId` đó với payload khác trả `409 IDEMPOTENCY_MISMATCH`). | Pass |
| [W3-N3-AC07](task-briefs/tuan-3.md#w3-n3-ac07) | Payment success muộn và refund | API-03, API-04, DB-03, DB-05 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#36](https://github.com/DucPham-it/cinema-order-web/pull/36) (`d4397b2`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC07`) (success muộn không phát vé, tạo 1 outbox `late_payment`, giữ nguyên ghế khách mới; sai `paymentId` `409`; `refund.succeeded` không nhả ghế khách khác). | Pass |
| [W3-N3-AC08](task-briefs/tuan-3.md#w3-n3-ac08) | Cancellation confirmed/refund failed giữ cancellation_pending/ghế sold; success đúng identity mới nhả | API-03, DB-05 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC08`) + [Booking integration](../../services/api/test/booking-integration.test.js) (hủy paid `>=120m` gồm combo 100%, `refund.failed` giữ `cancellation_pending`/`sold`, bắt buộc `refundOutbox.payload.attemptRef === attempt.id` ở cả `refund.succeeded` & `refund.failed`, `refund.succeeded` nhả `sold` 1 lần, replay `eventId` mới khác payload trả `409`). | Pass |
| [W3-N3-AC09](task-briefs/tuan-3.md#w3-n3-ac09) | PATCH API thật: atomic/rollback/replay/converted | DB-02, API-02, DB-05 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC09`) (PATCH atomic giữ `holdId`/`expiresAt`/`holdToken`, no-op giữ `version`, replay `POST /holds` trả ghế mới + cùng token, lỗi rollback giữ ghế cũ, hold `converted` trả `409`). | Pass |
| [W3-N3-AC10](task-briefs/tuan-3.md#w3-n3-ac10) | Ticket issuance/public-code collision/restart | API-05, DB-02 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC10`) (chỉ lưu `ticket_public_code` 5 ký tự; collision 10/10 rollback toàn transaction confirm; 9 trùng + lần 10 thành công; restart/replay ổn định, `TICKET_SECRET` độc lập `CORE_CREDENTIAL_KEY`; đã sửa flaky outbox claim khi chạy chung DB). | Pass |
| [W3-N3-AC11](task-briefs/tuan-3.md#w3-n3-ac11) | Ticket lookup theo quyền và trạng thái | API-05 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC11`) (trả QR canonical khi `confirmed`+`valid`, `null` sau check-in thật qua N2 và sau `void`; operations không có `qrToken`; immutable outbox & startup recovery giữ nguyên payload, đã ghim `next_attempt_at` tránh flaky). | Pass |
| [W3-N3-AC12](task-briefs/tuan-3.md#w3-n3-ac12) | Concurrency giữ ghế, atomic và rollback | API-02, DB-05 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC12`) (2 request giữ cùng ghế dưới lock PostgreSQL: 1 `201`, 1 `409`; giữ nhiều ghế có 1 ghế bận rollback toàn bộ). | Pass |
| [W3-N3-AC13](task-briefs/tuan-3.md#w3-n3-ac13) | Hold expiry, release/converted và chống giữ ảo | API-02, DB-05, SEC-06 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC13`) (`now >= expires_at` nhả ghế, hold cũ không hồi sinh `409`, chặn >1 hold active/actor/suất, `DELETE /holds/:id` idempotent). | Pass |
| [W3-N3-AC14](task-briefs/tuan-3.md#w3-n3-ac14) | Quy tắc ghế lẻ, giới hạn 8 vị trí | API-02, DB-05 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC14`) (chặn ghế lẻ mới giữa segment `409 ORPHAN_SEAT`, cho phép sát mép/xuyên lối đi, tối đa 8 vị trí, ghế `couple` = 1, 9 ghế → `422`). | Pass |
| [W3-N3-AC15](task-briefs/tuan-3.md#w3-n3-ac15) | Booking miễn phí không gọi Payment | API-03, DB-05 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC15`) (đơn `0 VND` confirm atomic, phát vé/outbox, `paymentRequired: false`, 0 `payment_attempts`, không gọi Payment). | Pass |
| [W3-N3-AC16](task-briefs/tuan-3.md#w3-n3-ac16) | Cancellation pending/free: 200 và nhả ghế | API-03, DB-05 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC16`) (hủy `pending_payment` và hủy đơn free `confirmed` trả `200 cancelled`, nhả ghế `available`, 0 outbox refund). | Pass |
| [W3-N3-AC17](task-briefs/tuan-3.md#w3-n3-ac17) | Pricing snapshot Core (kể cả 0đ) | API-03, DB-05 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC17`) (chốt giá từ Core gồm `0 VND`, chặn trường giá client `422`, snapshot bất biến sau khi đổi `price_rules`/`combos`). | Pass |
| [W3-N3-AC18](task-briefs/tuan-3.md#w3-n3-ac18) | Race PATCH/hold/booking/expiry | API-02, API-03, DB-05 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) mới kiểm 2 ca trên PostgreSQL thật trong [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC18`, dòng 1736–1805): race `PATCH` vs `POST /bookings` và `PATCH` vs `DELETE /holds` (`AC13` chỉ kiểm expiry tuần tự). Chưa có minh chứng PostgreSQL thật cho race `PATCH` đồng thời với `POST /holds` và race tranh chấp với `expiry`. | Chưa xác minh |
| [W3-N3-AC19](task-briefs/tuan-3.md#w3-n3-ac19) | Admin cancel theo cùng policy | API-07 | [#35](https://github.com/DucPham-it/cinema-order-web/pull/35) (`1c7d6ef`), [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) (`a0615ce`) | Local PG 17 + [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51396395049) pass: [PostgreSQL suite](../../services/api/test/week3-n3.postgres.test.js) (`W3-N3-AC19`) (Admin hủy hợp lệ lưu `cancelled_by_user_id`/`cancellation_reason`, không override `< 120m` hay vé `checked_in`, Manager bị chặn `403`). | Pass |
| [W3-N3-AC20](task-briefs/tuan-3.md#w3-n3-ac20) | Tối ưu Booking SQL khi N2 báo p95 trượt | DB-07, API-02, QA-06 | PR #29 (`baefd7c`), PR #35 (`1c7d6ef`) | Đối chiếu kết quả đo N2: [baseline seats](../evidence/perf/t3-baseline-api-seats.md) (`p95 warm 7.610 ms`) và [final seats cục bộ](../evidence/perf/t3-final-api-seats.md) (`p95 warm 9.044 ms`), đều `< 100 ms` (2 SQL/request), không có issue trượt ngưỡng cần tối ưu thêm. | Pass |
| [W3-N3-AC21](task-briefs/tuan-3.md#w3-n3-ac21) | Review chéo GitHub | REP-07 | `feat/checkout-integration` | Đã ghi nhận rà soát theo phạm vi N3 cho N1 (PR #30/#33), N2 (PR #29), N4 (PR #36/#37/#40), N5 (PR #28/#39) tại [Ghi chú review N3](../evidence/w3-n3-local.md#4-ghi-chú-review-chéo-w3-n3-ac21); chờ gửi link GitHub Review chính thức. | Chưa xác minh |

<a name="w3-n4-evidence"></a>

### W3-N4 — 17 AC

[W3-N4](task-briefs/tuan-3.md#w3-n4) · Owner N4

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W3-N4-AC01](task-briefs/tuan-3.md#w3-n4-ac01) | Payment thật gửi vào Core thật qua transport | API-04, SEC-07 | — | HTTP Core/Payment qua DB riêng, webhook 200, Booking confirmed và delivery sent. [Minh chứng](../evidence/w3-n4.md) | Đạt local |
| [W3-N4-AC02](task-briefs/tuan-3.md#w3-n4-ac02) | Webhook auth: JWT, key, raw HMAC, freshness/dedup | API-04, DB-03, SEC-07 | — | API key/JWT audience/HMAC/timestamp sai trả 401; cùng event replay 200 và tra cứu không đổi. [Minh chứng](../evidence/w3-n4.md) | Đạt local |
| [W3-N4-AC03](task-briefs/tuan-3.md#w3-n4-ac03) | Signed mismatch 409: transport N4, DB N3, report N2 | API-04, DB-03, DB-05, API-09, DB-06 | — | Signed mismatch amount/attemptRef trả 409, delivery failed sau một lượt. Đối chiếu DB và report bằng evidence N3/N2. [Minh chứng](../evidence/w3-n4.md) | Đạt local |
| [W3-N4-AC04](task-briefs/tuan-3.md#w3-n4-ac04) | Retry timeout/5xx, 409 terminal, tối đa 4 attempts | API-04, DB-06, DB-02, SEC-06 | — | Timeout/503/429 retry giữ identity và bytes, 409 terminal, giới hạn bốn lượt. [Minh chứng](../evidence/w3-n4.md) | Đạt local |
| [W3-N4-AC05](task-briefs/tuan-3.md#w3-n4-ac05) | Stale/invalid event và restart recovery | API-04, SEC-07, DB-06 | — | PostgreSQL test xác nhận stale event 401, late payment, recovery giữ attempts và không gửi lại job đã hết lượt. [Minh chứng](../evidence/w3-n4.md) | Đạt local |
| [W3-N4-AC06](task-briefs/tuan-3.md#w3-n4-ac06) | X-Request-Id và không log credential | TECH-11, SEC-04, SEC-09 | — | Core–Payment giữ request ID, webhook giữ event ID qua retry; SMTP local nhận đủ ba thư. Kiểm inbox demo và log Render còn chờ môi trường đích. [Minh chứng W4](../evidence/w4-n4.md) | Một phần |
| [W3-N4-AC07](task-briefs/tuan-3.md#w3-n4-ac07) | Payment UI states/202, lỗi payment_failed | API-03, QA-03, QA-04 | — | Compose kiểm 202 và payment_failed. RTL kiểm đọc lại đơn sau 409, giãn tra cứu và phục hồi sau 429. [Minh chứng](../evidence/w3-n4.md#hồi-quy-n4-ngày-21122026) | Pass Compose test |
| [W3-N4-AC08](task-briefs/tuan-3.md#w3-n4-ac08) | Refund retry/refundRef không đổi; hết retry failed terminal, payment vẫn succeeded | API-03, DB-06 | — | Hồi quy DB Payment: refundRef cố định, failed sau 4 lượt, payment vẫn succeeded. [Minh chứng](../evidence/w3-n4.md) | Đạt local |
| [W3-N4-AC09](task-briefs/tuan-3.md#w3-n4-ac09) | Payment fail/late/refund: N4 transport, N3 Core state | API-04, DB-03, API-03, DB-05 | — | HTTP thật kiểm payment.failed/replay/refund/late_payment. Refund.failed và retry terminal có test Payment. Đối chiếu Core/Reporting theo minh chứng N3/N2. [Minh chứng](../evidence/w3-n4.md) | Đạt local |
| [W3-N4-AC10](task-briefs/tuan-3.md#w3-n4-ac10) | SOA authentication architecture evidence | REP-06 | — | Tài liệu phân biệt API key, Ed25519 JWT và HMAC. [Minh chứng](../evidence/w3-n4.md) | Đã ghi minh chứng |
| [W3-N4-AC11](task-briefs/tuan-3.md#w3-n4-ac11) | Playwright Guest paid/lookup/QR/cancel journey | API-02, API-03, API-05, QA-04, FR-GUEST | — | Guest trả tiền, tra cứu, giải mã ảnh QR, kiểm tra bản sao 4-4 và tự cập nhật sau hủy 202 trên Compose. [Minh chứng](../evidence/w3-n4.md#hồi-quy-n4-ngày-21122026) | Pass Compose test |
| [W3-N4-AC12](task-briefs/tuan-3.md#w3-n4-ac12) | Render Free handoff: env/health/smoke/evidence cho N5 | TECH-11, API-04, DB-06 | — | README bàn giao env, health, smoke và fixture. Chờ log/URL và kết quả môi trường Render của N5. [Minh chứng](../evidence/w3-n4.md) | Một phần |
| [W3-N4-AC13](task-briefs/tuan-3.md#w3-n4-ac13) | Playwright Customer: PATCH/free/pending/cancel/QR/paid | API-02, QA-04, API-03, API-05, FR-CUSTOMER | — | Compose kiểm PATCH rollback/countdown, free, paid/history, giải mã ảnh QR, copy, sai chủ 404 và hủy pending nhả ghế. [Minh chứng](../evidence/w3-n4.md#hồi-quy-n4-ngày-21122026) | Pass Compose test |
| [W3-N4-AC14](task-briefs/tuan-3.md#w3-n4-ac14) | Checkout/Payment UI Core thật | API-03, API-04, QA-03, QA-04, TECH-05, FR-GUEST, FR-CUSTOMER | — | Compose kiểm Checkout/Payment thật và đơn miễn phí. RTL kiểm validation và trạng thái khi đơn hết hạn. [Minh chứng](../evidence/w3-n4.md#hồi-quy-n4-ngày-21122026) | Pass Compose test |
| [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15) | Guest lookup/Customer history/Ticket UI Core thật | API-03, API-05, SEC-03, QA-03, QA-04, TECH-05, FR-GUEST, FR-CUSTOMER | — | Compose kiểm Guest lookup, Customer history/detail, QR/copy, sai chủ 404 và ẩn mã sau hủy; RTL kiểm checked_in/void và cập nhật sau hoàn tiền. [Minh chứng](../evidence/w3-n4.md#hồi-quy-n4-ngày-21122026) | Pass Compose test |
| [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16) | RTL/responsive/feature performance N4 | TECH-04, TECH-05, QA-01, QA-03, QA-06, QA-07, REP-02 | — | 129 test web, gồm 32 ca Checkout/Booking. Playwright mock kiểm 360/768/1280. Chờ số đo hiệu năng bản triển khai. [Minh chứng](../evidence/w3-n4.md#hồi-quy-n4-ngày-21122026) | Một phần |
| [W3-N4-AC17](task-briefs/tuan-3.md#w3-n4-ac17) | Review chéo theo phạm vi được giao | REP-07 | — | — | Chưa xác minh |

<a name="w3-n5-evidence"></a>

### W3-N5 — 26 AC

[W3-N5](task-briefs/tuan-3.md#w3-n5) · Owner N5

**28/12/2026.** [CI main `e9efa2d`](../evidence/release.md#n5-handoff-2812) đạt 5/5 job. [Cloud 28/12](../evidence/release.md#n5-cloud-2812) đạt 16/16 yêu cầu HTTPS. AC21 và AC24 còn cần đối chiếu năm luồng trên bản chốt. AC23 còn cần xác minh phiên bản triển khai và email demo.

**Cập nhật 27/12/2026 trên [main 75eb130](https://github.com/DucPham-it/cinema-order-web/commit/75eb130344649444cfd50751c79bfe9069243838).** Các dòng bên dưới giữ kết quả theo thời điểm kiểm tra.

- **AC22 · Compose local.** [Kiểm tra sau #90](../evidence/release.md#n5-community-90) xác nhận nâng cấp từ 8 lên 9 migration và đối chiếu 95 operation Core trên stack thử.
- **AC23 · Cloud.** [Kiểm tra HTTPS](../evidence/release.md#n5-handoff-cloud) đạt 16/16 sau một lỗi 502. AC17 có [URL thực tế](../../README.md#truy-cập-bản-demo). Chưa xác nhận SHA đang phục vụ, migration 009 trên Supabase, tài khoản cloud của người chấm, webhook và email.

- AC01, AC02, AC18, AC19, AC24 và AC26 dùng [CI, coverage và phụ thuộc](../evidence/release.md#n5-handoff-ci). [#95](https://github.com/DucPham-it/cinema-order-web/pull/95) đã merge. [#94](https://github.com/DucPham-it/cinema-order-web/pull/94) đã merge sau lượt ghép thử, tại `a105c02`. Chưa kết luận đạt trên bản phát hành.
- AC03, AC07, AC15, AC20 và AC22 dùng [kết quả ghép thử và clone sạch](../evidence/release.md#n5-handoff-2712). Tách dữ liệu kiểm thử khỏi nhánh bàn giao.
- AC04 và AC21 dùng [đối chiếu năm luồng theo đề bài](../evidence/release.md#n5-handoff-e2e). AC05, AC09 và AC11 có [minh chứng riêng của N1 và N2](../evidence/release.md#n5-handoff-staff). Cần xác nhận đủ các bước trên cùng bản phát hành.

[Kiểm tra trước phát hành trên nền 5e575a0](../evidence/release.md#n5-w3-readiness) bổ sung AC02, AC14–18, AC20–21 và AC23–24. Còn chờ SHA cuối, kết quả thật và xác nhận của reviewer.

| AC ID | Nhóm nội dung | Mã yêu cầu liên quan | PR/SHA | Test/minh chứng thực tế | Kết quả |
|---|---|---|---|---|---|
| [W3-N5-AC01](task-briefs/tuan-3.md#w3-n5-ac01) | Theo dõi tích hợp/blocker | QA-06, REP-01, QA-04 | [#51 · 3d3c77c](https://github.com/DucPham-it/cinema-order-web/pull/51) · [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) · [#89 · `7fadc7f`](https://github.com/DucPham-it/cinema-order-web/pull/89) · [#92 · `199c18b`](https://github.com/DucPham-it/cinema-order-web/pull/92) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · local [`fc4e7da`](https://github.com/DucPham-it/cinema-order-web/commit/fc4e7da534e8f2e2bdbece1248cb4fff12ce04c0) + `97ecd10` | [#49](https://github.com/DucPham-it/cinema-order-web/pull/49) và [#50](https://github.com/DucPham-it/cinema-order-web/pull/50) đã merge. [CI #51](https://github.com/DucPham-it/cinema-order-web/actions/runs/51351369078) đạt 5/5. [N1](https://github.com/DucPham-it/cinema-order-web/pull/51#pullrequestreview-6480973000) đề nghị cải thiện UI theo vai trò. [N3](https://github.com/DucPham-it/cinema-order-web/pull/51#pullrequestreview-6481129484) đề nghị đối chiếu QR, PATCH sau logout và chạy lại trên SHA sạch. Chờ N1 hiệu năng, N2 UI và DB demo, N4 hoàn tiền. [Theo dõi #52, #53 và UI](../evidence/release.md#n5-role-ui). [Kiểm tra UI #59](../evidence/release.md#n5-admin-directory) · Admin quản lý tài khoản qua Core. N2 đã bổ sung auditoriumName qua #60. N3/N4 xác minh kết quả hủy sau 202. [CI và artifact #62](../evidence/release.md#n5-role-verification). #60 đã merge, #61 đóng không merge. [Phụ thuộc demo và kiểm tra form](../evidence/release.md#n5-acceptance). [Tích hợp #75](../evidence/release.md#n5-ac-26-12). [N1 cần đối chiếu Swagger Google](../evidence/release.md#n5-stack-77). [Tình trạng tích hợp trên nền dfc4961](../evidence/release.md#n5-compose-acceptance). [Tích hợp #81 và phụ thuộc](../evidence/release.md#n5-compose-81). [Theo dõi #60–64](../evidence/release.md#n5-catalog-acceptance). [Phụ thuộc và nguồn CI](../evidence/release.md#n5-catalog-ui-93). | Chưa xác minh |
| [W3-N5-AC02](task-briefs/tuan-3.md#w3-n5-ac02) | CI generator/drift/schema integration | TECH-09, SEC-09, DB-01, API-12, DB-02 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) · [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) · [#89 · `7fadc7f`](https://github.com/DucPham-it/cinema-order-web/pull/89) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · local [`fc4e7da`](https://github.com/DucPham-it/cinema-order-web/commit/fc4e7da534e8f2e2bdbece1248cb4fff12ce04c0) + `97ecd10` · `e9efa2d` | [Kiểm tra local](../evidence/release.md) · 3 spec khớp, Redocly 3 cảnh báo URL, Playwright mock 69/69. Chờ đối chiếu test module trên CI cuối. [CI và artifact #62](../evidence/release.md#n5-role-verification). [Thử ghép #60 và #61](../evidence/release.md#n5-w3-handoff). [CI #74 và #75](../evidence/release.md#n5-ac-26-12). [Core live thiếu POST /auth/google](../evidence/release.md#n5-stack-77). [Preview #60 tại f7ec2f2](../evidence/release.md#n5-catalog-acceptance). [Swagger Core 83/83](../evidence/release.md#n5-catalog-ui-93). [Registry 99/99, Showtimes đạt 3/3 sau #98](#n5-registry-after-98) · [CI #99 · c209d02](https://github.com/DucPham-it/cinema-order-web/actions/runs/52118406576). [CI main `e9efa2d`](../evidence/release.md#n5-handoff-2812). | Đạt CI sau #99 · chờ nghiệm thu cuối |
| [W3-N5-AC03](task-briefs/tuan-3.md#w3-n5-ac03) | E2E và responsive | QA-07, TECH-02, REP-02 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) · [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) · [#92 · `199c18b`](https://github.com/DucPham-it/cinema-order-web/pull/92) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · local [`fc4e7da`](https://github.com/DucPham-it/cinema-order-web/commit/fc4e7da534e8f2e2bdbece1248cb4fff12ce04c0) + `97ecd10` · [#93 · 7b85d60](https://github.com/DucPham-it/cinema-order-web/pull/93) + 107a6fb local | [Kiểm tra local](../evidence/release.md) · Dashboard, Admin và Operations 360/768/1280 px. SSR phim tải lại với JavaScript tắt. Giữ [kết quả Bookings](../../apps/web/src/features/operations/README.md#kiểm-tra-giao-diện). [UI theo vai trò](../evidence/release.md#n5-role-ui). [Preview 60/60, API mô phỏng](../evidence/release.md#n5-role-preview). [Sáu form ở ba kích thước](../evidence/release.md#n5-acceptance). [Kiểm tra hai form trên Compose](../evidence/release.md#n5-compose-acceptance). [Compose tại ba kích thước](../evidence/release.md#n5-compose-81). [Tên phòng trên ba kích thước](../evidence/release.md#n5-catalog-acceptance). [Catalog và SSR](../evidence/release.md#n5-catalog-ui-93). [Catalog và UI Localization kiểm tra riêng](../evidence/release.md#n5-catalog-7b85d60). | Chưa xác minh |
| [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04) | FR theo vai trò + QR/token sao chép | FR-GUEST, FR-CUSTOMER, FR-STAFF, FR-MANAGER, FR-ADMIN, TECH-02, TECH-03, TECH-04, TECH-05, TECH-06, API-05 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) | [Compose](../evidence/w3-n5-compose.json) · Đã chạy các nhóm Auth, Operations, Booking. Còn nghiệm thu từng vai trò và đối chiếu QR/email với owner. [Đối chiếu QR và email](../evidence/release.md#n5-deployment-readiness). | Chưa xác minh |
| [W3-N5-AC05](task-briefs/tuan-3.md#w3-n5-ac05) | Nghiệm thu UI theo nghiệp vụ | API-10, DB-09, FR-ADMIN | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) · [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · local [`fc4e7da`](https://github.com/DucPham-it/cinema-order-web/commit/fc4e7da534e8f2e2bdbece1248cb4fff12ce04c0) + `97ecd10` | [Compose](../evidence/w3-n5-compose.json) · auth-staff 2/2. RTL kiểm role và cinemaId cho cả hai vai trò, validation và lỗi API. [Compose Auth 5/5 và kiểm tra SPA](../evidence/release.md#n5-role-core). [Chọn vai trò và rạp](../evidence/release.md#n5-catalog-ui-93). | Chưa xác minh |
| [W3-N5-AC06](task-briefs/tuan-3.md#w3-n5-ac06) | Nghiệm thu UI theo nghiệp vụ | API-07, FR-ADMIN | [#53](https://github.com/DucPham-it/cinema-order-web/pull/53) · local trên `21927a2` | [Kiểm tra giao diện](../../apps/web/src/features/operations/README.md#kiểm-tra-giao-diện) · Core Compose, Admin hủy đơn chờ thanh toán và đơn 0 đồng (200), đơn đã thanh toán đủ điều kiện (202). Manager chỉ xem, Staff bị chặn. Edge mô phỏng mất phản hồi sau 200, kết nối lại không gửi trùng hoặc cảnh báo bỏ thay đổi. Mô phỏng 401/403, xác minh lại qua /me thật. [Compose Admin](../evidence/release.md#n5-admin-cancel) · 202 rồi bấm kiểm tra lại, GET đúng đơn trả `cancelled`, danh sách và chi tiết hiện Đã hủy, một POST. Chờ N3 đối chiếu trước khi chốt. | Chưa xác minh |
| [W3-N5-AC07](task-briefs/tuan-3.md#w3-n5-ac07) | Nghiệm thu UI theo nghiệp vụ | API-09, TECH-04 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · local [`fc4e7da`](https://github.com/DucPham-it/cinema-order-web/commit/fc4e7da534e8f2e2bdbece1248cb4fff12ce04c0) + `97ecd10` | [Kiểm tra local](../evidence/release.md) · 18 tổ hợp Admin/Manager × ngày/rạp/phim × 3 kích thước, 7 totals và bảng khớp Core. [18 tổ hợp báo cáo](../evidence/release.md#n5-catalog-ui-93). | Chưa xác minh |
| [W3-N5-AC08](task-briefs/tuan-3.md#w3-n5-ac08) | Mốc UI T3 (API thật) | QA-04 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) | [Kiểm tra local](../evidence/release.md) · Runner Compose tách stack, không chặn HTTP bằng mock. [UI Operations trên Core thật](../evidence/release.md#n5-catalog-acceptance). | Chưa xác minh |
| [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09) | Admin create Staff/Manager với password API thật | API-10, DB-09, FR-ADMIN, QA-04 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) · [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · local [`fc4e7da`](https://github.com/DucPham-it/cinema-order-web/commit/fc4e7da534e8f2e2bdbece1248cb4fff12ce04c0) + `97ecd10` | [Compose](../evidence/w3-n5-compose.json) · N1 tạo trực tiếp Staff/Manager và kiểm đăng nhập. Core trả 403 khi vượt quyền và 409 khi trùng email. [Compose Auth 5/5 và kiểm tra SPA](../evidence/release.md#n5-role-core). [Form với danh sách rạp thật](../evidence/release.md#n5-catalog-ui-93). | Chưa xác minh |
| [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10) | Giữ Customer verify/reset, đổi/reset mật khẩu UI thật | API-10, DB-09, QA-07, SEC-02, QA-03 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) · [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) | [Compose](../evidence/w3-n5-compose.json) · Vòng đời mật khẩu Staff và reset Customer. [RTL](../../apps/web/src/features/auth/forms.test.jsx) kiểm tự đổi về login, Admin reset giữ phiên. [Compose Auth 5/5 và kiểm tra SPA](../evidence/release.md#n5-role-core). [Hồi quy phiên và OAuth](../evidence/release.md#n5-stack-77). | Chưa xác minh |
| [W3-N5-AC11](task-briefs/tuan-3.md#w3-n5-ac11) | Form nhập/dán qrToken, 404/409 và hồi quy – API thật | API-06, SEC-03, FR-STAFF, QA-04 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) | [Compose](../evidence/w3-n5-compose.json) · Form check-in 404/201/409 trong nhóm operations. Đối chiếu thêm 422/429 và DB với N2. [Sau #51](../evidence/release.md#n5-frontend-acceptance) · RTL kiểm dán mã, giữ nội dung sau lỗi và chặn gửi lại khi chờ. [422/429 mô phỏng, kiểm tra thông báo và gửi lại có chủ đích](../evidence/release.md#n5-acceptance). [404, ba mã 409, 422 và 429 mô phỏng](../evidence/release.md#n5-ac-26-12). [UI nhận 422 từ request đã sửa và 429 từ request nguyên trạng](../evidence/release.md#n5-compose-acceptance). [Core 422 và 429](../evidence/release.md#n5-compose-81). | Chưa xác minh |
| [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12) | Logout UI | SEC-02, API-10 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) · [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) · [#89 · `7fadc7f`](https://github.com/DucPham-it/cinema-order-web/pull/89) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · local [`fc4e7da`](https://github.com/DucPham-it/cinema-order-web/commit/fc4e7da534e8f2e2bdbece1248cb4fff12ce04c0) + `97ecd10` | [Kiểm tra local](../evidence/release.md) · Logout Admin/Manager 200, xóa cookie phiên, chặn URL sau logout. Đã đối chiếu ca thu hồi phiên N1 trên CI #62. [Compose Auth 5/5 và kiểm tra SPA](../evidence/release.md#n5-role-core). [Staff trên Compose](../evidence/release.md#n5-deployment-readiness). [Hồi quy phiên với Axios 1.23.0](../evidence/release.md#n5-stack-77). [Phiên ba vai trò và logout Staff](../evidence/release.md#n5-compose-81). [Logout Compose](../evidence/release.md#n5-catalog-ui-93). | Chưa xác minh |
| [W3-N5-AC13](task-briefs/tuan-3.md#w3-n5-ac13) | Component test và E2E | QA-03 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · local [`fc4e7da`](https://github.com/DucPham-it/cinema-order-web/commit/fc4e7da534e8f2e2bdbece1248cb4fff12ce04c0) + `97ecd10` · [#93 · 7b85d60](https://github.com/DucPham-it/cinema-order-web/pull/93) + 107a6fb local | [Kiểm tra local](../evidence/release.md) · 187/187 Vitest local, gồm [form](../../apps/web/src/features/auth/forms.test.jsx), [SeatMap](../../apps/web/src/features/seatmap/page.test.jsx) và 28 ca RTL đơn vận hành. [Sau #51](../evidence/release.md#n5-frontend-acceptance) · 190/190 Vitest local sau #51. [UI theo vai trò](../evidence/release.md#n5-role-ui). [70 ca Vitest](../evidence/release.md#n5-catalog-ui-93). [Catalog và UI Localization kiểm tra riêng](../evidence/release.md#n5-catalog-7b85d60). | Chưa xác minh |
| [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14) | Component test và E2E | QA-01, TECH-06 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) | [Reducer](../../apps/web/src/app/providers.test.jsx) kiểm changingSeats, booked, expired, clear, hold cũ và logout khi PATCH chưa xác nhận. Combo là state cục bộ Checkout, cần đối chiếu N4. [Sau #51](../evidence/release.md#n5-frontend-acceptance) · Kiểm tra PATCH đến muộn khi đăng xuất và khi đã giữ ghế ở suất khác. [Đổi phiên bản hold và reset combo](../evidence/release.md#n5-deployment-readiness). [Booking Context sau tích hợp](../evidence/release.md#n5-stack-77). | Chưa xác minh |
| [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15) | Component test và E2E | QA-07 | Local trên [#51 · 3d3c77c](https://github.com/DucPham-it/cinema-order-web/pull/51) · [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) · [#92 · `199c18b`](https://github.com/DucPham-it/cinema-order-web/pull/92) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · local [`fc4e7da`](https://github.com/DucPham-it/cinema-order-web/commit/fc4e7da534e8f2e2bdbece1248cb4fff12ce04c0) + `97ecd10` | [Đối chiếu frontend](../evidence/release.md#n5-frontend-acceptance) · 5 màn hình × 3 kích thước, kiểm tra bàn phím, nhãn và tương phản trên mẫu. Chưa xác nhận WCAG AA toàn bộ. [UI theo vai trò](../evidence/release.md#n5-role-ui). [Preview 60/60, API mô phỏng](../evidence/release.md#n5-role-preview). [Thử ghép #60 và #61](../evidence/release.md#n5-w3-handoff). [Tab vào form, Shift+Tab và mô tả lỗi](../evidence/release.md#n5-acceptance). [Form Admin và axe](../evidence/release.md#n5-ac-26-12). [Tab và axe với Core thật](../evidence/release.md#n5-compose-acceptance). [Bàn phím và axe trên hai form](../evidence/release.md#n5-compose-81). [Bảng và tiêu đề khán giả](../evidence/release.md#n5-catalog-acceptance). [27 mẫu axe](../evidence/release.md#n5-catalog-ui-93). | Chưa xác minh |
| [W3-N5-AC16](task-briefs/tuan-3.md#w3-n5-ac16) | Component test và E2E | REP-04 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · local [`fc4e7da`](https://github.com/DucPham-it/cinema-order-web/commit/fc4e7da534e8f2e2bdbece1248cb4fff12ce04c0) + `97ecd10` | [Sơ đồ route và Flux](../design/kien-truc-nen-tang-n5.md) · cập nhật quyền báo cáo và chuyển trạng thái hold. [UI theo vai trò](../evidence/release.md#n5-role-ui). [AdminUsers và trạng thái phiên](../design/kien-truc-nen-tang-n5.md#n5-users-state). [Route và Booking Context](../evidence/release.md#n5-catalog-ui-93). | Chưa xác minh |
| [W3-N5-AC17](task-briefs/tuan-3.md#w3-n5-ac17) | README release/URLs/quyền chấm | REP-07, TECH-11 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) · `e9efa2d` | [README](../../README.md) · [Kiểm tra local](../evidence/release.md). [URL công khai đã kiểm tra](../evidence/release.md#n5-cloud-2712). Repo công khai. Chờ xác nhận tài khoản demo cloud, quyền mở repo và tải artifact của người chấm. [Thử ghép #60 và #61](../evidence/release.md#n5-w3-handoff). [Đối chiếu lệnh và tài liệu](../evidence/release.md#n5-acceptance). [Supabase và OAuth](../evidence/release.md#n5-ac-26-12). [Hướng dẫn sandbox](../evidence/release.md#n5-deployment-readiness). [Phân biệt môi trường](../evidence/release.md#n5-stack-77). [Hướng dẫn Compose và clone sạch](../evidence/release.md#n5-compose-81). [Lệnh DB và Mailpit cũ](../evidence/release.md#n5-81-review). [Kiểm tra lại và giới hạn cloud](../evidence/release.md#n5-handoff-cloud). [URL demo](../../README.md#truy-cập-bản-demo). [Cloud 28/12](../evidence/release.md#n5-cloud-2812). | Đã có URL · chờ xác nhận tài khoản và quyền chấm |
| [W3-N5-AC18](task-briefs/tuan-3.md#w3-n5-ac18) | CI release/npm audit | TECH-11, SEC-09 | [#51 · 3d3c77c](https://github.com/DucPham-it/cinema-order-web/pull/51) · [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) · [#89 · `7fadc7f`](https://github.com/DucPham-it/cinema-order-web/pull/89) · [#92 · `199c18b`](https://github.com/DucPham-it/cinema-order-web/pull/92) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · `e9efa2d` | [CI #51](https://github.com/DucPham-it/cinema-order-web/actions/runs/51351369078) 5/5, gồm audit. [Build và RTL](https://github.com/DucPham-it/cinema-order-web/actions/runs/51351369078/artifacts/17670441901) · [Playwright mock](https://github.com/DucPham-it/cinema-order-web/actions/runs/51351369078/artifacts/17669568522) 69/69 · [API perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/51351369078/artifacts/17671150354). Chờ SHA phát hành. [CI #52 và #53](../evidence/release.md#n5-role-ui). [CI và artifact #62](../evidence/release.md#n5-role-verification). Audit frontend #75 có 1 moderate, đã xử lý ở #77. [Job và artifact](../evidence/release.md#n5-ac-26-12). [Axios 1.23.0, audit web local 0](../evidence/release.md#n5-deployment-readiness). [#77 đạt 5/5, không retry](../evidence/release.md#n5-stack-77). [Job Compose mới và audit local](../evidence/release.md#n5-compose-acceptance). [CI nguồn #81 đạt 5/5](../evidence/release.md#n5-compose-81). [CI #64](../evidence/release.md#n5-catalog-acceptance). [Audit #89 và #93](../evidence/release.md#n5-catalog-ui-93). [CI main `e9efa2d`](../evidence/release.md#n5-handoff-2812). | 5/5 job trên main · chờ SHA phát hành |
| [W3-N5-AC19](task-briefs/tuan-3.md#w3-n5-ac19) | CI và bàn giao kỹ thuật | QA-05 | [#51 · 3d3c77c](https://github.com/DucPham-it/cinema-order-web/pull/51) · [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) · [#89 · `7fadc7f`](https://github.com/DucPham-it/cinema-order-web/pull/89) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · [#93 · 7b85d60](https://github.com/DucPham-it/cinema-order-web/pull/93) + 107a6fb local · `e9efa2d` | [API coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/51351369078/artifacts/17670308383) 2.107/2.490 dòng (84,61%) trên 47 file. Đo lại ở SHA release. [Coverage #53 đạt 84,61%](../evidence/release.md#n5-role-ui). [CI và artifact #62](../evidence/release.md#n5-role-verification). 2.175/2.513 dòng (86,54%). [2.393/2.688 dòng (89,02%)](../evidence/release.md#n5-ac-26-12). [Coverage #77 đạt 89,02%](../evidence/release.md#n5-stack-77). [Đọc lại coverage trên 7e00f08](../evidence/release.md#n5-compose-acceptance). [Coverage #81 đạt 89,06%](../evidence/release.md#n5-compose-81). [Coverage #64 đạt 86,54%](../evidence/release.md#n5-catalog-acceptance). [Coverage #93 đạt 89,04%](../evidence/release.md#n5-catalog-ui-93). [CI nguồn và coverage](../evidence/release.md#n5-ci-2712). [CI main `e9efa2d`](../evidence/release.md#n5-handoff-2812). | Đạt 88,95% trên main · đo lại khi chốt SHA |
| [W3-N5-AC20](task-briefs/tuan-3.md#w3-n5-ac20) | Ngưỡng kiểm thử và hiệu năng | QA-07 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) · [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) · [#92 · `199c18b`](https://github.com/DucPham-it/cinema-order-web/pull/92) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · local [`fc4e7da`](https://github.com/DucPham-it/cinema-order-web/commit/fc4e7da534e8f2e2bdbece1248cb4fff12ce04c0) + `97ecd10` | [Kiểm tra local](../evidence/release.md) · Kiểm tra mẫu trên build Compose. Chờ hồi quy WCAG AA toàn bộ bản cuối. [UI theo vai trò](../evidence/release.md#n5-role-ui). [Preview 60/60, API mô phỏng](../evidence/release.md#n5-role-preview). [Kiểm tra axe trên preview](../evidence/release.md#n5-acceptance). [Production preview](../evidence/release.md#n5-ac-26-12). [Preview sau tích hợp](../evidence/release.md#n5-stack-77). [Sáu mẫu trên Docker](../evidence/release.md#n5-compose-acceptance). [Kiểm tra UI Compose local](../evidence/release.md#n5-compose-81). [Preview 132/132](../evidence/release.md#n5-catalog-ui-93). | Chưa xác minh |
| [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21) | E2E và phát hành | QA-04 | [ab226bf](#n5-db-clean) · [#53 · 21927a2](https://github.com/DucPham-it/cinema-order-web/pull/53) · local sạch · [#89 · `7fadc7f`](https://github.com/DucPham-it/cinema-order-web/pull/89) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · local [`fc4e7da`](https://github.com/DucPham-it/cinema-order-web/commit/fc4e7da534e8f2e2bdbece1248cb4fff12ce04c0) + `97ecd10` · [#93 · 7b85d60](https://github.com/DucPham-it/cinema-order-web/pull/93) + 107a6fb local | [Compose](../evidence/w3-n5-compose.json) · auth-staff 2/2, auth-customer 3/3, operations 2/2, booking 10/10. [Compose DB 17/17](../evidence/w3-n5-db-compose.json) trên ab226bf. Chưa thay thế nghiệm thu năm luồng. [Admin AC06](../evidence/release.md#n5-admin-cancel) chạy riêng với thay đổi local. [Pipeline Compose thử local, chờ báo cáo owner](../evidence/release.md#n5-compose-81). [Bản ghép thử 17/17](../evidence/release.md#n5-catalog-acceptance) · [Tóm tắt local](../evidence/w3-n5-catalog-compose.json). [Compose 44/44](../evidence/release.md#n5-catalog-ui-93). [Catalog và UI Localization kiểm tra riêng](../evidence/release.md#n5-catalog-7b85d60). | Chưa xác minh |
| [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22) | E2E và phát hành | TECH-11, DB-01, REP-07 | [ab226bf](#n5-db-clean) · Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) · local N2 | [Kiểm tra local](../evidence/release.md) · Stack test tạm đạt. [Runner demo N2](../runbooks/n5-cloud-readiness.md#demo-compose) đã chạy riêng trên PostgreSQL 17.12; còn xác minh stack demo từ clone sạch. [Health 4/4 trên DB test](../evidence/w3-n5-db-compose.json). [Thử ghép #60 và #61](../evidence/release.md#n5-w3-handoff). [Clone sạch, chỉ DB phát triển](../evidence/release.md#n5-acceptance). [Stack local, khôi phục volume và Swagger qua proxy](../evidence/release.md#n5-deployment-readiness). [Stack sau ghép #77, migration 001–007](../evidence/release.md#n5-stack-77). [Clone sạch từ GitHub tại dfc4961](../evidence/release.md#n5-compose-acceptance). [Clone sạch 7708f58](../evidence/release.md#n5-compose-81). [Clone sạch 7708f58 và smoke local](../evidence/release.md#n5-81-review). | Chưa xác minh |
| [W3-N5-AC23](task-briefs/tuan-3.md#w3-n5-ac23) | E2E và phát hành | TECH-11, API-12 | [ab226bf](#n5-db-clean) · Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) · `e9efa2d` | [Kiểm tra local](../evidence/release.md) · [16/16 kiểm tra HTTPS đạt ngày 27/12](../evidence/release.md#n5-cloud-2712). Đã có rewrite Core qua #72. Đã kiểm tra [quyền DB trên Supabase](../evidence/release.md#n5-supabase-runtime). Health và Swagger truy cập được. Chờ xác nhận SHA triển khai, quyền DB của dịch vụ, webhook và email. [Kiểm tra DB trước migration](../runbooks/n5-cloud-readiness.md#bàn-giao-db-trước-và-sau-migration). [Thử ghép #60 và #61](../evidence/release.md#n5-w3-handoff). [Kiểm tra cấu hình](../evidence/release.md#n5-ac-26-12). [Kiểm tra profile ngoại tuyến](../evidence/release.md#n5-deployment-readiness). [Phạm vi xác minh offline](../evidence/release.md#n5-stack-77). [Ma trận quyền demo local, chờ N2](../evidence/release.md#n5-81-review). [Đối chiếu bàn giao DB và cloud](../evidence/release.md#n5-catalog-acceptance). [Kiểm tra lại và giới hạn cloud](../evidence/release.md#n5-handoff-cloud). Notification từng trả 502. Hai lượt sau đạt 16/16, chưa xác nhận cấu hình riêng. [Cloud 28/12](../evidence/release.md#n5-cloud-2812). | Đạt 16/16 HTTPS · chờ SHA, log và email demo |
| [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24) | Tổng hợp nghiệm thu cuối kỳ | REP-01, REP-02, REP-03, REP-04, REP-05, REP-06, REP-07, QA-01, QA-02, QA-03, QA-04, QA-05 | Local trên [#50 · 7dd0d03](https://github.com/DucPham-it/cinema-order-web/pull/50) · [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) · [#89 · `7fadc7f`](https://github.com/DucPham-it/cinema-order-web/pull/89) · [#92 · `199c18b`](https://github.com/DucPham-it/cinema-order-web/pull/92) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · local [`fc4e7da`](https://github.com/DucPham-it/cinema-order-web/commit/fc4e7da534e8f2e2bdbece1248cb4fff12ce04c0) + `97ecd10` | [Kiểm tra local](../evidence/release.md) · Chưa chốt QA/DB/SEC, hiệu năng, cloud, REP và xác nhận reviewer. [Sau #51](../evidence/release.md#n5-frontend-acceptance) · Đã đối chiếu CI #51 và minh chứng QR của N3/N4. [Kiểm thử và kịch bản demo](../evidence/release.md#n5-role-ui). [CI và artifact #62](../evidence/release.md#n5-role-verification). [Phạm vi kiểm tra local](../evidence/release.md#n5-acceptance). [Tổng hợp ngày 26/12](../evidence/release.md#n5-ac-26-12). [Tổng hợp thử nghiệm local](../evidence/release.md#n5-deployment-readiness). [CI #77 và các phụ thuộc](../evidence/release.md#n5-stack-77). [Đối chiếu theo SHA và blocker](../evidence/release.md#n5-compose-acceptance). [Minh chứng #81 và giới hạn](../evidence/release.md#n5-compose-81). [Minh chứng #64 và các phụ thuộc](../evidence/release.md#n5-catalog-acceptance). [Đối chiếu CI và API thật](../evidence/release.md#n5-catalog-ui-93). | Chưa xác minh |
| [W3-N5-AC25](task-briefs/tuan-3.md#w3-n5-ac25) | Tối ưu frontend | QA-06, TECH-04, REP-02 | Local trên [#51 · 3d3c77c](https://github.com/DucPham-it/cinema-order-web/pull/51) · [#93 · `97ecd10`](https://github.com/DucPham-it/cinema-order-web/pull/93) · local [`fc4e7da`](https://github.com/DucPham-it/cinema-order-web/commit/fc4e7da534e8f2e2bdbece1248cb4fff12ce04c0) + `97ecd10` | [Đối chiếu frontend](../evidence/release.md#n5-frontend-acceptance) · Tách biểu đồ khỏi module báo cáo. Chờ N1 đo hiệu năng bản bàn giao. [UI theo vai trò](../evidence/release.md#n5-role-ui). [JS entry và chunk biểu đồ](../evidence/release.md#n5-catalog-ui-93). | Chưa xác minh |
| [W3-N5-AC26](task-briefs/tuan-3.md#w3-n5-ac26) | Review chéo GitHub | REP-07 | Review GitHub | N1 #38 [yêu cầu sửa c4d6f04](https://github.com/DucPham-it/cinema-order-web/pull/38#pullrequestreview-6422604907), [phản hồi 6edb1a8](https://github.com/DucPham-it/cinema-order-web/pull/38#pullrequestreview-6423776394), [duyệt c517617](https://github.com/DucPham-it/cinema-order-web/pull/38#pullrequestreview-6427811094). N2 #47 [yêu cầu sửa 6a77072](https://github.com/DucPham-it/cinema-order-web/pull/47#pullrequestreview-6459540817), [duyệt 6b923b0](https://github.com/DucPham-it/cinema-order-web/pull/47#pullrequestreview-6478525723). N4 #43 [yêu cầu sửa 3e771f9](https://github.com/DucPham-it/cinema-order-web/pull/43#pullrequestreview-6434232126), [duyệt 00e2903](https://github.com/DucPham-it/cinema-order-web/pull/43#pullrequestreview-6480603221). N1 [nhận xét #54 · 8198d1c](https://github.com/DucPham-it/cinema-order-web/pull/54#pullrequestreview-6493036012), [duyệt #55 · bfc59ae](https://github.com/DucPham-it/cinema-order-web/pull/55#pullrequestreview-6493034374), [duyệt #57 · aa8d04d](https://github.com/DucPham-it/cinema-order-web/pull/57#pullrequestreview-6496168437). N2 [yêu cầu sửa #60 · d6d9b1d](https://github.com/DucPham-it/cinema-order-web/pull/60#pullrequestreview-6498288577) về tên phòng và DB, [duyệt f7ec2f2](https://github.com/DucPham-it/cinema-order-web/pull/60#pullrequestreview-6505590278). N3 #56 [yêu cầu sửa 04da277](https://github.com/DucPham-it/cinema-order-web/pull/56#pullrequestreview-6493218651), [phản hồi](https://github.com/DucPham-it/cinema-order-web/pull/56#issuecomment-8026390140), [duyệt 03409a1](https://github.com/DucPham-it/cinema-order-web/pull/56#pullrequestreview-6496168304) sau khi đối chiếu minh chứng và phạm vi Pass. [Yêu cầu sửa #61 · 73272ac](https://github.com/DucPham-it/cinema-order-web/pull/61#pullrequestreview-6502277729) với N3 về xung đột giao diện, logout và menu thuộc phần tích hợp N5. [Review và phản hồi #60, #63, #65, #66, #69, #70, #71](../evidence/release.md#n5-ac-26-12). [Review #60 và #63](../evidence/release.md#n5-catalog-acceptance) · [Approve #60 f7ec2f2](https://github.com/DucPham-it/cinema-order-web/pull/60#pullrequestreview-6505590278) · [Approve #63 c8570db](https://github.com/DucPham-it/cinema-order-web/pull/63#pullrequestreview-6505618649). [19 PR kèm SHA và kết luận của N5](../evidence/release.md#n5-review-2712). | Chưa xác minh |

**N5 cập nhật ngày 26/12/2026.** [Kiểm tra trực tiếp Supabase phục vụ W2-N2-AC10 và W3-N2-AC16](../evidence/release.md#n5-supabase-runtime) đã xác minh TLS, 3/3 tài khoản dịch vụ, 9/9 cặp quyền và bảo vệ bảng lịch sử migration. Phạm vi này chưa bao gồm cấu hình Render.

<a id="n5-db-clean"></a>

### N5 · DB và Compose trên checkout sạch ngày 23/12/2026

- **W3-N5-AC21, AC22 và W2-N5-AC09.** [Tổng hợp bốn nhóm](../evidence/w3-n5-db-compose.json) trên [main ab226bf](https://github.com/DucPham-it/cinema-order-web/commit/ab226bf992d5f5889f347f41c253ca2b1ec50a81), Node 22 và Edge. Auth Staff 2/2, Auth Customer 3/3, Operations 2/2, Booking 10/10. Health đạt cả bốn stack, không retry, flaky hoặc bỏ qua. Các file ghi `dirty=false`. Đây là kiểm tra DB test tạm, còn chờ nghiệm thu đủ năm luồng theo owner và demo.
- Để tái hiện, dùng worktree sạch tại SHA trên, chạy `npm ci --offline --no-audit --no-fund` ở gốc và trong `apps/web` với cache có sẵn. Runner tại ab226bf chỉ có hai nhóm. Xuất riêng [runner N5 của #51](https://github.com/DucPham-it/cinema-order-web/blob/3d3c77ccda4e486ba3ef4cf985535487edf56e51/scripts/w2-compose-check.mjs) vào `test-results/runner.mjs` được Git bỏ qua, kiểm blob `9ddbf39011a7f1f82833e2ff2525a34c3b3b05c3`. Mã ứng dụng, fixture và spec đều lấy từ main.
- Đặt `W2_MIGRATE_SCRIPT=database/migrate-w3.mjs`, `W2_SEED_SCRIPT=database/seed-w3.mjs`, `PLAYWRIGHT_CHANNEL=msedge`. Tạo UUID chung. Với từng nhóm `auth-staff`, `auth-customer`, `operations`, `booking`, chạy `node scripts/w2-compose.mjs`, sau đó `node test-results/runner.mjs <group> <uuid>`. Hạ đúng stack vừa tạo bằng `docker compose -p cinema-w2-test -f docker-compose.w2-test.yml down -v` sau từng nhóm. Chạy `node test-results/runner.mjs summary <uuid>` và `python -B scripts/check-artifacts.py test-results/n5-compose/<uuid>` trước khi lưu tổng hợp.
- **W3-N5-AC23 và W2-N5-AC03.** [Checklist và cấu hình riêng](../runbooks/n5-cloud-readiness.md#bàn-giao-db-trước-và-sau-migration). Đã kiểm thử profile offline và truy vấn kiểm kê trên PostgreSQL 17 tạm, chưa kiểm chứng triển khai thật trong lượt này. [Lần kiểm tra ngày 26/12](../evidence/release.md#n5-supabase-runtime) đã xác minh TLS và quyền của ba tài khoản trên Supabase. [CI main](https://github.com/DucPham-it/cinema-order-web/actions/runs/51357567070) đã chạy migration và seed DB test. N2 đã bàn giao runner demo local tại f7ec2f2. Cần đối chiếu SHA migration và project Supabase trước khi triển khai.

## Chỉ mục theo mã yêu cầu

Các liên kết sau chỉ tới AC hiện hành của kế hoạch ba tuần. Mock Tuần 2 và API thật/hồi quy Tuần 3 có minh chứng tách biệt, bao gồm biểu mẫu nhập/dán mã soát vé.

<a name="req-tech-01"></a>

### TECH-01 — 3 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC11](task-briefs/tuan-1.md#w1-n5-ac11), [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC04](task-briefs/tuan-2.md#w2-n5-ac04)

<a name="req-tech-02"></a>

### TECH-02 — 6 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC15](task-briefs/tuan-1.md#w1-n5-ac15), [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18), [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC06](task-briefs/tuan-2.md#w2-n5-ac06)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC03](task-briefs/tuan-3.md#w3-n5-ac03), [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04)

<a name="req-tech-03"></a>

### TECH-03 — 7 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC28](task-briefs/tuan-2.md#w2-n3-ac28)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC06](task-briefs/tuan-2.md#w2-n5-ac06), [W2-N5-AC07](task-briefs/tuan-2.md#w2-n5-ac07), [W2-N5-AC15](task-briefs/tuan-2.md#w2-n5-ac15)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC19](task-briefs/tuan-3.md#w3-n1-ac19)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04)

<a name="req-tech-04"></a>

### TECH-04 — 8 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC28](task-briefs/tuan-2.md#w2-n3-ac28)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC06](task-briefs/tuan-2.md#w2-n5-ac06)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC06](task-briefs/tuan-3.md#w3-n2-ac06)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04), [W3-N5-AC07](task-briefs/tuan-3.md#w3-n5-ac07), [W3-N5-AC25](task-briefs/tuan-3.md#w3-n5-ac25)

<a name="req-tech-05"></a>

### TECH-05 — 11 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC12](task-briefs/tuan-2.md#w2-n4-ac12), [W2-N4-AC13](task-briefs/tuan-2.md#w2-n4-ac13), [W2-N4-AC14](task-briefs/tuan-2.md#w2-n4-ac14), [W2-N4-AC15](task-briefs/tuan-2.md#w2-n4-ac15)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC06](task-briefs/tuan-2.md#w2-n5-ac06), [W2-N5-AC07](task-briefs/tuan-2.md#w2-n5-ac07)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC14](task-briefs/tuan-3.md#w3-n4-ac14), [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15), [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04)

<a name="req-tech-06"></a>

### TECH-06 — 5 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC28](task-briefs/tuan-2.md#w2-n3-ac28)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC06](task-briefs/tuan-2.md#w2-n5-ac06)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04), [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14)

<a name="req-tech-07"></a>

### TECH-07 — 5 AC

- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC02](task-briefs/tuan-1.md#w1-n4-ac02)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC10](task-briefs/tuan-1.md#w1-n5-ac10), [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18), [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC09](task-briefs/tuan-2.md#w2-n5-ac09)

<a name="req-tech-08"></a>

### TECH-08 — 6 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC09](task-briefs/tuan-1.md#w1-n5-ac09), [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18), [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC10](task-briefs/tuan-2.md#w2-n2-ac10)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC04](task-briefs/tuan-2.md#w2-n3-ac04)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC09](task-briefs/tuan-2.md#w2-n5-ac09)

<a name="req-tech-09"></a>

### TECH-09 — 12 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC06](task-briefs/tuan-1.md#w1-n5-ac06), [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18), [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC12](task-briefs/tuan-2.md#w2-n1-ac12)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09), [W2-N2-AC17](task-briefs/tuan-2.md#w2-n2-ac17)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC02](task-briefs/tuan-2.md#w2-n3-ac02)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC10](task-briefs/tuan-2.md#w2-n4-ac10)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC04](task-briefs/tuan-2.md#w2-n5-ac04), [W2-N5-AC05](task-briefs/tuan-2.md#w2-n5-ac05)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC01](task-briefs/tuan-3.md#w3-n3-ac01)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC02](task-briefs/tuan-3.md#w3-n5-ac02)

<a name="req-tech-10"></a>

### TECH-10 — 2 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07)

<a name="req-tech-11"></a>

### TECH-11 — 15 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC08](task-briefs/tuan-1.md#w1-n5-ac08), [W1-N5-AC09](task-briefs/tuan-1.md#w1-n5-ac09), [W1-N5-AC10](task-briefs/tuan-1.md#w1-n5-ac10), [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07), [W2-N1-AC20](task-briefs/tuan-2.md#w2-n1-ac20)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC04](task-briefs/tuan-2.md#w2-n5-ac04), [W2-N5-AC09](task-briefs/tuan-2.md#w2-n5-ac09)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC25](task-briefs/tuan-3.md#w3-n1-ac25)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC06](task-briefs/tuan-3.md#w3-n4-ac06), [W3-N4-AC12](task-briefs/tuan-3.md#w3-n4-ac12)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC17](task-briefs/tuan-3.md#w3-n5-ac17), [W3-N5-AC18](task-briefs/tuan-3.md#w3-n5-ac18), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC23](task-briefs/tuan-3.md#w3-n5-ac23)

<a name="req-db-01"></a>

### DB-01 — 17 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC05](task-briefs/tuan-1.md#w1-n2-ac05), [W1-N2-AC06](task-briefs/tuan-1.md#w1-n2-ac06), [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC06](task-briefs/tuan-1.md#w1-n5-ac06), [W1-N5-AC09](task-briefs/tuan-1.md#w1-n5-ac09), [W1-N5-AC19](task-briefs/tuan-1.md#w1-n5-ac19)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC03](task-briefs/tuan-2.md#w2-n1-ac03), [W2-N1-AC21](task-briefs/tuan-2.md#w2-n1-ac21)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09), [W2-N2-AC10](task-briefs/tuan-2.md#w2-n2-ac10), [W2-N2-AC11](task-briefs/tuan-2.md#w2-n2-ac11)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC04](task-briefs/tuan-2.md#w2-n3-ac04)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC09](task-briefs/tuan-2.md#w2-n4-ac09)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC09](task-briefs/tuan-2.md#w2-n5-ac09)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC16](task-briefs/tuan-3.md#w3-n2-ac16)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC02](task-briefs/tuan-3.md#w3-n5-ac02), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22)

<a name="req-db-02"></a>

### DB-02 — 19 AC

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC04](task-briefs/tuan-1.md#w1-n3-ac04), [W1-N3-AC15](task-briefs/tuan-1.md#w1-n3-ac15)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC07](task-briefs/tuan-1.md#w1-n4-ac07), [W1-N4-AC08](task-briefs/tuan-1.md#w1-n4-ac08)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC14](task-briefs/tuan-2.md#w2-n1-ac14), [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC03](task-briefs/tuan-2.md#w2-n3-ac03), [W2-N3-AC04](task-briefs/tuan-2.md#w2-n3-ac04), [W2-N3-AC05](task-briefs/tuan-2.md#w2-n3-ac05), [W2-N3-AC25](task-briefs/tuan-2.md#w2-n3-ac25)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC03](task-briefs/tuan-2.md#w2-n4-ac03), [W2-N4-AC09](task-briefs/tuan-2.md#w2-n4-ac09)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC15](task-briefs/tuan-3.md#w3-n1-ac15), [W3-N1-AC16](task-briefs/tuan-3.md#w3-n1-ac16)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC05](task-briefs/tuan-3.md#w3-n3-ac05), [W3-N3-AC09](task-briefs/tuan-3.md#w3-n3-ac09), [W3-N3-AC10](task-briefs/tuan-3.md#w3-n3-ac10)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC04](task-briefs/tuan-3.md#w3-n4-ac04)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC02](task-briefs/tuan-3.md#w3-n5-ac02)

<a name="req-db-03"></a>

### DB-03 — 19 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC12](task-briefs/tuan-1.md#w1-n2-ac12)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC06](task-briefs/tuan-1.md#w1-n4-ac06), [W1-N4-AC09](task-briefs/tuan-1.md#w1-n4-ac09), [W1-N4-AC15](task-briefs/tuan-1.md#w1-n4-ac15), [W1-N4-AC16](task-briefs/tuan-1.md#w1-n4-ac16), [W1-N4-AC17](task-briefs/tuan-1.md#w1-n4-ac17)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC14](task-briefs/tuan-2.md#w2-n2-ac14)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC22](task-briefs/tuan-2.md#w2-n3-ac22)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC11](task-briefs/tuan-2.md#w2-n4-ac11)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC03](task-briefs/tuan-3.md#w3-n2-ac03), [W3-N2-AC05](task-briefs/tuan-3.md#w3-n2-ac05), [W3-N2-AC08](task-briefs/tuan-3.md#w3-n2-ac08)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02), [W3-N3-AC03](task-briefs/tuan-3.md#w3-n3-ac03), [W3-N3-AC06](task-briefs/tuan-3.md#w3-n3-ac06), [W3-N3-AC07](task-briefs/tuan-3.md#w3-n3-ac07)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC02](task-briefs/tuan-3.md#w3-n4-ac02), [W3-N4-AC03](task-briefs/tuan-3.md#w3-n4-ac03), [W3-N4-AC09](task-briefs/tuan-3.md#w3-n4-ac09)

<a name="req-db-04"></a>

### DB-04 — 10 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC02](task-briefs/tuan-1.md#w1-n2-ac02), [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11), [W1-N2-AC12](task-briefs/tuan-1.md#w1-n2-ac12)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC03](task-briefs/tuan-2.md#w2-n2-ac03), [W2-N2-AC08](task-briefs/tuan-2.md#w2-n2-ac08), [W2-N2-AC12](task-briefs/tuan-2.md#w2-n2-ac12), [W2-N2-AC14](task-briefs/tuan-2.md#w2-n2-ac14), [W2-N2-AC16](task-briefs/tuan-2.md#w2-n2-ac16)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC04](task-briefs/tuan-3.md#w3-n2-ac04), [W3-N2-AC08](task-briefs/tuan-3.md#w3-n2-ac08)

<a name="req-db-05"></a>

### DB-05 — 50 AC

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC06](task-briefs/tuan-1.md#w1-n3-ac06), [W1-N3-AC08](task-briefs/tuan-1.md#w1-n3-ac08), [W1-N3-AC09](task-briefs/tuan-1.md#w1-n3-ac09), [W1-N3-AC10](task-briefs/tuan-1.md#w1-n3-ac10), [W1-N3-AC14](task-briefs/tuan-1.md#w1-n3-ac14), [W1-N3-AC16](task-briefs/tuan-1.md#w1-n3-ac16), [W1-N3-AC17](task-briefs/tuan-1.md#w1-n3-ac17), [W1-N3-AC18](task-briefs/tuan-1.md#w1-n3-ac18), [W1-N3-AC19](task-briefs/tuan-1.md#w1-n3-ac19), [W1-N3-AC21](task-briefs/tuan-1.md#w1-n3-ac21), [W1-N3-AC22](task-briefs/tuan-1.md#w1-n3-ac22), [W1-N3-AC23](task-briefs/tuan-1.md#w1-n3-ac23), [W1-N3-AC24](task-briefs/tuan-1.md#w1-n3-ac24), [W1-N3-AC25](task-briefs/tuan-1.md#w1-n3-ac25), [W1-N3-AC26](task-briefs/tuan-1.md#w1-n3-ac26), [W1-N3-AC27](task-briefs/tuan-1.md#w1-n3-ac27), [W1-N3-AC29](task-briefs/tuan-1.md#w1-n3-ac29)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC18](task-briefs/tuan-2.md#w2-n2-ac18)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC04](task-briefs/tuan-2.md#w2-n3-ac04), [W2-N3-AC07](task-briefs/tuan-2.md#w2-n3-ac07), [W2-N3-AC08](task-briefs/tuan-2.md#w2-n3-ac08), [W2-N3-AC09](task-briefs/tuan-2.md#w2-n3-ac09), [W2-N3-AC10](task-briefs/tuan-2.md#w2-n3-ac10), [W2-N3-AC12](task-briefs/tuan-2.md#w2-n3-ac12), [W2-N3-AC13](task-briefs/tuan-2.md#w2-n3-ac13), [W2-N3-AC14](task-briefs/tuan-2.md#w2-n3-ac14), [W2-N3-AC16](task-briefs/tuan-2.md#w2-n3-ac16), [W2-N3-AC17](task-briefs/tuan-2.md#w2-n3-ac17), [W2-N3-AC18](task-briefs/tuan-2.md#w2-n3-ac18), [W2-N3-AC20](task-briefs/tuan-2.md#w2-n3-ac20), [W2-N3-AC21](task-briefs/tuan-2.md#w2-n3-ac21), [W2-N3-AC24](task-briefs/tuan-2.md#w2-n3-ac24), [W2-N3-AC25](task-briefs/tuan-2.md#w2-n3-ac25), [W2-N3-AC27](task-briefs/tuan-2.md#w2-n3-ac27)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC14](task-briefs/tuan-3.md#w3-n2-ac14), [W3-N2-AC15](task-briefs/tuan-3.md#w3-n2-ac15)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02), [W3-N3-AC04](task-briefs/tuan-3.md#w3-n3-ac04), [W3-N3-AC07](task-briefs/tuan-3.md#w3-n3-ac07), [W3-N3-AC08](task-briefs/tuan-3.md#w3-n3-ac08), [W3-N3-AC09](task-briefs/tuan-3.md#w3-n3-ac09), [W3-N3-AC12](task-briefs/tuan-3.md#w3-n3-ac12), [W3-N3-AC13](task-briefs/tuan-3.md#w3-n3-ac13), [W3-N3-AC14](task-briefs/tuan-3.md#w3-n3-ac14), [W3-N3-AC15](task-briefs/tuan-3.md#w3-n3-ac15), [W3-N3-AC16](task-briefs/tuan-3.md#w3-n3-ac16), [W3-N3-AC17](task-briefs/tuan-3.md#w3-n3-ac17), [W3-N3-AC18](task-briefs/tuan-3.md#w3-n3-ac18)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC03](task-briefs/tuan-3.md#w3-n4-ac03), [W3-N4-AC09](task-briefs/tuan-3.md#w3-n4-ac09)

<a name="req-db-06"></a>

### DB-06 — 17 AC

- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC04](task-briefs/tuan-1.md#w1-n4-ac04), [W1-N4-AC13](task-briefs/tuan-1.md#w1-n4-ac13), [W1-N4-AC17](task-briefs/tuan-1.md#w1-n4-ac17)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC20](task-briefs/tuan-2.md#w2-n1-ac20), [W2-N1-AC21](task-briefs/tuan-2.md#w2-n1-ac21)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC02](task-briefs/tuan-2.md#w2-n4-ac02), [W2-N4-AC05](task-briefs/tuan-2.md#w2-n4-ac05), [W2-N4-AC06](task-briefs/tuan-2.md#w2-n4-ac06), [W2-N4-AC07](task-briefs/tuan-2.md#w2-n4-ac07), [W2-N4-AC08](task-briefs/tuan-2.md#w2-n4-ac08), [W2-N4-AC11](task-briefs/tuan-2.md#w2-n4-ac11)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC26](task-briefs/tuan-3.md#w3-n1-ac26)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC03](task-briefs/tuan-3.md#w3-n4-ac03), [W3-N4-AC04](task-briefs/tuan-3.md#w3-n4-ac04), [W3-N4-AC05](task-briefs/tuan-3.md#w3-n4-ac05), [W3-N4-AC08](task-briefs/tuan-3.md#w3-n4-ac08), [W3-N4-AC12](task-briefs/tuan-3.md#w3-n4-ac12)

<a name="req-db-07"></a>

### DB-07 — 8 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC01](task-briefs/tuan-1.md#w1-n2-ac01)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC01](task-briefs/tuan-1.md#w1-n3-ac01)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC01](task-briefs/tuan-2.md#w2-n2-ac01), [W2-N2-AC03](task-briefs/tuan-2.md#w2-n2-ac03)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC01](task-briefs/tuan-3.md#w3-n2-ac01), [W3-N2-AC02](task-briefs/tuan-3.md#w3-n2-ac02), [W3-N2-AC10](task-briefs/tuan-3.md#w3-n2-ac10)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC20](task-briefs/tuan-3.md#w3-n3-ac20)

<a name="req-db-08"></a>

### DB-08 — 6 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC02](task-briefs/tuan-1.md#w1-n2-ac02), [W1-N2-AC09](task-briefs/tuan-1.md#w1-n2-ac09), [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC03](task-briefs/tuan-2.md#w2-n2-ac03), [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC04](task-briefs/tuan-3.md#w3-n2-ac04)

<a name="req-db-09"></a>

### DB-09 — 18 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC03](task-briefs/tuan-1.md#w1-n1-ac03), [W1-N1-AC04](task-briefs/tuan-1.md#w1-n1-ac04), [W1-N1-AC05](task-briefs/tuan-1.md#w1-n1-ac05), [W1-N1-AC18](task-briefs/tuan-1.md#w1-n1-ac18), [W1-N1-AC19](task-briefs/tuan-1.md#w1-n1-ac19)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC08](task-briefs/tuan-2.md#w2-n1-ac08), [W2-N1-AC09](task-briefs/tuan-2.md#w2-n1-ac09), [W2-N1-AC10](task-briefs/tuan-2.md#w2-n1-ac10), [W2-N1-AC13](task-briefs/tuan-2.md#w2-n1-ac13), [W2-N1-AC20](task-briefs/tuan-2.md#w2-n1-ac20)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC11](task-briefs/tuan-2.md#w2-n5-ac11)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC06](task-briefs/tuan-3.md#w3-n1-ac06), [W3-N1-AC07](task-briefs/tuan-3.md#w3-n1-ac07), [W3-N1-AC13](task-briefs/tuan-3.md#w3-n1-ac13), [W3-N1-AC25](task-briefs/tuan-3.md#w3-n1-ac25)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC05](task-briefs/tuan-3.md#w3-n5-ac05), [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09), [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10)

<a name="req-api-01"></a>

### API-01 — 10 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC05](task-briefs/tuan-1.md#w1-n2-ac05), [W1-N2-AC07](task-briefs/tuan-1.md#w1-n2-ac07), [W1-N2-AC09](task-briefs/tuan-1.md#w1-n2-ac09), [W1-N2-AC10](task-briefs/tuan-1.md#w1-n2-ac10), [W1-N2-AC13](task-briefs/tuan-1.md#w1-n2-ac13), [W1-N2-AC14](task-briefs/tuan-1.md#w1-n2-ac14)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC02](task-briefs/tuan-2.md#w2-n2-ac02), [W2-N2-AC05](task-briefs/tuan-2.md#w2-n2-ac05), [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC06](task-briefs/tuan-3.md#w3-n2-ac06)

<a name="req-api-02"></a>

### API-02 — 43 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC05](task-briefs/tuan-1.md#w1-n2-ac05), [W1-N2-AC10](task-briefs/tuan-1.md#w1-n2-ac10)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03), [W1-N3-AC05](task-briefs/tuan-1.md#w1-n3-ac05), [W1-N3-AC07](task-briefs/tuan-1.md#w1-n3-ac07), [W1-N3-AC08](task-briefs/tuan-1.md#w1-n3-ac08), [W1-N3-AC09](task-briefs/tuan-1.md#w1-n3-ac09), [W1-N3-AC12](task-briefs/tuan-1.md#w1-n3-ac12), [W1-N3-AC16](task-briefs/tuan-1.md#w1-n3-ac16), [W1-N3-AC17](task-briefs/tuan-1.md#w1-n3-ac17), [W1-N3-AC18](task-briefs/tuan-1.md#w1-n3-ac18), [W1-N3-AC19](task-briefs/tuan-1.md#w1-n3-ac19), [W1-N3-AC20](task-briefs/tuan-1.md#w1-n3-ac20), [W1-N3-AC21](task-briefs/tuan-1.md#w1-n3-ac21)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC02](task-briefs/tuan-2.md#w2-n3-ac02), [W2-N3-AC03](task-briefs/tuan-2.md#w2-n3-ac03), [W2-N3-AC05](task-briefs/tuan-2.md#w2-n3-ac05), [W2-N3-AC06](task-briefs/tuan-2.md#w2-n3-ac06), [W2-N3-AC07](task-briefs/tuan-2.md#w2-n3-ac07), [W2-N3-AC08](task-briefs/tuan-2.md#w2-n3-ac08), [W2-N3-AC09](task-briefs/tuan-2.md#w2-n3-ac09), [W2-N3-AC10](task-briefs/tuan-2.md#w2-n3-ac10), [W2-N3-AC16](task-briefs/tuan-2.md#w2-n3-ac16), [W2-N3-AC17](task-briefs/tuan-2.md#w2-n3-ac17), [W2-N3-AC18](task-briefs/tuan-2.md#w2-n3-ac18), [W2-N3-AC19](task-briefs/tuan-2.md#w2-n3-ac19), [W2-N3-AC20](task-briefs/tuan-2.md#w2-n3-ac20), [W2-N3-AC28](task-briefs/tuan-2.md#w2-n3-ac28)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC14](task-briefs/tuan-2.md#w2-n5-ac14), [W2-N5-AC15](task-briefs/tuan-2.md#w2-n5-ac15), [W2-N5-AC16](task-briefs/tuan-2.md#w2-n5-ac16), [W2-N5-AC17](task-briefs/tuan-2.md#w2-n5-ac17), [W2-N5-AC18](task-briefs/tuan-2.md#w2-n5-ac18), [W2-N5-AC19](task-briefs/tuan-2.md#w2-n5-ac19)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC01](task-briefs/tuan-3.md#w3-n3-ac01), [W3-N3-AC09](task-briefs/tuan-3.md#w3-n3-ac09), [W3-N3-AC12](task-briefs/tuan-3.md#w3-n3-ac12), [W3-N3-AC13](task-briefs/tuan-3.md#w3-n3-ac13), [W3-N3-AC14](task-briefs/tuan-3.md#w3-n3-ac14), [W3-N3-AC18](task-briefs/tuan-3.md#w3-n3-ac18), [W3-N3-AC20](task-briefs/tuan-3.md#w3-n3-ac20)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC11](task-briefs/tuan-3.md#w3-n4-ac11), [W3-N4-AC13](task-briefs/tuan-3.md#w3-n4-ac13)

<a name="req-api-03"></a>

### API-03 — 52 AC

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03), [W1-N3-AC05](task-briefs/tuan-1.md#w1-n3-ac05), [W1-N3-AC06](task-briefs/tuan-1.md#w1-n3-ac06), [W1-N3-AC10](task-briefs/tuan-1.md#w1-n3-ac10), [W1-N3-AC19](task-briefs/tuan-1.md#w1-n3-ac19), [W1-N3-AC21](task-briefs/tuan-1.md#w1-n3-ac21), [W1-N3-AC22](task-briefs/tuan-1.md#w1-n3-ac22), [W1-N3-AC23](task-briefs/tuan-1.md#w1-n3-ac23), [W1-N3-AC24](task-briefs/tuan-1.md#w1-n3-ac24), [W1-N3-AC25](task-briefs/tuan-1.md#w1-n3-ac25), [W1-N3-AC26](task-briefs/tuan-1.md#w1-n3-ac26), [W1-N3-AC27](task-briefs/tuan-1.md#w1-n3-ac27), [W1-N3-AC28](task-briefs/tuan-1.md#w1-n3-ac28), [W1-N3-AC29](task-briefs/tuan-1.md#w1-n3-ac29), [W1-N3-AC30](task-briefs/tuan-1.md#w1-n3-ac30)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC11](task-briefs/tuan-1.md#w1-n4-ac11), [W1-N4-AC12](task-briefs/tuan-1.md#w1-n4-ac12), [W1-N4-AC16](task-briefs/tuan-1.md#w1-n4-ac16)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC06](task-briefs/tuan-2.md#w2-n1-ac06)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC02](task-briefs/tuan-2.md#w2-n3-ac02), [W2-N3-AC12](task-briefs/tuan-2.md#w2-n3-ac12), [W2-N3-AC13](task-briefs/tuan-2.md#w2-n3-ac13), [W2-N3-AC14](task-briefs/tuan-2.md#w2-n3-ac14), [W2-N3-AC15](task-briefs/tuan-2.md#w2-n3-ac15), [W2-N3-AC20](task-briefs/tuan-2.md#w2-n3-ac20), [W2-N3-AC21](task-briefs/tuan-2.md#w2-n3-ac21), [W2-N3-AC25](task-briefs/tuan-2.md#w2-n3-ac25), [W2-N3-AC27](task-briefs/tuan-2.md#w2-n3-ac27), [W2-N3-AC28](task-briefs/tuan-2.md#w2-n3-ac28)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC03](task-briefs/tuan-2.md#w2-n4-ac03), [W2-N4-AC07](task-briefs/tuan-2.md#w2-n4-ac07), [W2-N4-AC09](task-briefs/tuan-2.md#w2-n4-ac09), [W2-N4-AC12](task-briefs/tuan-2.md#w2-n4-ac12), [W2-N4-AC13](task-briefs/tuan-2.md#w2-n4-ac13), [W2-N4-AC14](task-briefs/tuan-2.md#w2-n4-ac14)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC03](task-briefs/tuan-3.md#w3-n1-ac03)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC15](task-briefs/tuan-3.md#w3-n2-ac15)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC01](task-briefs/tuan-3.md#w3-n3-ac01), [W3-N3-AC04](task-briefs/tuan-3.md#w3-n3-ac04), [W3-N3-AC07](task-briefs/tuan-3.md#w3-n3-ac07), [W3-N3-AC08](task-briefs/tuan-3.md#w3-n3-ac08), [W3-N3-AC15](task-briefs/tuan-3.md#w3-n3-ac15), [W3-N3-AC16](task-briefs/tuan-3.md#w3-n3-ac16), [W3-N3-AC17](task-briefs/tuan-3.md#w3-n3-ac17), [W3-N3-AC18](task-briefs/tuan-3.md#w3-n3-ac18)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC07](task-briefs/tuan-3.md#w3-n4-ac07), [W3-N4-AC08](task-briefs/tuan-3.md#w3-n4-ac08), [W3-N4-AC09](task-briefs/tuan-3.md#w3-n4-ac09), [W3-N4-AC11](task-briefs/tuan-3.md#w3-n4-ac11), [W3-N4-AC13](task-briefs/tuan-3.md#w3-n4-ac13), [W3-N4-AC14](task-briefs/tuan-3.md#w3-n4-ac14), [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15)

<a name="req-api-04"></a>

### API-04 — 34 AC

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC10](task-briefs/tuan-1.md#w1-n3-ac10)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC03](task-briefs/tuan-1.md#w1-n4-ac03), [W1-N4-AC04](task-briefs/tuan-1.md#w1-n4-ac04), [W1-N4-AC05](task-briefs/tuan-1.md#w1-n4-ac05), [W1-N4-AC06](task-briefs/tuan-1.md#w1-n4-ac06), [W1-N4-AC07](task-briefs/tuan-1.md#w1-n4-ac07), [W1-N4-AC09](task-briefs/tuan-1.md#w1-n4-ac09), [W1-N4-AC11](task-briefs/tuan-1.md#w1-n4-ac11), [W1-N4-AC12](task-briefs/tuan-1.md#w1-n4-ac12), [W1-N4-AC15](task-briefs/tuan-1.md#w1-n4-ac15), [W1-N4-AC16](task-briefs/tuan-1.md#w1-n4-ac16)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC21](task-briefs/tuan-2.md#w2-n1-ac21)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC21](task-briefs/tuan-2.md#w2-n3-ac21), [W2-N3-AC22](task-briefs/tuan-2.md#w2-n3-ac22)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC03](task-briefs/tuan-2.md#w2-n4-ac03), [W2-N4-AC05](task-briefs/tuan-2.md#w2-n4-ac05), [W2-N4-AC06](task-briefs/tuan-2.md#w2-n4-ac06), [W2-N4-AC07](task-briefs/tuan-2.md#w2-n4-ac07), [W2-N4-AC08](task-briefs/tuan-2.md#w2-n4-ac08), [W2-N4-AC10](task-briefs/tuan-2.md#w2-n4-ac10), [W2-N4-AC11](task-briefs/tuan-2.md#w2-n4-ac11)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC05](task-briefs/tuan-3.md#w3-n2-ac05)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC02](task-briefs/tuan-3.md#w3-n3-ac02), [W3-N3-AC03](task-briefs/tuan-3.md#w3-n3-ac03), [W3-N3-AC06](task-briefs/tuan-3.md#w3-n3-ac06), [W3-N3-AC07](task-briefs/tuan-3.md#w3-n3-ac07)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC01](task-briefs/tuan-3.md#w3-n4-ac01), [W3-N4-AC02](task-briefs/tuan-3.md#w3-n4-ac02), [W3-N4-AC03](task-briefs/tuan-3.md#w3-n4-ac03), [W3-N4-AC04](task-briefs/tuan-3.md#w3-n4-ac04), [W3-N4-AC05](task-briefs/tuan-3.md#w3-n4-ac05), [W3-N4-AC09](task-briefs/tuan-3.md#w3-n4-ac09), [W3-N4-AC12](task-briefs/tuan-3.md#w3-n4-ac12), [W3-N4-AC14](task-briefs/tuan-3.md#w3-n4-ac14)

<a name="req-api-05"></a>

### API-05 — 14 AC

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC07](task-briefs/tuan-1.md#w1-n3-ac07), [W1-N3-AC13](task-briefs/tuan-1.md#w1-n3-ac13)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC11](task-briefs/tuan-2.md#w2-n3-ac11), [W2-N3-AC23](task-briefs/tuan-2.md#w2-n3-ac23), [W2-N3-AC26](task-briefs/tuan-2.md#w2-n3-ac26)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC15](task-briefs/tuan-2.md#w2-n4-ac15)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC04](task-briefs/tuan-3.md#w3-n1-ac04)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC10](task-briefs/tuan-3.md#w3-n3-ac10), [W3-N3-AC11](task-briefs/tuan-3.md#w3-n3-ac11)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC11](task-briefs/tuan-3.md#w3-n4-ac11), [W3-N4-AC13](task-briefs/tuan-3.md#w3-n4-ac13), [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04)

<a name="req-api-06"></a>

### API-06 — 19 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC14](task-briefs/tuan-1.md#w1-n1-ac14)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03), [W1-N3-AC05](task-briefs/tuan-1.md#w1-n3-ac05), [W1-N3-AC11](task-briefs/tuan-1.md#w1-n3-ac11), [W1-N3-AC13](task-briefs/tuan-1.md#w1-n3-ac13), [W1-N3-AC32](task-briefs/tuan-1.md#w1-n3-ac32)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC06](task-briefs/tuan-2.md#w2-n1-ac06)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC18](task-briefs/tuan-2.md#w2-n2-ac18)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC02](task-briefs/tuan-2.md#w2-n3-ac02), [W2-N3-AC03](task-briefs/tuan-2.md#w2-n3-ac03), [W2-N3-AC24](task-briefs/tuan-2.md#w2-n3-ac24)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC12](task-briefs/tuan-2.md#w2-n5-ac12)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC02](task-briefs/tuan-3.md#w3-n1-ac02)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12), [W3-N2-AC13](task-briefs/tuan-3.md#w3-n2-ac13), [W3-N2-AC14](task-briefs/tuan-3.md#w3-n2-ac14), [W3-N2-AC15](task-briefs/tuan-3.md#w3-n2-ac15)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC01](task-briefs/tuan-3.md#w3-n3-ac01)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC11](task-briefs/tuan-3.md#w3-n5-ac11)

<a name="req-api-07"></a>

### API-07 — 4 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC15](task-briefs/tuan-1.md#w1-n1-ac15)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC31](task-briefs/tuan-1.md#w1-n3-ac31)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC19](task-briefs/tuan-3.md#w3-n3-ac19)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC06](task-briefs/tuan-3.md#w3-n5-ac06)

<a name="req-api-08"></a>

### API-08 — 16 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC03](task-briefs/tuan-1.md#w1-n2-ac03), [W1-N2-AC08](task-briefs/tuan-1.md#w1-n2-ac08), [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC03](task-briefs/tuan-2.md#w2-n2-ac03), [W2-N2-AC05](task-briefs/tuan-2.md#w2-n2-ac05), [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06), [W2-N2-AC07](task-briefs/tuan-2.md#w2-n2-ac07), [W2-N2-AC08](task-briefs/tuan-2.md#w2-n2-ac08), [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09), [W2-N2-AC12](task-briefs/tuan-2.md#w2-n2-ac12), [W2-N2-AC17](task-briefs/tuan-2.md#w2-n2-ac17)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC04](task-briefs/tuan-3.md#w3-n2-ac04), [W3-N2-AC06](task-briefs/tuan-3.md#w3-n2-ac06), [W3-N2-AC07](task-briefs/tuan-3.md#w3-n2-ac07), [W3-N2-AC11](task-briefs/tuan-3.md#w3-n2-ac11), [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12)

<a name="req-api-09"></a>

### API-09 — 17 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC04](task-briefs/tuan-1.md#w1-n2-ac04), [W1-N2-AC12](task-briefs/tuan-1.md#w1-n2-ac12), [W1-N2-AC14](task-briefs/tuan-1.md#w1-n2-ac14)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC04](task-briefs/tuan-2.md#w2-n2-ac04), [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06), [W2-N2-AC13](task-briefs/tuan-2.md#w2-n2-ac13), [W2-N2-AC14](task-briefs/tuan-2.md#w2-n2-ac14), [W2-N2-AC15](task-briefs/tuan-2.md#w2-n2-ac15), [W2-N2-AC16](task-briefs/tuan-2.md#w2-n2-ac16), [W2-N2-AC17](task-briefs/tuan-2.md#w2-n2-ac17)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC03](task-briefs/tuan-3.md#w3-n2-ac03), [W3-N2-AC05](task-briefs/tuan-3.md#w3-n2-ac05), [W3-N2-AC06](task-briefs/tuan-3.md#w3-n2-ac06), [W3-N2-AC08](task-briefs/tuan-3.md#w3-n2-ac08), [W3-N2-AC11](task-briefs/tuan-3.md#w3-n2-ac11)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC03](task-briefs/tuan-3.md#w3-n4-ac03)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC07](task-briefs/tuan-3.md#w3-n5-ac07)

<a name="req-api-10"></a>

### API-10 — 29 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC03](task-briefs/tuan-1.md#w1-n1-ac03), [W1-N1-AC04](task-briefs/tuan-1.md#w1-n1-ac04), [W1-N1-AC05](task-briefs/tuan-1.md#w1-n1-ac05), [W1-N1-AC08](task-briefs/tuan-1.md#w1-n1-ac08), [W1-N1-AC10](task-briefs/tuan-1.md#w1-n1-ac10), [W1-N1-AC11](task-briefs/tuan-1.md#w1-n1-ac11), [W1-N1-AC12](task-briefs/tuan-1.md#w1-n1-ac12), [W1-N1-AC16](task-briefs/tuan-1.md#w1-n1-ac16), [W1-N1-AC17](task-briefs/tuan-1.md#w1-n1-ac17), [W1-N1-AC18](task-briefs/tuan-1.md#w1-n1-ac18)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC03](task-briefs/tuan-2.md#w2-n1-ac03), [W2-N1-AC08](task-briefs/tuan-2.md#w2-n1-ac08), [W2-N1-AC09](task-briefs/tuan-2.md#w2-n1-ac09), [W2-N1-AC10](task-briefs/tuan-2.md#w2-n1-ac10), [W2-N1-AC11](task-briefs/tuan-2.md#w2-n1-ac11), [W2-N1-AC12](task-briefs/tuan-2.md#w2-n1-ac12)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC10](task-briefs/tuan-2.md#w2-n5-ac10), [W2-N5-AC11](task-briefs/tuan-2.md#w2-n5-ac11)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC01](task-briefs/tuan-3.md#w3-n1-ac01), [W3-N1-AC04](task-briefs/tuan-3.md#w3-n1-ac04), [W3-N1-AC06](task-briefs/tuan-3.md#w3-n1-ac06), [W3-N1-AC07](task-briefs/tuan-3.md#w3-n1-ac07), [W3-N1-AC08](task-briefs/tuan-3.md#w3-n1-ac08), [W3-N1-AC13](task-briefs/tuan-3.md#w3-n1-ac13), [W3-N1-AC14](task-briefs/tuan-3.md#w3-n1-ac14)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC05](task-briefs/tuan-3.md#w3-n5-ac05), [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09), [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10), [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12)

<a name="req-api-11"></a>

### API-11 — 16 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC12](task-briefs/tuan-1.md#w1-n1-ac12), [W1-N1-AC19](task-briefs/tuan-1.md#w1-n1-ac19)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC03](task-briefs/tuan-1.md#w1-n4-ac03), [W1-N4-AC07](task-briefs/tuan-1.md#w1-n4-ac07), [W1-N4-AC11](task-briefs/tuan-1.md#w1-n4-ac11), [W1-N4-AC12](task-briefs/tuan-1.md#w1-n4-ac12), [W1-N4-AC13](task-briefs/tuan-1.md#w1-n4-ac13), [W1-N4-AC18](task-briefs/tuan-1.md#w1-n4-ac18), [W1-N4-AC19](task-briefs/tuan-1.md#w1-n4-ac19)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC13](task-briefs/tuan-2.md#w2-n1-ac13), [W2-N1-AC19](task-briefs/tuan-2.md#w2-n1-ac19), [W2-N1-AC20](task-briefs/tuan-2.md#w2-n1-ac20), [W2-N1-AC21](task-briefs/tuan-2.md#w2-n1-ac21)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC25](task-briefs/tuan-2.md#w2-n3-ac25)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC25](task-briefs/tuan-3.md#w3-n1-ac25), [W3-N1-AC26](task-briefs/tuan-3.md#w3-n1-ac26)

<a name="req-api-12"></a>

### API-12 — 23 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC10](task-briefs/tuan-1.md#w1-n1-ac10), [W1-N1-AC11](task-briefs/tuan-1.md#w1-n1-ac11)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC12](task-briefs/tuan-1.md#w1-n3-ac12), [W1-N3-AC13](task-briefs/tuan-1.md#w1-n3-ac13), [W1-N3-AC20](task-briefs/tuan-1.md#w1-n3-ac20)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC11](task-briefs/tuan-1.md#w1-n4-ac11), [W1-N4-AC12](task-briefs/tuan-1.md#w1-n4-ac12), [W1-N4-AC14](task-briefs/tuan-1.md#w1-n4-ac14)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC03](task-briefs/tuan-1.md#w1-n5-ac03), [W1-N5-AC04](task-briefs/tuan-1.md#w1-n5-ac04), [W1-N5-AC05](task-briefs/tuan-1.md#w1-n5-ac05), [W1-N5-AC08](task-briefs/tuan-1.md#w1-n5-ac08), [W1-N5-AC13](task-briefs/tuan-1.md#w1-n5-ac13), [W1-N5-AC14](task-briefs/tuan-1.md#w1-n5-ac14)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC12](task-briefs/tuan-2.md#w2-n1-ac12)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC17](task-briefs/tuan-2.md#w2-n2-ac17)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC02](task-briefs/tuan-2.md#w2-n3-ac02)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC10](task-briefs/tuan-2.md#w2-n4-ac10)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC02](task-briefs/tuan-2.md#w2-n5-ac02), [W2-N5-AC04](task-briefs/tuan-2.md#w2-n5-ac04), [W2-N5-AC05](task-briefs/tuan-2.md#w2-n5-ac05)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC02](task-briefs/tuan-3.md#w3-n5-ac02), [W3-N5-AC23](task-briefs/tuan-3.md#w3-n5-ac23)

<a name="req-sec-01"></a>

### SEC-01 — 5 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC08](task-briefs/tuan-1.md#w1-n1-ac08), [W1-N1-AC16](task-briefs/tuan-1.md#w1-n1-ac16)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC01](task-briefs/tuan-3.md#w3-n1-ac01), [W3-N1-AC09](task-briefs/tuan-3.md#w3-n1-ac09)

<a name="req-sec-02"></a>

### SEC-02 — 14 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC08](task-briefs/tuan-1.md#w1-n1-ac08), [W1-N1-AC17](task-briefs/tuan-1.md#w1-n1-ac17)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC04](task-briefs/tuan-2.md#w2-n1-ac04), [W2-N1-AC05](task-briefs/tuan-2.md#w2-n1-ac05), [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07), [W2-N1-AC09](task-briefs/tuan-2.md#w2-n1-ac09)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC11](task-briefs/tuan-2.md#w2-n5-ac11)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC01](task-briefs/tuan-3.md#w3-n1-ac01), [W3-N1-AC04](task-briefs/tuan-3.md#w3-n1-ac04), [W3-N1-AC06](task-briefs/tuan-3.md#w3-n1-ac06), [W3-N1-AC09](task-briefs/tuan-3.md#w3-n1-ac09), [W3-N1-AC14](task-briefs/tuan-3.md#w3-n1-ac14)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10), [W3-N5-AC12](task-briefs/tuan-3.md#w3-n5-ac12)

<a name="req-sec-03"></a>

### SEC-03 — 27 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC06](task-briefs/tuan-1.md#w1-n1-ac06), [W1-N1-AC07](task-briefs/tuan-1.md#w1-n1-ac07), [W1-N1-AC13](task-briefs/tuan-1.md#w1-n1-ac13), [W1-N1-AC14](task-briefs/tuan-1.md#w1-n1-ac14), [W1-N1-AC16](task-briefs/tuan-1.md#w1-n1-ac16)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC07](task-briefs/tuan-1.md#w1-n3-ac07)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC06](task-briefs/tuan-2.md#w2-n1-ac06), [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07), [W2-N1-AC08](task-briefs/tuan-2.md#w2-n1-ac08), [W2-N1-AC09](task-briefs/tuan-2.md#w2-n1-ac09)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06), [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09), [W2-N2-AC18](task-briefs/tuan-2.md#w2-n2-ac18)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC11](task-briefs/tuan-2.md#w2-n3-ac11), [W2-N3-AC19](task-briefs/tuan-2.md#w2-n3-ac19), [W2-N3-AC26](task-briefs/tuan-2.md#w2-n3-ac26)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC02](task-briefs/tuan-3.md#w3-n1-ac02), [W3-N1-AC03](task-briefs/tuan-3.md#w3-n1-ac03), [W3-N1-AC04](task-briefs/tuan-3.md#w3-n1-ac04), [W3-N1-AC06](task-briefs/tuan-3.md#w3-n1-ac06), [W3-N1-AC09](task-briefs/tuan-3.md#w3-n1-ac09), [W3-N1-AC14](task-briefs/tuan-3.md#w3-n1-ac14)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC08](task-briefs/tuan-3.md#w3-n2-ac08), [W3-N2-AC13](task-briefs/tuan-3.md#w3-n2-ac13), [W3-N2-AC16](task-briefs/tuan-3.md#w3-n2-ac16)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC11](task-briefs/tuan-3.md#w3-n5-ac11)

<a name="req-sec-04"></a>

### SEC-04 — 3 AC

- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC10](task-briefs/tuan-3.md#w3-n2-ac10)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC06](task-briefs/tuan-3.md#w3-n4-ac06)

<a name="req-sec-05"></a>

### SEC-05 — 7 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC08](task-briefs/tuan-1.md#w1-n1-ac08)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC04](task-briefs/tuan-2.md#w2-n1-ac04), [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC02](task-briefs/tuan-2.md#w2-n5-ac02)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC01](task-briefs/tuan-3.md#w3-n1-ac01), [W3-N1-AC05](task-briefs/tuan-3.md#w3-n1-ac05), [W3-N1-AC09](task-briefs/tuan-3.md#w3-n1-ac09)

<a name="req-sec-06"></a>

### SEC-06 — 10 AC

- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07), [W2-N1-AC16](task-briefs/tuan-2.md#w2-n1-ac16)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC06](task-briefs/tuan-2.md#w2-n3-ac06)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC08](task-briefs/tuan-2.md#w2-n4-ac08), [W2-N4-AC11](task-briefs/tuan-2.md#w2-n4-ac11)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC09](task-briefs/tuan-2.md#w2-n5-ac09)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC17](task-briefs/tuan-3.md#w3-n1-ac17), [W3-N1-AC18](task-briefs/tuan-3.md#w3-n1-ac18)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC13](task-briefs/tuan-3.md#w3-n3-ac13)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC04](task-briefs/tuan-3.md#w3-n4-ac04)

<a name="req-sec-07"></a>

### SEC-07 — 7 AC

- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC10](task-briefs/tuan-1.md#w1-n4-ac10)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC04](task-briefs/tuan-2.md#w2-n4-ac04), [W2-N4-AC08](task-briefs/tuan-2.md#w2-n4-ac08), [W2-N4-AC09](task-briefs/tuan-2.md#w2-n4-ac09)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC01](task-briefs/tuan-3.md#w3-n4-ac01), [W3-N4-AC02](task-briefs/tuan-3.md#w3-n4-ac02), [W3-N4-AC05](task-briefs/tuan-3.md#w3-n4-ac05)

<a name="req-sec-08"></a>

### SEC-08 — 7 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC09](task-briefs/tuan-1.md#w1-n1-ac09), [W1-N1-AC16](task-briefs/tuan-1.md#w1-n1-ac16)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC11](task-briefs/tuan-2.md#w2-n1-ac11)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC10](task-briefs/tuan-2.md#w2-n2-ac10)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC08](task-briefs/tuan-3.md#w3-n1-ac08), [W3-N1-AC09](task-briefs/tuan-3.md#w3-n1-ac09), [W3-N1-AC11](task-briefs/tuan-3.md#w3-n1-ac11)

<a name="req-sec-09"></a>

### SEC-09 — 20 AC

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC04](task-briefs/tuan-1.md#w1-n3-ac04)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC06](task-briefs/tuan-1.md#w1-n5-ac06), [W1-N5-AC07](task-briefs/tuan-1.md#w1-n5-ac07), [W1-N5-AC17](task-briefs/tuan-1.md#w1-n5-ac17)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC13](task-briefs/tuan-2.md#w2-n1-ac13), [W2-N1-AC14](task-briefs/tuan-2.md#w2-n1-ac14), [W2-N1-AC15](task-briefs/tuan-2.md#w2-n1-ac15), [W2-N1-AC21](task-briefs/tuan-2.md#w2-n1-ac21)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC11](task-briefs/tuan-2.md#w2-n2-ac11)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC03](task-briefs/tuan-2.md#w2-n3-ac03), [W2-N3-AC25](task-briefs/tuan-2.md#w2-n3-ac25)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC03](task-briefs/tuan-2.md#w2-n5-ac03), [W2-N5-AC09](task-briefs/tuan-2.md#w2-n5-ac09)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC09](task-briefs/tuan-3.md#w3-n1-ac09), [W3-N1-AC11](task-briefs/tuan-3.md#w3-n1-ac11), [W3-N1-AC15](task-briefs/tuan-3.md#w3-n1-ac15), [W3-N1-AC16](task-briefs/tuan-3.md#w3-n1-ac16)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC06](task-briefs/tuan-3.md#w3-n4-ac06)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC02](task-briefs/tuan-3.md#w3-n5-ac02), [W3-N5-AC18](task-briefs/tuan-3.md#w3-n5-ac18)

<a name="req-qa-01"></a>

### QA-01 — 10 AC

- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC14](task-briefs/tuan-2.md#w2-n1-ac14)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC08](task-briefs/tuan-2.md#w2-n3-ac08), [W2-N3-AC12](task-briefs/tuan-2.md#w2-n3-ac12)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC09](task-briefs/tuan-2.md#w2-n4-ac09)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC04](task-briefs/tuan-2.md#w2-n5-ac04), [W2-N5-AC08](task-briefs/tuan-2.md#w2-n5-ac08)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC14](task-briefs/tuan-3.md#w3-n5-ac14), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)

<a name="req-qa-02"></a>

### QA-02 — 24 AC

- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC14](task-briefs/tuan-1.md#w1-n3-ac14)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC03](task-briefs/tuan-2.md#w2-n1-ac03), [W2-N1-AC07](task-briefs/tuan-2.md#w2-n1-ac07), [W2-N1-AC09](task-briefs/tuan-2.md#w2-n1-ac09)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC09](task-briefs/tuan-2.md#w2-n2-ac09), [W2-N2-AC10](task-briefs/tuan-2.md#w2-n2-ac10), [W2-N2-AC18](task-briefs/tuan-2.md#w2-n2-ac18)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC05](task-briefs/tuan-2.md#w2-n3-ac05), [W2-N3-AC09](task-briefs/tuan-2.md#w2-n3-ac09), [W2-N3-AC10](task-briefs/tuan-2.md#w2-n3-ac10), [W2-N3-AC11](task-briefs/tuan-2.md#w2-n3-ac11), [W2-N3-AC13](task-briefs/tuan-2.md#w2-n3-ac13), [W2-N3-AC19](task-briefs/tuan-2.md#w2-n3-ac19), [W2-N3-AC24](task-briefs/tuan-2.md#w2-n3-ac24), [W2-N3-AC27](task-briefs/tuan-2.md#w2-n3-ac27)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC09](task-briefs/tuan-2.md#w2-n4-ac09)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC04](task-briefs/tuan-2.md#w2-n5-ac04), [W2-N5-AC08](task-briefs/tuan-2.md#w2-n5-ac08), [W2-N5-AC09](task-briefs/tuan-2.md#w2-n5-ac09)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC06](task-briefs/tuan-3.md#w3-n1-ac06), [W3-N1-AC09](task-briefs/tuan-3.md#w3-n1-ac09), [W3-N1-AC10](task-briefs/tuan-3.md#w3-n1-ac10)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC03](task-briefs/tuan-3.md#w3-n3-ac03)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)

<a name="req-qa-03"></a>

### QA-03 — 16 AC

- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC12](task-briefs/tuan-2.md#w2-n4-ac12), [W2-N4-AC13](task-briefs/tuan-2.md#w2-n4-ac13), [W2-N4-AC14](task-briefs/tuan-2.md#w2-n4-ac14), [W2-N4-AC15](task-briefs/tuan-2.md#w2-n4-ac15)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC08](task-briefs/tuan-2.md#w2-n5-ac08), [W2-N5-AC10](task-briefs/tuan-2.md#w2-n5-ac10), [W2-N5-AC11](task-briefs/tuan-2.md#w2-n5-ac11), [W2-N5-AC12](task-briefs/tuan-2.md#w2-n5-ac12), [W2-N5-AC13](task-briefs/tuan-2.md#w2-n5-ac13)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC07](task-briefs/tuan-3.md#w3-n4-ac07), [W3-N4-AC14](task-briefs/tuan-3.md#w3-n4-ac14), [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15), [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10), [W3-N5-AC13](task-briefs/tuan-3.md#w3-n5-ac13), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)

<a name="req-qa-04"></a>

### QA-04 — 16 AC

- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC08](task-briefs/tuan-2.md#w2-n5-ac08)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC13](task-briefs/tuan-3.md#w3-n1-ac13), [W3-N1-AC14](task-briefs/tuan-3.md#w3-n1-ac14)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC11](task-briefs/tuan-3.md#w3-n2-ac11), [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC07](task-briefs/tuan-3.md#w3-n4-ac07), [W3-N4-AC11](task-briefs/tuan-3.md#w3-n4-ac11), [W3-N4-AC13](task-briefs/tuan-3.md#w3-n4-ac13), [W3-N4-AC14](task-briefs/tuan-3.md#w3-n4-ac14), [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC01](task-briefs/tuan-3.md#w3-n5-ac01), [W3-N5-AC08](task-briefs/tuan-3.md#w3-n5-ac08), [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09), [W3-N5-AC11](task-briefs/tuan-3.md#w3-n5-ac11), [W3-N5-AC21](task-briefs/tuan-3.md#w3-n5-ac21), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)

<a name="req-qa-05"></a>

### QA-05 — 3 AC

- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC04](task-briefs/tuan-2.md#w2-n5-ac04)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC19](task-briefs/tuan-3.md#w3-n5-ac19), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)

<a name="req-qa-06"></a>

### QA-06 — 17 AC

- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC01](task-briefs/tuan-1.md#w1-n2-ac01)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC01](task-briefs/tuan-1.md#w1-n3-ac01)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC01](task-briefs/tuan-1.md#w1-n5-ac01)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC17](task-briefs/tuan-2.md#w2-n1-ac17)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC01](task-briefs/tuan-2.md#w2-n2-ac01)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC06](task-briefs/tuan-2.md#w2-n5-ac06)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC19](task-briefs/tuan-3.md#w3-n1-ac19), [W3-N1-AC20](task-briefs/tuan-3.md#w3-n1-ac20), [W3-N1-AC21](task-briefs/tuan-3.md#w3-n1-ac21), [W3-N1-AC22](task-briefs/tuan-3.md#w3-n1-ac22)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC01](task-briefs/tuan-3.md#w3-n2-ac01), [W3-N2-AC02](task-briefs/tuan-3.md#w3-n2-ac02), [W3-N2-AC10](task-briefs/tuan-3.md#w3-n2-ac10)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC20](task-briefs/tuan-3.md#w3-n3-ac20)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC01](task-briefs/tuan-3.md#w3-n5-ac01), [W3-N5-AC25](task-briefs/tuan-3.md#w3-n5-ac25)

<a name="req-qa-07"></a>

### QA-07 — 13 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC16](task-briefs/tuan-1.md#w1-n5-ac16)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC12](task-briefs/tuan-2.md#w2-n4-ac12), [W2-N4-AC13](task-briefs/tuan-2.md#w2-n4-ac13), [W2-N4-AC14](task-briefs/tuan-2.md#w2-n4-ac14), [W2-N4-AC15](task-briefs/tuan-2.md#w2-n4-ac15)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC13](task-briefs/tuan-2.md#w2-n5-ac13), [W2-N5-AC14](task-briefs/tuan-2.md#w2-n5-ac14)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC04](task-briefs/tuan-3.md#w3-n1-ac04)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC03](task-briefs/tuan-3.md#w3-n5-ac03), [W3-N5-AC10](task-briefs/tuan-3.md#w3-n5-ac10), [W3-N5-AC15](task-briefs/tuan-3.md#w3-n5-ac15), [W3-N5-AC20](task-briefs/tuan-3.md#w3-n5-ac20)

<a name="req-rep-01"></a>

### REP-01 — 10 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC06](task-briefs/tuan-1.md#w1-n1-ac06), [W1-N1-AC13](task-briefs/tuan-1.md#w1-n1-ac13), [W1-N1-AC16](task-briefs/tuan-1.md#w1-n1-ac16)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC33](task-briefs/tuan-1.md#w1-n3-ac33)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC01](task-briefs/tuan-1.md#w1-n5-ac01), [W1-N5-AC20](task-briefs/tuan-1.md#w1-n5-ac20), [W1-N5-AC22](task-briefs/tuan-1.md#w1-n5-ac22)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC01](task-briefs/tuan-2.md#w2-n5-ac01)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC01](task-briefs/tuan-3.md#w3-n5-ac01), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)

<a name="req-rep-02"></a>

### REP-02 — 11 AC

- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC02](task-briefs/tuan-1.md#w1-n4-ac02)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC01](task-briefs/tuan-1.md#w1-n5-ac01), [W1-N5-AC22](task-briefs/tuan-1.md#w1-n5-ac22)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC17](task-briefs/tuan-2.md#w2-n1-ac17)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC20](task-briefs/tuan-3.md#w3-n1-ac20), [W3-N1-AC22](task-briefs/tuan-3.md#w3-n1-ac22), [W3-N1-AC23](task-briefs/tuan-3.md#w3-n1-ac23)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC16](task-briefs/tuan-3.md#w3-n4-ac16)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC03](task-briefs/tuan-3.md#w3-n5-ac03), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24), [W3-N5-AC25](task-briefs/tuan-3.md#w3-n5-ac25)

<a name="req-rep-03"></a>

### REP-03 — 11 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC03](task-briefs/tuan-1.md#w1-n1-ac03)
- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC06](task-briefs/tuan-1.md#w1-n2-ac06), [W1-N2-AC11](task-briefs/tuan-1.md#w1-n2-ac11)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC03](task-briefs/tuan-1.md#w1-n3-ac03), [W1-N3-AC05](task-briefs/tuan-1.md#w1-n3-ac05), [W1-N3-AC15](task-briefs/tuan-1.md#w1-n3-ac15)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC03](task-briefs/tuan-1.md#w1-n4-ac03), [W1-N4-AC14](task-briefs/tuan-1.md#w1-n4-ac14), [W1-N4-AC19](task-briefs/tuan-1.md#w1-n4-ac19)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC09](task-briefs/tuan-3.md#w3-n2-ac09)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)

<a name="req-rep-04"></a>

### REP-04 — 3 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC18](task-briefs/tuan-1.md#w1-n5-ac18)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC16](task-briefs/tuan-3.md#w3-n5-ac16), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)

<a name="req-rep-05"></a>

### REP-05 — 2 AC

- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC15](task-briefs/tuan-1.md#w1-n5-ac15)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)

<a name="req-rep-06"></a>

### REP-06 — 6 AC

- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC22](task-briefs/tuan-3.md#w3-n1-ac22), [W3-N1-AC23](task-briefs/tuan-3.md#w3-n1-ac23)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC01](task-briefs/tuan-3.md#w3-n2-ac01), [W3-N2-AC09](task-briefs/tuan-3.md#w3-n2-ac09)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC10](task-briefs/tuan-3.md#w3-n4-ac10)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24)

<a name="req-rep-07"></a>

### REP-07 — 28 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC01](task-briefs/tuan-1.md#w1-n1-ac01), [W1-N1-AC02](task-briefs/tuan-1.md#w1-n1-ac02)
- [W1-N2 — bảng kết quả](#w1-n2-evidence): [W1-N2-AC09](task-briefs/tuan-1.md#w1-n2-ac09)
- [W1-N3 — bảng kết quả](#w1-n3-evidence): [W1-N3-AC02](task-briefs/tuan-1.md#w1-n3-ac02), [W1-N3-AC04](task-briefs/tuan-1.md#w1-n3-ac04)
- [W1-N4 — bảng kết quả](#w1-n4-evidence): [W1-N4-AC01](task-briefs/tuan-1.md#w1-n4-ac01)
- [W1-N5 — bảng kết quả](#w1-n5-evidence): [W1-N5-AC02](task-briefs/tuan-1.md#w1-n5-ac02), [W1-N5-AC12](task-briefs/tuan-1.md#w1-n5-ac12), [W1-N5-AC21](task-briefs/tuan-1.md#w1-n5-ac21)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC01](task-briefs/tuan-2.md#w2-n1-ac01), [W2-N1-AC02](task-briefs/tuan-2.md#w2-n1-ac02), [W2-N1-AC18](task-briefs/tuan-2.md#w2-n1-ac18)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC19](task-briefs/tuan-2.md#w2-n2-ac19)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC01](task-briefs/tuan-2.md#w2-n3-ac01), [W2-N3-AC29](task-briefs/tuan-2.md#w2-n3-ac29)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC01](task-briefs/tuan-2.md#w2-n4-ac01), [W2-N4-AC16](task-briefs/tuan-2.md#w2-n4-ac16)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC09](task-briefs/tuan-2.md#w2-n5-ac09), [W2-N5-AC20](task-briefs/tuan-2.md#w2-n5-ac20)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC12](task-briefs/tuan-3.md#w3-n1-ac12), [W3-N1-AC24](task-briefs/tuan-3.md#w3-n1-ac24)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC17](task-briefs/tuan-3.md#w3-n2-ac17)
- [W3-N3 — bảng kết quả](#w3-n3-evidence): [W3-N3-AC21](task-briefs/tuan-3.md#w3-n3-ac21)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC17](task-briefs/tuan-3.md#w3-n4-ac17)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC17](task-briefs/tuan-3.md#w3-n5-ac17), [W3-N5-AC22](task-briefs/tuan-3.md#w3-n5-ac22), [W3-N5-AC24](task-briefs/tuan-3.md#w3-n5-ac24), [W3-N5-AC26](task-briefs/tuan-3.md#w3-n5-ac26)

<a name="req-fr-guest"></a>

### FR-GUEST — 7 AC

- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC15](task-briefs/tuan-2.md#w2-n3-ac15)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC12](task-briefs/tuan-2.md#w2-n4-ac12), [W2-N4-AC15](task-briefs/tuan-2.md#w2-n4-ac15)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC11](task-briefs/tuan-3.md#w3-n4-ac11), [W3-N4-AC14](task-briefs/tuan-3.md#w3-n4-ac14), [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04)

<a name="req-fr-customer"></a>

### FR-CUSTOMER — 10 AC

- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC03](task-briefs/tuan-2.md#w2-n1-ac03)
- [W2-N3 — bảng kết quả](#w2-n3-evidence): [W2-N3-AC15](task-briefs/tuan-2.md#w2-n3-ac15)
- [W2-N4 — bảng kết quả](#w2-n4-evidence): [W2-N4-AC12](task-briefs/tuan-2.md#w2-n4-ac12), [W2-N4-AC15](task-briefs/tuan-2.md#w2-n4-ac15)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC04](task-briefs/tuan-3.md#w3-n1-ac04), [W3-N1-AC13](task-briefs/tuan-3.md#w3-n1-ac13)
- [W3-N4 — bảng kết quả](#w3-n4-evidence): [W3-N4-AC13](task-briefs/tuan-3.md#w3-n4-ac13), [W3-N4-AC14](task-briefs/tuan-3.md#w3-n4-ac14), [W3-N4-AC15](task-briefs/tuan-3.md#w3-n4-ac15)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04)

<a name="req-fr-staff"></a>

### FR-STAFF — 9 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC14](task-briefs/tuan-1.md#w1-n1-ac14)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC06](task-briefs/tuan-2.md#w2-n1-ac06)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC12](task-briefs/tuan-2.md#w2-n5-ac12)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC02](task-briefs/tuan-3.md#w3-n1-ac02), [W3-N1-AC14](task-briefs/tuan-3.md#w3-n1-ac14)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12), [W3-N2-AC13](task-briefs/tuan-3.md#w3-n2-ac13)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04), [W3-N5-AC11](task-briefs/tuan-3.md#w3-n5-ac11)

<a name="req-fr-manager"></a>

### FR-MANAGER — 4 AC

- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC06](task-briefs/tuan-2.md#w2-n2-ac06), [W2-N2-AC08](task-briefs/tuan-2.md#w2-n2-ac08)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC12](task-briefs/tuan-3.md#w3-n2-ac12)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04)

<a name="req-fr-admin"></a>

### FR-ADMIN — 10 AC

- [W1-N1 — bảng kết quả](#w1-n1-evidence): [W1-N1-AC18](task-briefs/tuan-1.md#w1-n1-ac18)
- [W2-N1 — bảng kết quả](#w2-n1-evidence): [W2-N1-AC08](task-briefs/tuan-2.md#w2-n1-ac08)
- [W2-N2 — bảng kết quả](#w2-n2-evidence): [W2-N2-AC05](task-briefs/tuan-2.md#w2-n2-ac05)
- [W2-N5 — bảng kết quả](#w2-n5-evidence): [W2-N5-AC10](task-briefs/tuan-2.md#w2-n5-ac10)
- [W3-N1 — bảng kết quả](#w3-n1-evidence): [W3-N1-AC14](task-briefs/tuan-3.md#w3-n1-ac14)
- [W3-N2 — bảng kết quả](#w3-n2-evidence): [W3-N2-AC11](task-briefs/tuan-3.md#w3-n2-ac11)
- [W3-N5 — bảng kết quả](#w3-n5-evidence): [W3-N5-AC04](task-briefs/tuan-3.md#w3-n5-ac04), [W3-N5-AC05](task-briefs/tuan-3.md#w3-n5-ac05), [W3-N5-AC06](task-briefs/tuan-3.md#w3-n5-ac06), [W3-N5-AC09](task-briefs/tuan-3.md#w3-n5-ac09)
