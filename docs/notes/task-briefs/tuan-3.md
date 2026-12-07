# Phiếu giao việc Tuần 3 · Tích hợp API thật, hồi quy và triển khai (kế hoạch 3 tuần)

### Phạm vi và quy ước

- Các API viết tương đối với `/api/v1` trừ `/health`.
- Dấu ngoặc nhọn giữa tên file là các file riêng có cùng thư mục.
- File đã có thì sửa, file mới thì tạo khi module cần.
- Các file kiểm thử module ở `services/<dịch-vụ>/test/`.
- Giữ DB test tách môi trường cloud.
- Frontend do AI sinh, N5 nghiệm thu và lắp ghép.

### Phụ thuộc trong tuần

- N1/N4 ghép xác thực email;
- N2/N3 thống nhất số liệu;
- N3/N4 ghép payment, refund và vé;
- N5 gen UI quản trị còn lại và tích hợp toàn bộ màn hình với API thật; hoàn tất E2E, CI và deploy Free.

### Milestone bàn giao và phối hợp

- **Ngày 1–2:** ghép API thật, N4 deploy thử Payment/Notification, N5 deploy thử Core/SPA; N2/N3 đo API baseline, N5 đo web baseline.
- **Ngày 3–4:** hoàn thiện frontend N5, N1 E2E Auth, N2 Admin/Operations (N3 hỗ trợ), N4 Guest (N5 hỗ trợ), N5 Customer; kiểm bảo mật.
- **Ngày 5:** **feature freeze**, không thêm scope.
- **Ngày 6–7:** sửa lỗi, hồi quy, đo final với cùng manifest/phương pháp và nghiệm thu cloud/CI; PDF/video/thuyết trình ngoài plan, vẫn lưu evidence.

Theo dõi [ma trận truy vết](../requirement-traceability.md) và [bảng kết quả theo AC](../ac-evidence.md). Mỗi task đánh số AC liên tục từ AC01; PR ghi AC ID → mã yêu cầu → test/minh chứng → kết quả. Chỉ tick khi chính AC đạt. Mỗi AC phải có test hoặc minh chứng tương ứng; phân biệt mock, API thật và kiểm thử hồi quy.

### Nguồn contract

- [Database Contract](../../design/database-contract.md)
- [Core OpenAPI](../../../contracts/openapi.core.json)
- [Payment OpenAPI](../../../contracts/openapi.payment.json)
- [Notification OpenAPI](../../../contracts/openapi.notification.json)
- [tiêu chí nghiệm thu chung](../../design/yeu-cau-bat-buoc-va-nghiem-thu.md)

Cơ chế credential HMAC, key rotation và email action outbox được quy định tại Database Contract mục 3.2.

<a name="w3-n1"></a>

## N1 · Ghép email, session và quyền

- **Task ID:** `W3-N1`
- **Nhánh:** `feat/auth-integration`
- **Review:** N4 + N3.

- **Task tuần 3:** N1 tích hợp Auth/Notification, session/logout/role, kiểm bảo mật và viết E2E đăng ký–verify–login/staff activation bằng API thật.
- **Ranh giới FE:** N1 chỉ review nghiệp vụ frontend, cung cấp API/fixture/test case; **không gen hoặc sửa mã nguồn frontend**. Unit và API integration test vẫn do N1 làm theo module.

### File giao việc

- `services/api/src/modules/auth/{routes,service}.js`
- `services/api/src/modules/users/service.js`
- `services/api/src/app.js`
- `contracts/openapi.core.json`

- `tests/e2e/auth.spec.*` — N1 viết E2E Auth/activation

### API hoặc màn hình

- POST /auth/register, /auth/email-verifications, /auth/login, /auth/refresh, /auth/logout;
- GET /me;
- quyền booking/operations.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W3-N1](../ac-evidence.md#w3-n1-evidence)

#### Tích hợp và nghiệm thu API thật

<a name="w3-n1-ac01"></a>

- [ ] **W3-N1-AC01** — Test logout qua Core thật với Origin hợp lệ: HTTP 200 và Set-Cookie xóa refresh cookie đúng Path.

<a name="w3-n1-ac02"></a>

- [ ] **W3-N1-AC02** — Sau logout, toàn bộ refresh family tương ứng bị đánh dấu thu hồi trong DB.

<a name="w3-n1-ac03"></a>

- [ ] **W3-N1-AC03** — Gửi lại refresh token cũ của family trả 401.

<a name="w3-n1-ac04"></a>

- [ ] **W3-N1-AC04** — Phối hợp N5 kiểm client xóa access token trong memory, UI chuyển sang chưa đăng nhập, không tự refresh bằng phiên đã thu hồi.

<a name="w3-n1-ac05"></a>

- [ ] **W3-N1-AC05** — Access JWT đã phát trước logout có thể còn hiệu lực đến exp (tối đa 15 phút), vẫn kiểm auth_version, quyền và trạng thái hiện hành.

<a name="w3-n1-ac06"></a>

- [ ] **W3-N1-AC06** — Kịch bản 401/403/404 khớp quyền và phạm vi rạp.

<a name="w3-n1-ac07"></a>

- [ ] **W3-N1-AC07** — Staff/Manager không đọc dữ liệu rạp khác.

> Phạm vi / lưu ý: API-05/10.

<a name="w3-n1-ac08"></a>

- [ ] **W3-N1-AC08** — Role vận hành bị từ chối khi checkout như Customer.

<a name="w3-n1-ac09"></a>

- [ ] **W3-N1-AC09** — Staff chỉ đọc được danh sách suất vận hành thuộc rạp mình.

<a name="w3-n1-ac10"></a>

- [ ] **W3-N1-AC10** — UI verify/reset/profile hiển thị lỗi, Customer autofill /me không tự gộp Guest, sai chủ 404, token cũ sau reset/lock không refresh.

<a name="w3-n1-ac11"></a>

- [ ] **W3-N1-AC11** — Refresh cookie hoạt động qua HTTPS/same-origin đúng thuộc tính đã chốt.

#### Hồi quy, kiểm thử và phát hành

**File kiểm thử và bàn giao:**

- `services/api/test/auth.test.js`
- `services/api/test/authorization.test.js`
- `docs/evidence/auth.md`

<a name="w3-n1-ac12"></a>

- [ ] **W3-N1-AC12** — Hồi quy ba endpoint tạo/kích hoạt/gửi lại lời mời Staff/Manager theo API-10.

<a name="w3-n1-ac13"></a>

- [ ] **W3-N1-AC13** — Hồi quy token kích hoạt TTL 24h, chỉ dùng thành công một lần.

<a name="w3-n1-ac14"></a>

- [ ] **W3-N1-AC14** — Hồi quy từ chối chuyển Customer thành tài khoản vận hành.

<a name="w3-n1-ac15"></a>

- [ ] **W3-N1-AC15** — Hồi quy response User đúng DTO, không lộ password/hash/refresh token.

<a name="w3-n1-ac16"></a>

- [ ] **W3-N1-AC16** — Có bảng ca JWT hết hạn/sai, refresh dùng lại, Origin sai và rạp sai.

<a name="w3-n1-ac17"></a>

- [ ] **W3-N1-AC17** — Test chạy qua CI trên DB test.

<a name="w3-n1-ac18"></a>

- [ ] **W3-N1-AC18** — Minh chứng public không lộ cookie/token.

<a name="w3-n1-ac19"></a>

- [ ] **W3-N1-AC19** — Đủ tài khoản demo theo vai trò.

<a name="w3-n1-ac20"></a>

- [ ] **W3-N1-AC20** — Minh chứng SEC-01..03/05/08 và QA-01/02: tamper, expired, alg none, claims sai.

<a name="w3-n1-ac21"></a>

- [ ] **W3-N1-AC21** — Refresh reuse/reset/lock, Origin, IDOR, DTO, secret không lộ.

<a name="w3-n1-ac22"></a>

- [ ] **W3-N1-AC22** — Test kích hoạt Staff/Manager hết hạn/replay/role/rạp và TTL.

<a name="w3-n1-ac23"></a>

- [ ] **W3-N1-AC23** — Tài khoản vận hành không checkout, Staff đọc đúng rạp không ghi.

#### E2E đăng ký và kích hoạt

<a name="w3-n1-ac24"></a>

- [ ] **W3-N1-AC24** — N1 viết Playwright E2E đăng ký Customer → verify email demo → login, lỗi/session/role trên Compose API thật; dùng shared fixtures N5, không sửa frontend.

<a name="w3-n1-ac25"></a>

- [ ] **W3-N1-AC25** — N1 viết E2E Admin tạo Staff/Manager → email kích hoạt → login đúng role/rạp và token hết hạn/replay; N5 hỗ trợ UI/runner.

<a name="w3-n2"></a>

## N2 · Vận hành suất và số liệu báo cáo

- **Task ID:** `W3-N2`
- **Nhánh:** `feat/sales-reporting`
- **Review:** N3 + N5.

- **Task tuần 3:** N2 vận hành suất/report, đối soát/query/performance API baseline/final; viết E2E setup/Admin CRUD và vận hành/check-in (N3 hỗ trợ fixture/test case).
- **Ranh giới FE:** N2 chỉ review nghiệp vụ frontend, cung cấp API/fixture/test case; **không gen hoặc sửa mã nguồn frontend**. Unit và API integration test vẫn do N2 làm theo module.

### File giao việc

- `docs/evidence/perf/t3-baseline-api-list.md` và kết quả raw/EXPLAIN; README Reporting cập nhật lệnh test
- `services/api/src/modules/reporting/{routes,service,repository}.js`
- `services/api/src/modules/showtimes/{routes,service}.js`
- `contracts/openapi.core.json`

- `tests/e2e/admin.spec.*`, `tests/e2e/operations.spec.*` — N2 viết E2E

### API hoặc màn hình

- GET /operations/reports/sales;
- PUT /operations/showtimes/{showtimeId}/status;
- GET /showtimes.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W3-N2](../ac-evidence.md#w3-n2-evidence)

#### Baseline và tích hợp API thật

> Phạm vi / lưu ý: Ghi issue nếu trượt 200 ms. Owner N2 xử lý.

<a name="w3-n2-ac01"></a>

- [ ] **W3-N2-AC01** — Đầu Tuần 3 đo baseline API list bằng script N2 và manifest cố định, 5 warm-up + 30 warm/3 cold, lưu `docs/evidence/perf/t3-baseline-api-list.md`, raw/median/p95/EXPLAIN.

<a name="w3-n2-ac02"></a>

- [ ] **W3-N2-AC02** — Đối chiếu đơn có combo hoàn toàn bộ, callback lặp và thu muộn/thừa hoàn tiền.

<a name="w3-n2-ac03"></a>

- [ ] **W3-N2-AC03** — Khoảng dọn 15 phút và chuyển trạng thái thủ công đúng thời gian.

<a name="w3-n2-ac04"></a>

- [ ] **W3-N2-AC04** — Với ca mismatch receiver của W3-N3/W3-N4, N2 đọc report API thật cùng filter trước/sau, assert tiền thu/hoàn ròng, số vé và occupancy không đổi.

<a name="w3-n2-ac05"></a>

- [ ] **W3-N2-AC05** — Review autocomplete, filter rạp/ngày/format/giờ, Admin CRUD và dashboard Recharts đúng phạm vi.

#### Hồi quy, kiểm thử và phát hành

**File kiểm thử và bàn giao:**

- `services/api/test/catalog.test.js`
- `services/api/test/reporting.test.js`
- `docs/evidence/data-and-perf.md`

<a name="w3-n2-ac06"></a>

- [ ] **W3-N2-AC06** — Cuối Tuần 3 đo final API list cùng script/manifest/phương pháp, lưu `docs/evidence/perf/t3-final-api-list.md` và so sánh baseline/final raw/EXPLAIN.

<a name="w3-n2-ac07"></a>

- [ ] **W3-N2-AC07** — Hồi quy giá 0 VND được lưu và trả đúng, không bị loại khi mở bán.

<a name="w3-n2-ac08"></a>

- [ ] **W3-N2-AC08** — Đối chiếu seed và dữ liệu hủy/hoàn.

<a name="w3-n2-ac09"></a>

- [ ] **W3-N2-AC09** — Report đúng quyền và VND.

<a name="w3-n2-ac10"></a>

- [ ] **W3-N2-AC10** — Ghi kích thước dữ liệu, thời điểm đo, EXPLAIN ANALYZE và thời gian danh sách khi service đã ấm, mục tiêu dưới 200 ms.

<a name="w3-n2-ac11"></a>

- [ ] **W3-N2-AC11** — REP-03/06: ERD/table/constraint/index, EXPLAIN dữ liệu mẫu và thời gian list.

<a name="w3-n2-ac12"></a>

- [ ] **W3-N2-AC12** — Injection/sort whitelist, pagination, N+1.

<a name="w3-n2-ac13"></a>

- [ ] **W3-N2-AC13** — Lịch 15 phút đúng biên/concurrency, layout/inactive/archive.

<a name="w3-n2-ac14"></a>

- [ ] **W3-N2-AC14** — Report từ processed_payment_events, tách ròng vé/combo, ba số vé, snapshot occupancy, refund không nhân dòng.

#### E2E quản trị và vận hành

<a name="w3-n2-ac15"></a>

- [ ] **W3-N2-AC15** — N2 viết Playwright E2E thiết lập hệ thống/Admin CRUD rạp/phòng/ghế/phim/giá/combo/suất và report/quyền trên API thật; N5 cung cấp UI/fixture, không sửa frontend.

<a name="w3-n2-ac16"></a>

- [ ] **W3-N2-AC16** — N2 viết Playwright E2E vận hành suất, danh sách khán giả và check-in QR đúng/sai rạp/quét lại, camera fixture/nhập mã, assertion DB thật; N3 hỗ trợ test case/fixture, N5 UI/runner.

<a name="w3-n3"></a>

## N3 · Ghép checkout, QR và soát vé

- **Task ID:** `W3-N3`
- **Nhánh:** `feat/checkout-integration`
- **Review:** N4 + N1.

- **Task tuần 3:** N3 tích hợp checkout/QR/check-in, refund/mismatch/transaction regression và đo seats baseline/final bằng script N2; hỗ trợ test case/fixture soát vé N2.
- **Ranh giới FE:** N3 chỉ review nghiệp vụ frontend, cung cấp API/fixture/test case; **không gen hoặc sửa mã nguồn frontend**. Unit và API integration test vẫn do N3 làm theo module.

### File giao việc

- `docs/evidence/perf/t3-baseline-api-seats.md` và kết quả raw
- `services/api/src/modules/booking/{routes,service,repository}.js`
- `services/api/src/modules/tickets/{routes,service}.js`
- `services/api/src/app.js`
- `contracts/openapi.core.json`

### API hoặc màn hình

- PATCH /holds/{holdId};
- POST /bookings/{bookingId}/payments, /payments/{paymentId}/simulations, /cancellations;
- GET /bookings/{bookingId};
- POST /bookings/lookup, /ticket-check-ins;
- callback Core /internal/payment-events với N4.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W3-N3](../ac-evidence.md#w3-n3-evidence)

#### Baseline và tích hợp API thật

> Phạm vi / lưu ý: Issue nếu trượt, không sửa ngưỡng.

<a name="w3-n3-ac01"></a>

- [ ] **W3-N3-AC01** — Đầu Tuần 3 đo baseline ghế bằng script N2 với 5 warm-up + 30 warm/3 cold, lưu `docs/evidence/perf/t3-baseline-api-seats.md` và raw/median/p95/EXPLAIN; p95 warm <100ms.

<a name="w3-n3-ac02"></a>

- [ ] **W3-N3-AC02** — OpenAPI đã có X-Guest-Session, Idempotency-Key tạo hold, expectedVersion/holdVersion, paymentRequired và DTO QR.

<a name="w3-n3-ac03"></a>

- [ ] **W3-N3-AC03** — Credential helper HMAC cố định theo purpose/UUID/key version, DB hash; test purpose separation và sai mã.

<a name="w3-n3-ac04"></a>

- [ ] **W3-N3-AC04** — Core thật, DB test: booking pending_payment còn hạn, ghế held, attempt hợp lệ. POST /internal/payment-events với service auth/HMAC hợp lệ nhưng sai amountVnd trả 409 reconciliation (không phải 401/404); bookings.status/confirmed_at, payment_attempts, showtime_seats không đổi; không thêm tickets, outbox email, processed_payment_events, không gửi email vé.

<a name="w3-n3-ac05"></a>

- [ ] **W3-N3-AC05** — Ca riêng reference tồn tại nhưng không khớp attempt/booking/payment, chữ ký hợp lệ: 409 reconciliation (không phải 401/404); bookings.status/confirmed_at, payment_attempts, showtime_seats không đổi; không thêm tickets, outbox email, processed_payment_events, không gửi email vé.

<a name="w3-n3-ac06"></a>

- [ ] **W3-N3-AC06** — Ca đối chứng payload đúng được xử lý theo contract.

<a name="w3-n3-ac07"></a>

- [ ] **W3-N3-AC07** — Lưu test log và assertion DB thật; N4 cung cấp evidence sender, N2 đối chiếu report trước/sau. Không dùng mock Core làm minh chứng receiver.

<a name="w3-n3-ac08"></a>

- [ ] **W3-N3-AC08** — Tạo payment mới cùng đơn đã failed trả 409.

<a name="w3-n3-ac09"></a>

- [ ] **W3-N3-AC09** — Sau payment_failed, khách tạo hold/booking mới và thanh toán thành công nếu ghế còn khả dụng.

<a name="w3-n3-ac10"></a>

- [ ] **W3-N3-AC10** — Replay cùng actor/key/hash trả kết quả cũ, không tạo hold/booking/payment mới.

<a name="w3-n3-ac11"></a>

- [ ] **W3-N3-AC11** — Retry transport/webhook đúng identity.

<a name="w3-n3-ac12"></a>

- [ ] **W3-N3-AC12** — Success trùng không phát thêm vé.

<a name="w3-n3-ac13"></a>

- [ ] **W3-N3-AC13** — Success muộn/thừa không phát thêm vé, hoàn khoản thừa/muộn.

<a name="w3-n3-ac14"></a>

- [ ] **W3-N3-AC14** — Hủy confirmed toàn đơn đủ 120 phút gồm combo.

<a name="w3-n3-ac15"></a>

- [ ] **W3-N3-AC15** — Refund fail giữ ghế đến success.

<a name="w3-n3-ac16"></a>

- [ ] **W3-N3-AC16** — Staff gọi danh sách suất vận hành và chỉ chọn được suất thuộc rạp được phân công; không đọc suất rạp khác.

#### Hồi quy, kiểm thử và phát hành

**File kiểm thử và bàn giao:**

- `services/api/test/booking.test.js`
- `services/api/test/tickets.test.js`
- `docs/evidence/booking.md`

<a name="w3-n3-ac17"></a>

- [ ] **W3-N3-AC17** — Cuối Tuần 3 đo final API ghế với cùng script N2/manifest/phương pháp baseline; lưu `docs/evidence/perf/t3-final-api-seats.md`, raw/EXPLAIN/median/p95, đối chiếu baseline/final và mục tiêu **p95 warm <100 ms**.

<a name="w3-n3-ac18"></a>

- [ ] **W3-N3-AC18** — Đối chiếu baseline/final API ghế, median/p95 và issue/owner nếu p95 warm không đạt <100ms.

<a name="w3-n3-ac19"></a>

- [ ] **W3-N3-AC19** — Hồi quy sau tích hợp: unit/API test HMAC credential chống replay/sai mã, đúng key version/hash trong Core thật; khác AC03 về implementation helper.

<a name="w3-n3-ac20"></a>

- [ ] **W3-N3-AC20** — Tích hợp Core API thật và hồi quy cuối tuần: rotate key active nhưng vẫn tái tạo/xác thực đúng credential đã phát theo key version cũ; không lộ mã gốc.

<a name="w3-n3-ac21"></a>

- [ ] **W3-N3-AC21** — Tích hợp Core API thật và hồi quy: PATCH hold hoặc replay idempotency phải giữ nguyên credential/mã theo bản ghi gốc, không thay TTL ngoài contract.

<a name="w3-n3-ac22"></a>

- [ ] **W3-N3-AC22** — Tích hợp Core API thật và hồi quy: tái tạo QR của vé `valid` từ ticket ID/key version, không lưu raw QR trong DB.

<a name="w3-n3-ac23"></a>

- [ ] **W3-N3-AC23** — Tích hợp Core API thật và hồi quy: Guest/Customer có quyền xem lại QR của vé `valid`; QR `checked_in` hoặc `void` không trả raw token, kiểm ownership và log test.

> Phạm vi / lưu ý: Nếu trượt ghi kết quả và điều kiện.

<a name="w3-n3-ac24"></a>

- [ ] **W3-N3-AC24** — Lưu test tranh ghế: hai request cùng ghế chỉ một thành công.

<a name="w3-n3-ac25"></a>

- [ ] **W3-N3-AC25** — Lưu test giữ nhiều ghế thất bại rollback toàn bộ, không giữ một phần.

<a name="w3-n3-ac26"></a>

- [ ] **W3-N3-AC26** — Lưu test hold hết hạn được giải phóng, hold cũ không hồi sinh.

<a name="w3-n3-ac27"></a>

- [ ] **W3-N3-AC27** — Lưu test payment success đến muộn khi không còn giữ ghế: không phát vé, queue refund.

<a name="w3-n3-ac28"></a>

- [ ] **W3-N3-AC28** — Tích hợp và hồi quy Core API thật: mỗi vé chỉ check-in thành công một lần; quét/request lặp không tạo thêm check-in, có assertion DB.

<a name="w3-n3-ac29"></a>

- [ ] **W3-N3-AC29** — Kiểm thử Core API thật khi tích hợp **và hồi quy sau sửa lỗi**: không tạo ghế lẻ mới ở giữa segment, ghế sát mép vẫn hợp lệ; lưu assertions trên DB test.

<a name="w3-n3-ac30"></a>

- [ ] **W3-N3-AC30** — Hồi quy giới hạn tối đa 8 vị trí ghế trên hold.

<a name="w3-n3-ac31"></a>

- [ ] **W3-N3-AC31** — Hồi quy booking tổng 0 confirmed, phát vé theo contract, không gọi Payment.

<a name="w3-n3-ac32"></a>

- [ ] **W3-N3-AC32** — Hồi quy hủy booking free đủ điều kiện trả 200 và giải phóng ghế.

<a name="w3-n3-ac33"></a>

- [ ] **W3-N3-AC33** — Hồi quy hủy booking pending trả 200 và giải phóng ghế.

<a name="w3-n3-ac34"></a>

- [ ] **W3-N3-AC34** — Hồi quy giá chốt tại booking tính từ Core, kể cả giá 0.

<a name="w3-n3-ac35"></a>

- [ ] **W3-N3-AC35** — Test idempotency concurrent/replay 7 ngày và invariant sau retention.

<a name="w3-n3-ac36"></a>

- [ ] **W3-N3-AC36** — Hồi quy now >= expires_at: nhả ghế, không hồi sinh hold.

<a name="w3-n3-ac37"></a>

- [ ] **W3-N3-AC37** — Đổi hold atomic thành công, giữ TTL.

<a name="w3-n3-ac38"></a>

- [ ] **W3-N3-AC38** — Đổi hold lỗi rollback, giữ ghế cũ còn hiệu lực.

<a name="w3-n3-ac39"></a>

- [ ] **W3-N3-AC39** — Race đổi/giữ/tạo đơn/nhả/expiry giữ invariant.

<a name="w3-n3-ac40"></a>

- [ ] **W3-N3-AC40** — Hold converted thành booking không đổi được (409).

<a name="w3-n3-ac41"></a>

- [ ] **W3-N3-AC41** — Tích hợp Core API thật và hồi quy: Payment fail terminal nhả ghế; không tạo Payment lại trên **cùng booking đã failed** (409), cần booking mới nếu khách thử lại.

<a name="w3-n3-ac42"></a>

- [ ] **W3-N3-AC42** — Late/duplicate success xử lý refund theo contract.

<a name="w3-n3-ac43"></a>

- [ ] **W3-N3-AC43** — Tích hợp và hồi quy Admin hủy đơn theo **cùng policy** của Customer, không được override điều kiện thời gian/trạng thái; assert DB.

<a name="w3-n3-ac44"></a>

- [ ] **W3-N3-AC44** — Tích hợp Core API thật và hồi quy cuối tuần: Staff check-in hợp lệ **trong cửa sổ bắt đầu ±30 phút và trước endsAt**; ngoài cửa sổ bị từ chối đúng contract, lưu kết quả API/DB.

<a name="w3-n3-ac45"></a>

- [ ] **W3-N3-AC45** — Tích hợp và hồi quy race **hủy/soát vé**: chỉ transition hợp lệ trong transaction, không check-in vé void hoặc hủy vé đã dùng trái policy; lưu concurrency test/assertion DB.

<a name="w3-n3-ac46"></a>

- [ ] **W3-N3-AC46** — Seat API, chống giữ ảo/rate-limit và minh chứng.

<a name="w3-n4"></a>

## N4 · Webhook có xác minh, hoàn tiền và email vé

- **Task ID:** `W3-N4`
- **Nhánh:** `feat/payment-email-integration`
- **Review:** N3 + N1.

- **Task tuần 3:** N4 tích hợp Payment/Notification với Core thật, viết E2E Guest (N5 hỗ trợ), deploy Payment/Notification cloud và kiểm webhook/email/inbox.
- **Ranh giới FE:** N4 chỉ review nghiệp vụ frontend, cung cấp API/fixture/test case; **không gen hoặc sửa mã nguồn frontend**. Unit và API integration test vẫn do N4 làm theo module.

### File giao việc

- `services/payment/src/modules/webhooks/service.js`
- `services/payment/src/modules/refunds/service.js`
- `services/notification/src/modules/jobs/service.js`
- `services/{payment,notification}/src/server.js`
- `contracts/openapi.{payment,notification}.json`

- `tests/e2e/guest.spec.*`, `render.yaml` — N4 E2E Guest và deploy Payment/Notification

### API hoặc màn hình

- Core gọi Payment và Notification;
- phiên payment gửi POST /internal/payment-events;
- email verify và vé QR.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W3-N4](../ac-evidence.md#w3-n4-evidence)

#### Tích hợp và nghiệm thu API thật

<a name="w3-n4-ac01"></a>

- [ ] **W3-N4-AC01** — Review phân tích SOA và điều kiện cold/warm của N5, xác nhận số liệu liên dịch vụ không bị trộn với phép đo frontend.

> Phạm vi / lưu ý: Bằng chứng W2-N4 chỉ chứng minh sender, không thay bài tích hợp này.

<a name="w3-n4-ac02"></a>

- [ ] **W3-N4-AC02** — Dùng Payment thật gửi webhook đến Core thật.

<a name="w3-n4-ac03"></a>

- [ ] **W3-N4-AC03** — Kiểm payload, raw-body HMAC, service JWT, identity và kết quả delivery.

<a name="w3-n4-ac04"></a>

- [ ] **W3-N4-AC04** — Phối hợp N3 tạo hai fixture lỗi amount/reference với chữ ký hợp lệ, xác nhận 409 và cảnh báo reconciliation.

<a name="w3-n4-ac05"></a>

- [ ] **W3-N4-AC05** — Dẫn link test receiver của W3-N3 về booking/ghế/vé/outbox/processed events không đổi và kết quả report của W3-N2.

<a name="w3-n4-ac06"></a>

- [ ] **W3-N4-AC06** — Retry timeout/5xx giữ eventId/body/economic identity, ký timestamp mới.

<a name="w3-n4-ac07"></a>

- [ ] **W3-N4-AC07** — 409 không retry vô hạn.

<a name="w3-n4-ac08"></a>

- [ ] **W3-N4-AC08** — HMAC fail event và success muộn/thừa, refund duplicate, signature sai/stale, aud sai, tối đa 3 retry + lease/recovery sau restart/claim.

<a name="w3-n4-ac09"></a>

- [ ] **W3-N4-AC09** — Request ID xuyên REST, QR/email escape.

<a name="w3-n4-ac10"></a>

- [ ] **W3-N4-AC10** — Review UI payment pending/processing/success/failed với API thật tại W3-N5: không xác nhận chỉ từ 202, không thử lại cùng booking failed.

#### Hồi quy, kiểm thử và phát hành

**File kiểm thử và bàn giao:**

- `services/payment/test/payment.test.js`
- `services/notification/test/jobs.test.js`
- `docs/evidence/service-integration.md`

<a name="w3-n4-ac11"></a>

- [ ] **W3-N4-AC11** — Hồi quy bài tích hợp W3-N3/W3-N4: chữ ký hợp lệ nhưng amount/reference không khớp → Core thật 409, snapshot booking/attempt/ghế không đổi, không thêm vé/outbox email/processed events.

<a name="w3-n4-ac12"></a>

- [ ] **W3-N4-AC12** — Đối chiếu report trước/sau từ N2.

<a name="w3-n4-ac13"></a>

- [ ] **W3-N4-AC13** — N4 chứng minh delivery/cảnh báo/retry đúng identity, N3 chứng minh hậu điều kiện DB Core, N2 chứng minh doanh thu.

<a name="w3-n4-ac14"></a>

- [ ] **W3-N4-AC14** — Refund tự động có fixture lỗi, retry cùng refundRef.

<a name="w3-n4-ac15"></a>

- [ ] **W3-N4-AC15** — Notification xử lý đủ bốn template theo API-11: `verify_email`, `reset_password`, `staff_activation`, `ticket_issued`.

<a name="w3-n4-ac16"></a>

- [ ] **W3-N4-AC16** — Tích hợp và hồi quy event replay/duplicate: không xử lý nghiệp vụ lần hai, không tạo thêm payment projection/vé/notification, đối chiếu eventId và DB thật.

<a name="w3-n4-ac17"></a>

- [ ] **W3-N4-AC17** — Webhook chữ ký/credential sai bị từ chối, không mutate nghiệp vụ.

<a name="w3-n4-ac18"></a>

- [ ] **W3-N4-AC18** — Lỗi gửi email không làm mất trạng thái booking/ticket đã xác nhận.

<a name="w3-n4-ac19"></a>

- [ ] **W3-N4-AC19** — E2E liên dịch vụ với inbox demo: email xác thực/kích hoạt và vé thực gửi đúng người, QR hợp lệ; lưu minh chứng nhận thư/đường link hoạt động, không lộ secret.

<a name="w3-n4-ac20"></a>

- [ ] **W3-N4-AC20** — Ghi rõ phương án Free đã chạy được.

<a name="w3-n4-ac21"></a>

- [ ] **W3-N4-AC21** — API key nội bộ sai bị từ chối 401.

<a name="w3-n4-ac22"></a>

- [ ] **W3-N4-AC22** — Webhook HMAC sai hoặc timestamp quá 5 phút bị từ chối 401.

<a name="w3-n4-ac23"></a>

- [ ] **W3-N4-AC23** — Service JWT sai audience bị từ chối 401.

<a name="w3-n4-ac24"></a>

- [ ] **W3-N4-AC24** — REST timeout được xử lý theo timeout/retry contract, không treo worker hoặc tạo giao dịch trùng.

<a name="w3-n4-ac25"></a>

- [ ] **W3-N4-AC25** — Tích hợp API thật và hồi quy ca Payment fail/callback replay/thu muộn hoặc thừa, đối soát refund cùng identity, không phát vé/notification sai; có log sender/receiver.

<a name="w3-n4-ac26"></a>

- [ ] **W3-N4-AC26** — Hồi quy job retry: tối đa **3 lần retry sau lần đầu**, tổng 4 lượt tự động; không retry vô hạn khi 409 reconciliation, lưu trạng thái delivery và raw evidence.

<a name="w3-n4-ac27"></a>

- [ ] **W3-N4-AC27** — Lease hết hạn sau restart cho phép recovery đúng identity, không xử lý đồng thời trái contract.

<a name="w3-n4-ac28"></a>

- [ ] **W3-N4-AC28** — Refund lỗi không nhả ghế bán.

<a name="w3-n4-ac29"></a>

- [ ] **W3-N4-AC29** — Request ID và log không credential.

<a name="w3-n4-ac30"></a>

- [ ] **W3-N4-AC30** — REP-02/06 so sánh API key/HMAC/Ed25519.

#### E2E Guest và triển khai cloud

<a name="w3-n4-ac31"></a>

- [ ] **W3-N4-AC31** — N4 viết Playwright E2E Guest chọn suất/ghế/checkout Payment mock-service API thật → tra cứu mã/QR và hủy; N5 hỗ trợ UI/runner, N3 API/test case; không sửa frontend.

<a name="w3-n4-ac32"></a>

- [ ] **W3-N4-AC32** — N4 deploy Payment + Notification trên Render Free, smoke HTTPS/health/webhook/auth/retry/email demo; ghi URL/env mẫu, N5 quản lý env/CI và deploy Core API/SPA.

<a name="w3-n5"></a>

## N5 · Nghiệm thu giao diện AI và E2E

- **Task ID:** `W3-N5`
- **Nhánh:** `test/primary-user-journeys`
- **Review:** N1–N4 theo luồng.

- **Task tuần 3:** N5 duy nhất gen/sửa toàn bộ frontend, tích hợp API thật, viết Customer E2E, dựng/chạy/tổng hợp framework Playwright và CI, deploy Core API+SPA, quản lý Supabase/env, đo Lighthouse/CSR/SSR/bundle baseline/final.
- **Màn hình gen UI Tuần 3:** Admin CRUD rạp/phòng/ghế, thể loại/phim, giá/combo; quản lý/tạo/sửa suất chiếu và trạng thái; Staff/Manager danh sách suất vận hành và danh sách khán giả/vé theo rạp; dashboard doanh thu Recharts (ngày/rạp/phim/groupBy/totals).
- **Màn hình tích hợp API thật:** đăng ký/xác thực/đăng nhập/refresh/logout/hồ sơ, SeatMap–checkout–payment, tra cứu đơn–vé QR, Admin tạo/kích hoạt Staff/Manager, Staff quét/nhập QR check-in. Không dùng mock thay E2E thật.

### File giao việc

- `docs/evidence/perf/t3-baseline-web.md`, Lighthouse JSON và số đo CSR/SSR; bảng baseline của N2/N3
- `apps/web/src/app/router.jsx`
- `apps/web/src/features/{auth,catalog,checkout,profile,operations}/`
- `apps/web/src/api/client.js`
- `tests/e2e/` — N5 config/shared fixtures/Customer; N1 Auth, N2 Admin/Operations, N4 Guest
- `README.md`

- `tests/e2e/` — N5 Playwright config/shared helpers/Customer E2E và tổng hợp suite

### API hoặc màn hình

- Duyệt phim/lịch, quản trị cấu hình, đăng ký và xác thực, đặt vé tài khoản, đặt vé guest, vận hành và soát vé.
- Các nhóm nghiệp vụ cung cấp dữ liệu và endpoint;
- AI sinh UI, N5 kiểm thử.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W3-N5](../ac-evidence.md#w3-n5-evidence)

#### Tích hợp và nghiệm thu API thật

<a name="w3-n5-ac01"></a>

- [ ] **W3-N5-AC01** — Đầu Tuần 3 đo baseline Lighthouse desktop và CSR/SSR trên production build (3 cold/3 warm), lưu `docs/evidence/perf/t3-baseline-web.md` và raw.

<a name="w3-n5-ac02"></a>

- [ ] **W3-N5-AC02** — Đo và lưu tổng gzip initial JS/CSS của production build theo runbook.

<a name="w3-n5-ac03"></a>

- [ ] **W3-N5-AC03** — Đầu T3 tổng hợp baseline API N2/N3, lập issue/owner sửa trước feature freeze ngày 5; cuối T3 cập nhật final.

<a name="w3-n5-ac04"></a>

- [ ] **W3-N5-AC04** — Cập nhật ma trận theo PR, minh chứng và kết quả baseline thực tế.

> Phạm vi / lưu ý: Không tạo lại nền tảng từ đầu.

<a name="w3-n5-ac05"></a>

- [ ] **W3-N5-AC05** — N5 chỉ tích hợp trong CI generator/Redocly N1, script API N2, keyring N3, outbox owner module và seed; không tự sửa implementation.

<a name="w3-n5-ac06"></a>

- [ ] **W3-N5-AC06** — CI drift check xanh sau ghép module, mock không thay cho E2E thật.

<a name="w3-n5-ac07"></a>

- [ ] **W3-N5-AC07** — N5 chạy CI test key rotation/restart N3 và outbox từ owner; lỗi chuyển owner, không lộ secret.

<a name="w3-n5-ac08"></a>

- [ ] **W3-N5-AC08** — Kiểm tra 360/768/1280 px, tải lại URL và trang chia sẻ SSR.

<a name="w3-n5-ac09"></a>

- [ ] **W3-N5-AC09** — Nghiệm thu FR theo vai trò và TECH-02..06.

<a name="w3-n5-ac10"></a>

- [ ] **W3-N5-AC10** — UI payment fail hướng dẫn đặt mới.

<a name="w3-n5-ac11"></a>

- [ ] **W3-N5-AC11** — Form Admin tạo Staff/Manager gửi đúng role và cinemaId qua API thật; hiển thị kết quả tạo tài khoản và lỗi theo API-10.

<a name="w3-n5-ac12"></a>

- [ ] **W3-N5-AC12** — Admin hủy hỗ trợ qua API thật theo cùng policy, hiển thị trạng thái/kết quả.

<a name="w3-n5-ac13"></a>

- [ ] **W3-N5-AC13** — Dashboard Recharts hiển thị dữ liệu report thật, đúng chiều groupBy và totals.

<a name="w3-n5-ac14"></a>

- [ ] **W3-N5-AC14** — Tái sử dụng form/component W2-N5, không mock các endpoint nghiệp vụ trong ca nghiệm thu.

<a name="w3-n5-ac15"></a>

- [ ] **W3-N5-AC15** — N5 hoàn thiện UI Admin activation/login thật; N1 viết E2E nghiệp vụ, N5 làm UI/runner.

<a name="w3-n5-ac16"></a>

- [ ] **W3-N5-AC16** — Token kích hoạt hết hạn/dùng lại hiển thị lỗi từ API và không cho hoàn tất kích hoạt.

<a name="w3-n5-ac17"></a>

- [ ] **W3-N5-AC17** — N5 tích hợp UI Staff quét QR thật; N2 viết E2E/DB, N3 hỗ trợ fixture.

<a name="w3-n5-ac18"></a>

- [ ] **W3-N5-AC18** — N5 tích hợp UI Staff nhập QR thật; N2 viết E2E/DB.

<a name="w3-n5-ac19"></a>

- [ ] **W3-N5-AC19** — N5 hiển thị lỗi 404 QR sai rạp; N2 viết E2E/DB.

<a name="w3-n5-ac20"></a>

- [ ] **W3-N5-AC20** — N5 hiển thị lỗi 409 quét lại QR; N2 viết E2E/DB.

<a name="w3-n5-ac21"></a>

- [ ] **W3-N5-AC21** — Kiểm fallback khi camera bị từ chối/thiếu thiết bị.

<a name="w3-n5-ac22"></a>

- [ ] **W3-N5-AC22** — N1 review activation/logout, N3 review check-in, N4 review email.

<a name="w3-n5-ac23"></a>

- [ ] **W3-N5-AC23** — Lưu evidence API/E2E, phân biệt fixture camera với mock API.

> Phạm vi / lưu ý: Không assert access JWT đã phát bị vô hiệu ngay chỉ do logout.

<a name="w3-n5-ac24"></a>

- [ ] **W3-N5-AC24** — Kiểm logout với Core API thật: HTTP 200, refresh cookie bị xóa, client xóa access token RAM và protected route yêu cầu login; đối chiếu N1 evidence refresh family revoked, refresh cũ trả 401.

<a name="w3-n5-ac25"></a>

- [ ] **W3-N5-AC25** — RTL form và SeatMap (>=2 component).

<a name="w3-n5-ac26"></a>

- [ ] **W3-N5-AC26** — Reducer test kiểm các action chọn/đổi/nhả/reset ghế và combo theo state contract.

<a name="w3-n5-ac27"></a>

- [ ] **W3-N5-AC27** — WCAG/keyboard/label/alt/Intl, 360/768/1280 và admin tablet.

<a name="w3-n5-ac28"></a>

- [ ] **W3-N5-AC28** — Lưu sơ đồ route/component/Flux/state.

#### Hồi quy, kiểm thử và phát hành

**File kiểm thử và bàn giao:**

- `README.md`
- `render.yaml`
- `apps/web/vercel.json`
- `.github/workflows/verify.yml`
- `docs/evidence/release.md`

<a name="w3-n5-ac29"></a>

- [ ] **W3-N5-AC29** — Cuối T3 lưu `docs/evidence/perf/t3-final-web.md`, raw Lighthouse/CSR/SSR/bundle và so sánh baseline/final, trade-off CSR/SSR.

<a name="w3-n5-ac30"></a>

- [ ] **W3-N5-AC30** — Warm cloud smoke tách local benchmark, cold Free ghi riêng.

<a name="w3-n5-ac31"></a>

- [ ] **W3-N5-AC31** — REP-02/06 dùng số đo thật.

<a name="w3-n5-ac32"></a>

- [ ] **W3-N5-AC32** — N5 kiểm CI generator/drift N1, keyring N3, outbox owner và seed; logic sai chuyển owner module.

<a name="w3-n5-ac33"></a>

- [ ] **W3-N5-AC33** — Không còn lỗi contract/secret.

<a name="w3-n5-ac34"></a>

- [ ] **W3-N5-AC34** — Rà README cả ba service và tất cả module có lệnh test đúng.

> Phạm vi / lưu ý: Không tải video lớn vào Git.

<a name="w3-n5-ac35"></a>

- [ ] **W3-N5-AC35** — Workflow CI release chạy xanh, lưu link job.

<a name="w3-n5-ac36"></a>

- [ ] **W3-N5-AC36** — Coverage services/api đạt ít nhất 60%, có report CI.

<a name="w3-n5-ac37"></a>

- [ ] **W3-N5-AC37** — README ghi URL SPA và Swagger truy cập được.

<a name="w3-n5-ac38"></a>

- [ ] **W3-N5-AC38** — Repository cấp quyền truy cập cho người chấm.

<a name="w3-n5-ac39"></a>

- [ ] **W3-N5-AC39** — CI có báo cáo các kiểm thử QA-01..05 và kết quả thực tế.

<a name="w3-n5-ac40"></a>

- [ ] **W3-N5-AC40** — CI chạy npm audit, ghi kết quả và xử lý lỗi bảo mật theo yêu cầu.

<a name="w3-n5-ac41"></a>

- [ ] **W3-N5-AC41** — Request có body vượt giới hạn cấu hình trả `413`.

<a name="w3-n5-ac42"></a>

- [ ] **W3-N5-AC42** — Request vượt rate limit cấu hình trả 429.

<a name="w3-n5-ac43"></a>

- [ ] **W3-N5-AC43** — Initial bundle gzip không quá 250 KB theo runbook QA-06.

<a name="w3-n5-ac44"></a>

- [ ] **W3-N5-AC44** — Lighthouse Performance desktop trang chủ: trung vị ít nhất 80 theo runbook; lưu đủ số đo.

<a name="w3-n5-ac45"></a>

- [ ] **W3-N5-AC45** — Kiểm compression và cache theo QA-06; lưu header/kết quả đo.

<a name="w3-n5-ac46"></a>

- [ ] **W3-N5-AC46** — Cuối T3 đo CSR/SSR cùng phim/network/phương pháp và so sánh baseline/final.

<a name="w3-n5-ac47"></a>

- [ ] **W3-N5-AC47** — Hồi quy responsive/WCAG AA trên production build final (360/768/1280, keyboard/label/alt), lưu kết quả sau fix; khác smoke UI AC32.

> Phạm vi / lưu ý: Không ghi đạt khi chưa đo.

<a name="w3-n5-ac48"></a>

- [ ] **W3-N5-AC48** — N5 cấu hình, chạy và tổng hợp **đủ năm luồng E2E Playwright trên Compose với API thật** theo owner (N2 Admin/Operations, N1 Auth, N5 Customer, N4 Guest); lưu report/CI job, assertion và kết quả từng luồng, không thay bằng mock.

<a name="w3-n5-ac49"></a>

- [ ] **W3-N5-AC49** — N5 viết E2E Customer PATCH đổi ghế lỗi rollback, ghế cũ còn, countdown không reset.

<a name="w3-n5-ac50"></a>

- [ ] **W3-N5-AC50** — N5 viết E2E Customer booking free confirmed bỏ qua Payment, có QR.

<a name="w3-n5-ac51"></a>

- [ ] **W3-N5-AC51** — N5 viết E2E Customer hủy pending nhả ghế.

<a name="w3-n5-ac52"></a>

- [ ] **W3-N5-AC52** — N5 viết E2E Customer xem QR valid đúng quyền, used/void không lộ raw QR.

<a name="w3-n5-ac53"></a>

- [ ] **W3-N5-AC53** — N5 kiểm UI camera QR HTTPS/fallback nhập mã; N2 E2E soát vé, N3 review.

<a name="w3-n5-ac54"></a>

- [ ] **W3-N5-AC54** — Từ clone sạch, chạy Compose **thành công theo lệnh README** với SPA, ba service và PostgreSQL; health/API smoke đạt, lưu lệnh và log.

<a name="w3-n5-ac55"></a>

- [ ] **W3-N5-AC55** — N5 deploy Core API Render và SPA Vercel, SPA/Swagger public HTTPS; N4 deploy Payment/Notification, N5 env/CI.

<a name="w3-n5-ac56"></a>

- [ ] **W3-N5-AC56** — Kiểm role isolation: tài khoản DB runtime không truy cập schema ngoài quyền; API scope đúng vai trò.

<a name="w3-n5-ac57"></a>

- [ ] **W3-N5-AC57** — Hoàn tất ma trận QA/REP: từng AC có commit/PR, test/minh chứng E2E/CI/triển khai truy cập được và reviewer xác nhận; **chỉ ghi Done khi bằng chứng thực tế đạt**, không suy từ mock.

#### E2E Customer

<a name="w3-n5-ac58"></a>

- [ ] **W3-N5-AC58** — N5 viết Playwright E2E Customer API thật: login → chọn ghế/checkout paid/free → xem QR/hủy/rollback, lưu evidence; N5 tổng hợp test toàn nhóm nhưng không viết E2E Guest/Admin/Staff.

## Điều kiện chốt tuần

- Luồng API thật đăng ký/đăng nhập → duyệt phim/chọn suất → hold/checkout Guest/Customer → Payment/Notification → nhận/tra cứu QR → check-in đạt trên DB test, qua HTTPS sau deploy.
- Admin/Manager CRUD và vận hành suất, danh sách khán giả, dashboard doanh thu theo role/rạp; UI đã nối API thật.
- Test/CI/E2E và assertion DB bao phủ cạnh tranh ghế, thanh toán/hủy/hoàn, idempotency, webhook mismatch, auth/role; kết quả minh chứng kỹ thuật gắn AC.
- Compose từ clone sạch, Supabase Free, Render, Vercel và inbox email demo chạy được; không đòi mua domain/subdomain riêng.
- Kiểm responsive, accessibility, Lighthouse/bundle, API warm/cold và cập nhật traceability.
- Báo cáo PDF, video demo và thuyết trình được thực hiện riêng ngoài phân việc 3 tuần; phải giữ đầy đủ minh chứng kỹ thuật.
