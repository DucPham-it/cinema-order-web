# Phiếu giao việc Tuần 3 · Tích hợp API thật, hồi quy và triển khai (kế hoạch 3 tuần)

### Phạm vi và quy ước

- Các API viết tương đối với `/api/v1` trừ `/health`.
- Dấu ngoặc nhọn giữa tên file là các file riêng có cùng thư mục.
- File đã có thì sửa, file mới thì tạo khi module cần.
- Các file kiểm thử module ở `services/<dịch-vụ>/test/`.
- Giữ DB test tách môi trường cloud. Chỉ N5 được thao tác Render Free workspace để deploy cả Core, Payment, Notification; N2 chuẩn bị lệnh kiểm DB role/schema cloud khi cần, N5 chạy và chuyển output đã ẩn secret.
- N4/N5 cùng gen/sửa frontend đúng feature trong một SPA; N5 giữ router/shared/SeatMap/CI/cloud và duy nhất deploy.

### Phụ thuộc trong tuần

- **Mã vé:** N1 bàn giao helper Ticket public-code/HMAC bằng TICKET_SECRET và normalize (khóa HMAC cố định riêng Hold/Booking) cho N3 phát vé và N2 check-in, N2 phối hợp N3 migration Tickets; N3 bàn giao ticket fixture/immutable outbox cho N2/N1/N4/N5; N1 bàn giao Notification dedup theo ID outbox/email, N5 sở hữu form/mock/OpenAPI/CI/cloud, không sửa mã nguồn thay owner.

- N1 tích hợp Customer email verification với Notification; N4 đối chiếu hành vi trong E2E;
- N2 đo cả list/seats và thực hiện check-in; N3 cung cấp fixture/rule Booking, tối ưu query khi N2 báo chậm; N1 chịu middleware/credential.
- N4 xác minh HMAC/JWT/transport webhook rồi forward event hợp lệ cho N3 xử lý booking/ghế/vé/refund; N2 check-in và report đối chiếu.
- N5 gen/sửa UI quản trị, ghép API thật, **trực tiếp deploy Core, Payment, Notification trên Render Free và SPA Vercel** và tổng hợp CI/E2E; N4 viết Customer/Guest E2E, N1 Auth E2E và đo web, N2 Admin/Operations E2E.

**Quyền sửa file/module trong Tuần 3** tiếp tục theo [ranh giới N1–N5 ở phiếu Tuần 2](tuan-2.md). N2 độc quyền API/SQL attendees/check-in và benchmark, N3 Booking/Ticket issuance/lookup/cancel/refund, N4 Core webhook transport, UI Checkout/Payment/Bookings/Tickets và Customer/Guest E2E, N1 Core middleware/credential/app.js và web measurements; N5 chỉ sửa frontend N5/shared, Compose/CI và tổng hợp; N4 sửa Checkout/Payment/Bookings/Tickets.

### Milestone bàn giao và phối hợp

- **Giao nhận mới:** N1 → N2/N3 ticket public code/HMAC/normalize; N2 ↔ N3 migration tickets và locking; N3 → N1 immutable ticket email payload/outbox; N1–N4 → N5 schema/fixture/test. Review chéo N1↔N3 credential; N2↔N3 transaction/race; N3↔N1 Ticket payload/Notification dedup; N3↔N4 Payment event/refund; N2↔N5 form check-in; N4↔N5 Checkout/SeatMap handoff, QR/RTL/CI; N1↔N5 build/đo web.

- **Ngày 1–2:** ghép API thật; **N5 trực tiếp deploy thử Core API, Payment, Notification trên Render Free và SPA trên Vercel**; N1–N4 bàn giao env keys/health/smoke scripts, tự sửa lỗi module. N1 đo web baseline, N2 đo API list/seats baseline, N3 nhận issue Booking nếu chậm.
- **Ngày 3–4:** N4 tích hợp UI Customer/Guest vào Core API thật; N5 hoàn thiện SeatMap/shared và route exports N4, nhận issue từ N1; N1 E2E Auth/credential/413/429, N2 E2E Admin/Operations/check-in, N4 E2E Customer+Guest và security webhook; N3 hồi quy Booking/refund.
- **Ngày 5:** **feature freeze**, không thêm scope.
- **Ngày 6–7:** owner N1–N4 sửa lỗi module và tự chốt test/AC evidence; N2 đo final API list/seats, N1 đo final web (N3/N5 tối ưu khi trượt); **N5 trực tiếp release và smoke cả ba Render API cùng SPA Vercel**, tổng hợp CI/Playwright/cloud acceptance. PDF/video/thuyết trình ngoài plan, giữ evidence.

Theo dõi [ma trận truy vết](../requirement-traceability.md) và [bảng kết quả theo AC](../ac-evidence.md). Mỗi task đánh số AC liên tục từ AC01; PR ghi AC ID → mã yêu cầu → test/minh chứng → kết quả. Chỉ tick khi chính AC đạt. Mỗi AC phải có test hoặc minh chứng tương ứng; phân biệt mock, API thật và kiểm thử hồi quy.

### Nguồn contract

- [Database Contract](../../design/database-contract.md)
- [Core OpenAPI](../../../contracts/openapi.core.json)
- [Payment OpenAPI](../../../contracts/openapi.payment.json)
- [Notification OpenAPI](../../../contracts/openapi.notification.json)
- [tiêu chí nghiệm thu chung](../../design/yeu-cau-bat-buoc-va-nghiem-thu.md)

Cơ chế credential HMAC khóa cố định và email action outbox được quy định tại Database Contract mục 3.2.

<a name="w3-n1"></a>

## N1 · Auth E2E, Notification integration/delivery, Core Security và đo web

- **Task ID:** `W3-N1`
- **Nhánh:** `feat/auth-integration`
- **Được review bởi:**
  - [N3 · W3-N3](tuan-3.md#w3-n3) — Ticket HMAC public-code dùng trong Booking, immutable ticket email payload/outbox, Notification idempotency/retry/dedup; không kiểm lại toàn module N1.
  - [N4 · W3-N4](tuan-3.md#w3-n4) — Notification REST authentication/service identity và delivery contract; không test lại job nghiệp vụ.
  - [N5 · W3-N5](tuan-3.md#w3-n5) — kiểm Notification schema/tooling integration, env/health/smoke/deploy handoff và production build/method/evidence đo web; không chạy lại Notification nghiệp vụ hoặc đo thay N1.

- **Chịu trách nhiệm review:**
  - [W3-N3](tuan-3.md#w3-n3) — credential HMAC khóa cố định, authorization/scope và replay trên Core thật.
  - [W3-N4](tuan-3.md#w3-n4) — HMAC/raw body/JWT/audience, service auth và bảo mật Payment webhook.
  - [W3-N5](tuan-3.md#w3-n5) — UI Auth/direct Staff provisioning/logout, token/cookie/role/scope và CI OpenAPI generator/drift dùng schema Auth. N1 đối chiếu build/origin và issue hiệu năng web, N4/N5 sửa theo feature/shared scope nếu trượt.

- **Giới hạn review:** Chỉ review đúng phạm vi được phân công trên PR, không phải kiểm tra lại toàn bộ task của owner.

- **Task tuần 3:** N1 tích hợp Auth/session/role và Notification thật với Core qua REST xác thực, kiểm verify/reset/ticket email demo (QR canonical/chữ 4-4), dedup theo ID outbox/metadata, retry/restart/recovery, Zod/route metadata và unit/API integration evidence; bàn giao Notification README, env key names/health/smoke/config mẫu cho N5 trực tiếp deploy. N1 kiểm helper HMAC khóa cố định và Core HTTP 413/429/compression/request ID, viết Auth E2E, nộp README/fixture/test/evidence theo module. N1 trực tiếp đo Lighthouse/CSR-SSR/bundle baseline/final REP-02/06; N4 tối ưu frontend feature N4, N5 tối ưu shared/build/feature N5 và bàn giao production build, N1 đo lại.
- **Ranh giới FE/kiểm thử:** N1 chỉ review UI, không gen/sửa frontend; tự chuẩn bị fixture, README, unit/API integration tests, E2E thuộc luồng được giao và tự cập nhật AC evidence/PR của module.

- **Bàn giao kiểm thử:** N1–N4 viết, chạy và lưu evidence module/E2E/performance của mình; N5 chỉ tích hợp runner/CI và tổng hợp nghiệm thu. Nếu module fail, owner sửa; N3 sửa Booking/query chậm, N4 sửa frontend feature N4 chậm, N5 sửa shared/build/feature N5 chậm.

### File giao việc

- `scripts/perf/web*`, `docs/evidence/perf/t3-baseline-web.md`, `docs/evidence/perf/t3-final-web.md` — N1 đo và lưu raw/bảng so sánh; N5 bàn giao build, N2 manifest.
- `services/api/src/modules/auth/{routes,service}.js`
- `services/api/src/modules/users/service.js`
- `services/api/src/app.js` — Core middleware/route mounting N1
- `services/api/src/modules/credentials/crypto.js` — HMAC helper khóa cố định N1
- `services/notification/` — N1 tích hợp repository/service/jobs/delivery, ba email template, dedup/replay/recovery, README và unit/API integration tests; env key names, health/smoke/config mẫu giao N5 deploy.
- `packages/contracts/schemas/` Notification Zod/route metadata/validation tests — N1 sở hữu, N5 nhận generator/CI.
- `packages/contracts/schemas/` — N1–N3 sửa schema/route metadata theo module; **N5** sinh OpenAPI JSON và lint/drift

- `tests/e2e/auth.spec.*` — N1 viết E2E Auth/direct Staff login

### API hoặc màn hình

- POST /auth/register, /auth/email-verifications, /auth/login, /auth/refresh, /auth/logout;
- GET /me;
- PUT /me/password, PUT /admin/users/{userId}/password;
- quyền booking/operations.
- POST `/internal/notifications` — N1 tích hợp và nghiệm thu Notification thật, ba template verify/reset/ticket; không thêm endpoint mới.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W3-N1](../ac-evidence.md#w3-n1-evidence)

> **Tuần 3:** tích hợp Core/Payment/Notification API thật và hồi quy; tái chạy suite Tuần 2 khi phù hợp, không viết lại test giống nhau. Phân biệt unit, API integration, E2E/measurement và chứng cứ owner.

#### Auth/session API thật

<a name="w3-n1-ac01"></a>

- [ ] **W3-N1-AC01** — **Logout/revocation sau Core API thật.** Các ca nghiệm thu trong cùng đầu ra:
  - Test logout qua Core thật với Origin hợp lệ: HTTP 200 và Set-Cookie xóa refresh cookie đúng Path.
  - Sau logout, toàn bộ refresh family tương ứng bị đánh dấu thu hồi trong DB.
  - Gửi lại refresh token cũ của family trả 401.
  - Phối hợp N5 kiểm client xóa access token trong memory, UI chuyển sang chưa đăng nhập, không tự refresh bằng phiên đã thu hồi.
  - Access JWT đã phát trước logout có thể còn hiệu lực đến exp (tối đa 15 phút), vẫn kiểm auth_version, quyền và trạng thái hiện hành.

<a name="w3-n1-ac02"></a>

- [ ] **W3-N1-AC02** — **Role, scope, 401/403/404, Staff GET.** Các ca nghiệm thu trong cùng đầu ra:
  - Kịch bản 401/403/404 khớp quyền và phạm vi rạp.
  - Staff/Manager không đọc dữ liệu rạp khác.
  - Staff chỉ đọc được danh sách suất vận hành thuộc rạp mình.
  - Tài khoản vận hành không checkout, Staff đọc đúng rạp không ghi.

<a name="w3-n1-ac03"></a>

- [ ] **W3-N1-AC03** — **Vận hành không checkout Customer.** Role vận hành bị từ chối khi checkout như Customer.

<a name="w3-n1-ac04"></a>

- [ ] **W3-N1-AC04** — **Phối hợp N5 verify/reset/profile UI.** UI verify/reset/profile hiển thị lỗi, Customer autofill /me không tự gộp Guest, sai chủ 404, token cũ sau reset/lock không refresh.

<a name="w3-n1-ac05"></a>

- [ ] **W3-N1-AC05** — **Refresh HTTPS và same-origin.** Refresh cookie hoạt động qua HTTPS/same-origin đúng thuộc tính đã chốt.

#### Cấp tài khoản trực tiếp và bảo mật

<a name="w3-n1-ac06"></a>

- [ ] **W3-N1-AC06** — **Hồi quy tạo Staff/Manager trực tiếp và Auth policy.** Kiểm POST admin/users với password/hash/scope/role, active/login ngay và không trả secret; 401/403/409/422/disabled; loại bỏ activation endpoints/token TTL/email, Customer verify/reset vẫn chạy. Hồi quy hai API đổi/reset mật khẩu theo W2-N1-AC09 trên API thật; bcrypt, transaction/refresh race, revoke auth_version, không email.
  - Chỉ POST /admin/users tạo Staff/Manager; login trực tiếp, không còn endpoint activation/resend.
  - Test password bcrypt, account active và scope rạp đúng ngay, không trả password/hash.
  - Test password invalid, email trùng, role/rạp không hợp lệ, non-admin/disabled; Customer verify/reset vẫn còn.

<a name="w3-n1-ac07"></a>

- [ ] **W3-N1-AC07** — **Từ chối promotion Customer.** Hồi quy từ chối chuyển Customer thành tài khoản vận hành.

<a name="w3-n1-ac08"></a>

- [ ] **W3-N1-AC08** — **User DTO privacy.** Hồi quy response User đúng DTO, không lộ password/hash/refresh token.

<a name="w3-n1-ac09"></a>

- [ ] **W3-N1-AC09** — **Bộ ca JWT, Origin, IDOR, refresh reuse.** Các ca nghiệm thu trong cùng đầu ra:
  - Có bảng ca JWT hết hạn/sai, refresh dùng lại, Origin sai và rạp sai.
  - Minh chứng SEC-01..03/05/08 và QA-01/02: tamper, expired, alg none, claims sai.
  - Refresh reuse/reset/lock, Origin, IDOR, DTO, secret không lộ.

<a name="w3-n1-ac10"></a>

- [ ] **W3-N1-AC10** — **CI Auth/security trên DB test.** Test chạy qua CI trên DB test.

<a name="w3-n1-ac11"></a>

- [ ] **W3-N1-AC11** — **Evidence không lộ cookie/token.** Minh chứng public không lộ cookie/token.

<a name="w3-n1-ac12"></a>

- [ ] **W3-N1-AC12** — **Tài khoản demo đúng role.** Đủ tài khoản demo theo vai trò.

#### E2E và credential

<a name="w3-n1-ac13"></a>

- [ ] **W3-N1-AC13** — **E2E Customer đăng ký/verify/login.** N1 viết Playwright E2E đăng ký Customer → verify email demo → login, lỗi/session/role trên Compose API thật; dùng shared fixtures N5, không sửa frontend.

<a name="w3-n1-ac14"></a>

- [ ] **W3-N1-AC14** — **E2E Admin tạo Staff/Manager trực tiếp.** Admin nhập email/fullName/role/cinemaId/password → 201 (không trả password/hash, `emailVerified=false`) → logout → Staff/Manager login trực tiếp → refresh thành công → kiểm role/cinema scope → khóa tài khoản thì login/refresh đều bị từ chối; middleware không chặn vì `email_verified_at` NULL. Negative duplicate email, password/role/cinema invalid, non-admin và disabled. Giữ auth_version/rotation/revoke; không email activation. Mở rộng cùng luồng E2E: Staff đổi mật khẩu bằng mật khẩu hiện tại → login lại bằng mật khẩu mới (cũ fail) → Admin reset khi nhân viên quên → Staff login bằng mật khẩu reset, phiên cũ access/refresh bị từ chối; reset không đổi role/scope/disabled. N1 sở hữu E2E, N5 sửa UI.

<a name="w3-n1-ac15"></a>

- [ ] **W3-N1-AC15** — **HMAC helper Hold/Booking, Ticket public-code integration.** Unit/integration HMAC purpose/UUID/hash cho Hold/Booking; ticket 5 ký tự crypto.randomInt(27), 3 chữ ký HMAC TICKET_SECRET full digest modulo 27³/base27; verify timingSafeEqual, normalization, sai public/signature, stable restart, không ticket nonce/hash/version.
  - N1 kiểm helper HMAC deterministic theo purpose/UUID, DB hash và purpose separation với integration Core thật; N3 chỉ tiêu thụ helper trong Booking/Ticket issuance. Ticket 5 ký tự public + 3 HMAC bằng TICKET_SECRET độc lập, không nonce/hash/version; kiểm tích hợp purpose separation và normalization.
  - N1 kiểm hồi quy credential HMAC purpose/UUID/hash qua Core API thật, token sai bị từ chối/replay không đổi token; test helper unit và integration, không viết logic Booking.

<a name="w3-n1-ac16"></a>

- [ ] **W3-N1-AC16** — **Khóa cố định, restart và fail-closed.** N1 kiểm trên Core thật: cùng CORE_CREDENTIAL_KEY qua restart/deploy tái tạo đúng Hold/Booking credential, replay trả mã cũ; không lộ raw key/token; thiếu/sai cấu hình khóa fail closed. Ticket TICKET_SECRET cố định độc lập, restart không đổi qrToken, đổi secret vô hiệu vé cũ. Core email-action outbox dùng CORE_OUTBOX_KEY cố định độc lập; restart/retry giải mã đúng link gốc, sai khóa/tag/AAD không gửi email, không log secret. Không kiểm thử xoay khóa Hold/Booking hoặc email-action outbox.

#### Middleware regression và review

<a name="w3-n1-ac17"></a>

- [ ] **W3-N1-AC17** — **HTTP body limit và 413.** N1 test Core body limit trên API thật: request vượt hạn mức cấu hình trả 413, không xử lý nghiệp vụ, response không lộ secret và có X-Request-Id.

<a name="w3-n1-ac18"></a>

- [ ] **W3-N1-AC18** — **Rate limit 429 hồi quy Core thật.** N1 chạy lại suite Tuần 2: staff account 5 lỗi 422/404 trong 5 phút → request tiếp 429, 409 không đếm, success không reset, window expiry phục hồi; bắn concurrent requests đảm bảo atomic counter không vượt ngưỡng, giữ IP limit và login/lookup/hold limit. Assert 429 không mutate ticket/booking/DB, không Redis, không log secret. Không viết lại unit tests Tuần 2; bổ sung API integration/negative evidence Core thật. N1 kiểm Map key JWT.sub, cửa sổ cố định từ lỗi đầu, mutex/queue cùng account, dọn entry/lock, tách account và restart reset; N5 xác minh một Core process/instance.

<a name="w3-n1-ac19"></a>

- [ ] **W3-N1-AC19** — **Compression, security/cache headers.** N1 kiểm compression và cache/security headers của Core đúng QA-06/TECH-11, lưu response headers và kết quả đo, phép đo Lighthouse/bundle được nghiệm thu riêng trong nhóm AC đo web bên dưới.

#### Web measurement

<a name="w3-n1-ac20"></a>

- [ ] **W3-N1-AC20** — **Web performance baseline và tách cold/warm/cloud.** Các ca nghiệm thu trong cùng đầu ra:
  - N1 trực tiếp đo/phân tích SOA, Lighthouse, CSR/SSR/bundle theo runbook trên production build N5; tách phép đo web cold/warm khỏi backend/service cold; N4/N5 nhận và sửa issue theo owner frontend feature/shared.
  - Đầu Tuần 3, N1 đo baseline Lighthouse desktop và CSR/SSR trên production build N5 bàn giao (3 lượt cold/3 warm), lưu `docs/evidence/perf/t3-baseline-web.md`, raw, SHA/fixture; không sửa frontend.
  - N1 tách phép đo warm local Compose với smoke/cold cloud Free, chú thích khác biệt nguồn tài nguyên và không gộp cold-service với cold-browser.

<a name="w3-n1-ac21"></a>

- [ ] **W3-N1-AC21** — **Initial gzip JS/CSS bundle, threshold 250 KB.** Các ca nghiệm thu trong cùng đầu ra:
  - N1 đo tổng gzip initial JS/CSS của production build trang chủ, lưu manifest/chunk/byte và ngưỡng 250.000 byte; gửi issue cho N5 tối ưu nếu trượt.
  - N1 nghiệm thu initial JS/CSS bundle gzip trang chủ **không quá 250.000 byte** theo runbook, lưu raw/manifest; nếu trượt, N4 sửa feature N4, N5 sửa shared/feature N5, N1 đo lại.

<a name="w3-n1-ac22"></a>

- [ ] **W3-N1-AC22** — **Final Lighthouse/CSR/SSR và ngưỡng perf.** Các ca nghiệm thu trong cùng đầu ra:
  - Cuối Tuần 3, N1 đo final Lighthouse/CSR/SSR/bundle trên build do N5 bàn giao, lưu `docs/evidence/perf/t3-final-web.md`, raw/bảng baseline-final/trade-off; kiểm issue đã tối ưu, không sửa frontend.
  - N1 nghiệm thu Lighthouse Performance desktop trang chủ median ≥80 theo runbook, lưu 3 lượt cold; nếu trượt, N4 sửa feature N4, N5 sửa shared/feature N5, N1 đo lại.
  - N1 đo CSR/SSR cùng phim/route/origin/network và điều kiện đã chốt, so sánh baseline/final theo runbook; không thay nội dung frontend.

<a name="w3-n1-ac23"></a>

- [ ] **W3-N1-AC23** — **Tổng hợp REP-02/06 web SOA performance.** N1 tổng hợp REP-02/06 CSR/SSR/SOA bằng số đo thực tế và minh chứng test performance; N5 chỉ liên kết vào nghiệm thu chung.

<a name="w3-n1-ac24"></a>

- [ ] **W3-N1-AC24** — **Review chéo theo phạm vi được giao.** N1 hoàn thành review các PR của task ở mục **Chịu trách nhiệm review**, chỉ trong phạm vi được giao; lưu link PR, GitHub Review/nhận xét cụ thể và commit SHA đã xem, ghi kết luận cùng link phản hồi/issue nếu cần. Không bắt reviewer kiểm tra toàn bộ công việc owner.

<a name="w3-n1-ac25"></a>

- [ ] **W3-N1-AC25** — **Notification thật, ba template, dedup/replay/mail demo và deploy handoff.** Các ca nghiệm thu trong cùng đầu ra:
  - Notification xử lý đủ ba template theo API-11: `verify_email`, `reset_password`, `ticket_issued`. Notification dedup theo UUID Core outbox event ổn định, UNIQUE/lock/trạng thái, kiểm metadata không credential, Zod canonical, email QR + chữ 4-4. Core giữ payload bất biến qua retry/restart; Notification không hash toàn payload hoặc lưu credential. N1 tích hợp Core qua REST, kiểm email verify/reset/ticket thực, QR canonical/chữ 4-4, unit/API/recovery evidence, README/env key names/health/smoke mẫu; N5 duy nhất quản lý secret và deploy, N4 chỉ kiểm hành vi email trong Customer/Guest E2E.
  - E2E liên dịch vụ với inbox demo: email xác thực Customer và vé thực gửi đúng người, QR hợp lệ; lưu minh chứng nhận thư/đường link hoạt động, không lộ secret. Email retry sau restart giữ mã và payload; cùng ID/khác template/recipient/bookingId/seatLabels trả 409, cùng ID/metadata replay; Core producer test giữ nguyên credential khi retry.
  - Ghi rõ phương án Free đã chạy được.

<a name="w3-n1-ac26"></a>

- [ ] **W3-N1-AC26** — **Email delivery fail: N1 job evidence, N3 Booking evidence.** N1 assert Notification job/email retry lỗi nhưng không phát lại email hoặc báo sai trạng thái delivery; hậu điều kiện booking/ticket vẫn confirmed lấy bằng chứng Core do N3 cung cấp, không thực hiện lại DB test nghiệp vụ.


<a name="w3-n2"></a>

## N2 · Vận hành suất, soát vé, báo cáo và API performance

- **Task ID:** `W3-N2`
- **Nhánh:** `feat/sales-reporting`
- **Được review bởi:**
  - [N3 · W3-N3](tuan-3.md#w3-n3) — check-in/cancellation race, locking và bất biến Ticket/ghế.
  - [N5 · W3-N5](tuan-3.md#w3-n5) — tích hợp UI Admin/Operations/check-in/report với API thật, không review lại backend.

- **Chịu trách nhiệm review:**
  - [W3-N3](tuan-3.md#w3-n3) — cancellation, transaction/locking và race check-in/hủy; đối chiếu DB state.
  - [W3-N5](tuan-3.md#w3-n5) — UI Admin/Operations/check-in, report và dữ liệu thật.

- **Giới hạn review:** Chỉ review đúng phạm vi được phân công trên PR, không phải kiểm tra lại toàn bộ task của owner.

- **Task tuần 3:** N2 vận hành suất/report, **danh sách khán giả và API check-in nhận `qrToken` nhập/dán**, regression/E2E soát vé, DB role isolation, **đo baseline/final API list và seats** bằng cùng manifest/script; nếu seats trượt chuyển issue N3 tối ưu và N2 đo lại.
- **Ranh giới FE/kiểm thử:** N2 chỉ review UI, không gen/sửa frontend; tự chuẩn bị fixture, README, unit/API integration tests, E2E thuộc luồng được giao và tự cập nhật AC evidence/PR của module.

### File giao việc

- `docs/evidence/perf/t3-baseline-api-list.md` và kết quả raw/EXPLAIN; README Reporting cập nhật lệnh test
- `services/api/src/modules/reporting/{routes,service,repository}.js`
- `services/api/src/modules/showtimes/{routes,service}.js`
- `services/api/src/modules/operations/{routes,service,repository}.js` — N2 attendees/check-in + API integration/E2E
- `docs/evidence/perf/t3-baseline-api-seats.md`, `docs/evidence/perf/t3-final-api-seats.md` — N2 đo seats và lưu raw
- `packages/contracts/schemas/` — N1–N3 sửa schema/route metadata theo module; **N5** sinh OpenAPI JSON và lint/drift

- `tests/e2e/admin.spec.*`, `tests/e2e/operations.spec.*` — N2 viết E2E

### API hoặc màn hình

- GET /operations/reports/sales;
- PUT /operations/showtimes/{showtimeId}/status;
- GET /showtimes.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W3-N2](../ac-evidence.md#w3-n2-evidence)

> **Tuần 3:** tích hợp Core/Payment/Notification API thật và hồi quy; tái chạy suite Tuần 2 khi phù hợp, không viết lại test giống nhau. Phân biệt unit, API integration, E2E/measurement và chứng cứ owner.

#### Đo API và DB

<a name="w3-n2-ac01"></a>

- [ ] **W3-N2-AC01** — **API list benchmark baseline/final, median/p95/EXPLAIN.** Các ca nghiệm thu trong cùng đầu ra:
  - Đầu Tuần 3 đo baseline API list bằng script N2 và manifest cố định, 5 warm-up + 30 warm/3 cold, lưu `docs/evidence/perf/t3-baseline-api-list.md`, raw/median/p95/EXPLAIN.
  - Cuối Tuần 3 đo final API list cùng script/manifest/phương pháp, lưu `docs/evidence/perf/t3-final-api-list.md` và so sánh baseline/final raw/EXPLAIN.
  - Ghi kích thước dữ liệu, thời điểm đo, EXPLAIN ANALYZE và thời gian danh sách khi service đã ấm, mục tiêu dưới 200 ms.

<a name="w3-n2-ac02"></a>

- [ ] **W3-N2-AC02** — **API seats benchmark baseline/final, p95/EXPLAIN.** Các ca nghiệm thu trong cùng đầu ra:
  - Đầu Tuần 3, N2 đo baseline API ghế cùng script/manifest list, 5 warm-up + 30 warm/3 cold, lưu `docs/evidence/perf/t3-baseline-api-seats.md`, raw/median/p95/EXPLAIN; p95 warm <100 ms.
  - Cuối Tuần 3, N2 đo final API ghế bằng cùng manifest/script/conditions baseline, lưu `docs/evidence/perf/t3-final-api-seats.md`, raw/EXPLAIN/median/p95 và bảng so sánh, ngưỡng p95 warm <100 ms.
  - N2 so sánh API ghế baseline/final median/p95 và EXPLAIN; nếu trượt p95 warm <100 ms, lập issue giao N3 tối ưu Booking/query, N2 đo lại với cùng điều kiện.

#### Reporting và vận hành

<a name="w3-n2-ac03"></a>

- [ ] **W3-N2-AC03** — **Refund/duplicate/late fixtures và đối soát.** Các ca nghiệm thu trong cùng đầu ra:
  - Đối chiếu đơn có combo hoàn toàn bộ, callback lặp và thu muộn hoàn tiền.
  - Đối chiếu seed và dữ liệu hủy/hoàn.

<a name="w3-n2-ac04"></a>

- [ ] **W3-N2-AC04** — **15 phút cleanup, lịch conflict và concurrency.** Các ca nghiệm thu trong cùng đầu ra:
  - Khoảng dọn 15 phút và chuyển trạng thái thủ công đúng thời gian.
  - Lịch 15 phút đúng biên/concurrency, layout/inactive/archive.

<a name="w3-n2-ac05"></a>

- [ ] **W3-N2-AC05** — **Nghiệp vụ mismatch: report before/after theo N3/N4.** Với ca mismatch receiver của W3-N3/W3-N4, N2 đọc report API thật cùng filter trước/sau, assert tiền thu/hoàn ròng, số vé và occupancy không đổi.

<a name="w3-n2-ac06"></a>

- [ ] **W3-N2-AC06** — **Review Admin UI/filter/dashboard cùng N5.** Review autocomplete, filter rạp/ngày/format/giờ, Admin CRUD và dashboard Recharts đúng phạm vi.

<a name="w3-n2-ac07"></a>

- [ ] **W3-N2-AC07** — **Regression giá 0 VND.** Hồi quy giá 0 VND được lưu và trả đúng, không bị loại khi mở bán.

<a name="w3-n2-ac08"></a>

- [ ] **W3-N2-AC08** — **Report scope, VND, event projection và occupancy.** Các ca nghiệm thu trong cùng đầu ra:
  - Report đúng quyền và VND.
  - Report từ processed_payment_events, tách ròng vé/combo, ba số vé, snapshot occupancy, refund không nhân dòng.

<a name="w3-n2-ac09"></a>

- [ ] **W3-N2-AC09** — **ERD/constraint/index và database evidence.** REP-03/06: ERD/table/constraint/index, EXPLAIN dữ liệu mẫu và thời gian list.

<a name="w3-n2-ac10"></a>

- [ ] **W3-N2-AC10** — **Injection, sort whitelist, pagination và N+1.** Injection/sort whitelist, pagination, N+1.

#### E2E Operations

<a name="w3-n2-ac11"></a>

- [ ] **W3-N2-AC11** — **Playwright Admin CRUD/report E2E.** N2 viết Playwright E2E thiết lập hệ thống/Admin CRUD rạp/phòng/ghế/phim/giá/combo/suất và report/quyền trên API thật; N5 cung cấp UI/fixture, không sửa frontend.

<a name="w3-n2-ac12"></a>

- [ ] **W3-N2-AC12** — **Playwright Staff/Manager/Admin soát vé E2E.** N2 viết Playwright E2E vận hành suất, danh sách khán giả và **soát vé bằng nhập/dán `qrToken` vào form Staff/Manager/Admin** trên Core API thật: mã hợp lệ check-in đúng rạp một lần, mã sai rạp/không hợp lệ trả **404**, gửi lại mã đã dùng trả **409**, kiểm role/scope và DB state. N3 cung cấp QR token fixture/test case từ helper HMAC hiện có, N5 cung cấp UI/Playwright runner. Form chỉ nhập/dán; sai format 422, sai mã/sai rạp 404, đã dùng 409, rate limit 429; không camera. E2E nhập raw lowercase/dash/whitespace phải được server normalize và check-in như canonical; chỉ raw/normalized sai mới trả 422.

<a name="w3-n2-ac13"></a>

- [ ] **W3-N2-AC13** — **Attendees/scope API thật.** N2 kiểm API danh sách suất vận hành/danh sách khán giả với Core thật, xác nhận Staff chỉ đọc đúng rạp, sai rạp 403/404 theo contract; N1 bàn giao middleware role/scope.

<a name="w3-n2-ac14"></a>

- [ ] **W3-N2-AC14** — **Check-in một lần, time window và DB regression.** Các ca nghiệm thu trong cùng đầu ra:
  - N2 viết và chạy API integration/hồi quy check-in trên Core thật: một QR chỉ check-in một lần, replay không tạo bản ghi thứ hai, assert DB và trạng thái ticket. Test concurrency check-in duy nhất một lần, ticket_public_code lookup + timing-safe HMAC signature và 429 không mutation.
  - N2 kiểm API check-in với API thật và hồi quy: cửa sổ bắt đầu ±30 phút và trước endsAt, ngoài cửa sổ bị từ chối; DB không thay đổi ở ca lỗi.

<a name="w3-n2-ac15"></a>

- [ ] **W3-N2-AC15** — **Race cancellation/check-in theo locking đã chốt.** N2 viết test race check-in/hủy trên DB thật: chỉ chuyển trạng thái hợp lệ, không soát vé void/hủy vé đã sử dụng trái policy; N3 cung cấp handler hủy/fixture và hỗ trợ sửa rule Booking. Review chéo N3 locking §3.1, race cancellation/check-in.

<a name="w3-n2-ac16"></a>

- [ ] **W3-N2-AC16** — **Role/schema isolation cloud/DB test.** N2 kiểm DB role/schema isolation trên DB test và cloud: runtime Core/Payment/Notification không được đọc/ghi schema ngoài quyền; N2 tự test DB riêng, **chuẩn bị SQL/lệnh cloud cho N5 thực thi** nếu cần quyền Supabase/Render, nhận log/output đã ẩn secret rồi assert/lưu evidence, phối hợp N1 kiểm scope. Đối chiếu local/CI/cloud với baseline đích N2 bàn giao (không so với starter); kiểm seed tích hợp đúng phiên bản, owner module sửa seed của mình.

<a name="w3-n2-ac17"></a>

- [ ] **W3-N2-AC17** — **Review chéo theo phạm vi được giao.** N2 hoàn thành review các PR của task ở mục **Chịu trách nhiệm review**, chỉ trong phạm vi được giao; lưu link PR, GitHub Review/nhận xét cụ thể và commit SHA đã xem, ghi kết luận cùng link phản hồi/issue nếu cần. Không bắt reviewer kiểm tra toàn bộ công việc owner.

<a name="w3-n3"></a>

## N3 · Ghép checkout, vé QR và hoàn tiền

- **Task ID:** `W3-N3`
- **Nhánh:** `feat/checkout-integration`
- **Được review bởi:**
  - [N1 · W3-N1](tuan-3.md#w3-n1) — credential HMAC khóa cố định, authorization/scope và replay trên Core thật.
  - [N2 · W3-N2](tuan-3.md#w3-n2) — cancellation, transaction/locking và race check-in/hủy; đối chiếu DB state.
  - [N4 · W3-N4](tuan-3.md#w3-n4) — Payment event/identity/refund và ranh giới webhook transport–Booking.

- **Chịu trách nhiệm review:**
  - [W3-N1](tuan-3.md#w3-n1) — HMAC khóa cố định/QR, immutable ticket email payload/outbox và Notification retry/dedup interface; không kiểm thử lại Notification backend.
  - [W3-N2](tuan-3.md#w3-n2) — check-in/cancellation race, locking và bất biến Ticket/ghế.
  - [W3-N4](tuan-3.md#w3-n4) — Payment event và webhook transport kết nối Booking handler, duplicate/late/refund, bất biến Ticket; review frontend Checkout/Payment/Lookup/Bookings/Tickets về giá Core, booking state, cancellation/refund và `qrToken`. N3 chỉ review contract/fixture, không triển khai UI hoặc chạy lại suite N4.
  - [W3-N5](tuan-3.md#w3-n5) — SeatMap/hold/shared Booking Context và handoff tới Checkout N4; N5 không sửa ticket/cancel UI của N4.

- **Giới hạn review:** Chỉ review đúng phạm vi được phân công trên PR, không phải kiểm tra lại toàn bộ task của owner.

- **Task tuần 3:** N3 tích hợp checkout/booking/ghế/vé, xử lý callback event hợp lệ sau bước xác thực N4, giữ transaction/cancel/refund/late/duplicate logic; **tối ưu Booking/query nếu N2 đo ghế trượt**, không làm lại helper HMAC/check-in/API perf/transport.
- **Ranh giới FE/kiểm thử:** N3 chỉ review UI, không gen/sửa frontend; tự chuẩn bị fixture, README, unit/API integration tests, E2E thuộc luồng được giao và tự cập nhật AC evidence/PR của module.

### File giao việc

- SQL/EXPLAIN Booking query theo issue benchmark của N2 (N3 chỉ tối ưu, N2 giữ evidence đo)
- `services/api/src/modules/booking/{routes,service,repository}.js`
- `services/api/src/modules/tickets/{routes,service}.js` — ticket issuance/lookup, KHÔNG check-in/attendees (N2)
- Route exports Booking/Ticket cho N1 mount, N3 không sửa `services/api/src/app.js`
- `packages/contracts/schemas/` — N1–N3 sửa schema/route metadata theo module; **N5** sinh OpenAPI JSON và lint/drift

### API hoặc màn hình

- PATCH /holds/{holdId};
- POST /bookings/{bookingId}/payments, /payments/{paymentId}/simulations, /cancellations;
- GET /bookings/{bookingId};
- POST /bookings/lookup, /ticket-check-ins;
- callback Core /internal/payment-events với N4.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W3-N3](../ac-evidence.md#w3-n3-evidence)

> Phạm vi T3: **tái chạy suite Unit/API integration Tuần 2 trên Core API thật/DB test; không viết lại những test đã có**. Chỉ bổ sung test tích hợp event đã xác thực N4, DB snapshots/race/restart và regression sau fix, tách rõ mock T2 với API thật T3.

> Nếu trượt ngưỡng, lưu issue/evidence và điều kiện; N2 đo API list/seats, N4 chịu transport, N3 chỉ sửa Booking/Tickets theo owner.

#### Tích hợp Core API thật

<a name="w3-n3-ac01"></a>

- [ ] **W3-N3-AC01** — OpenAPI đã có X-Guest-Session, Idempotency-Key tạo hold, expectedVersion/holdVersion, paymentRequired và DTO QR.

<a name="w3-n3-ac02"></a>

- [ ] **W3-N3-AC02** — **Amount/reference mismatch.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - N3 kiểm nghiệp vụ Booking với **event đã qua xác thực transport N4** nhưng amountVnd không khớp: 409 identity mismatch; snapshot booking/attempt/ghế không đổi, không thêm vé/outbox/processed_payment_events; test DB thật, không viết middleware webhook.
  - N3 kiểm nghiệp vụ Booking với **event đã qua xác thực transport N4** nhưng reference sai: 409 identity mismatch, không mutate booking/attempt/seat/tickets/outbox/processed events; lưu DB assertion.

<a name="w3-n3-ac03"></a>

- [ ] **W3-N3-AC03** — **Payment event hợp lệ và DB transaction.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - N3 xử lý event hợp lệ do N4 xác minh/chuyển giao: commit trạng thái booking/attempt/ghế/vé và outbox theo transaction, trả response đúng contract.
  - N3 nộp unit/API integration và assertion DB thật về booking/attempt/ghế/tickets/outbox của receiver; N4 cung cấp test HMAC/JWT/transport/retry, N2 đối chiếu report; không dùng Core mock làm bằng chứng Core thật.

<a name="w3-n3-ac04"></a>

- [ ] **W3-N3-AC04** — **Payment fail terminal, booking mới và 409.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - N3 xử lý từ chối thanh toán lại trên cùng booking failed (409) tại Core, không thêm payment attempt; N4 chịu transport sender/receiver.
  - Sau payment_failed, khách tạo hold/booking mới và thanh toán thành công nếu ghế còn khả dụng.
  - Tích hợp Core API thật và hồi quy: Payment fail terminal nhả ghế; không tạo Payment lại trên **cùng booking đã failed** (409), cần booking mới nếu khách thử lại.

<a name="w3-n3-ac05"></a>

- [ ] **W3-N3-AC05** — **Chống trùng theo nghiệp vụ và concurrency.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Hold active cùng actor/key/hash trả DTO hiện tại và đúng Guest token; khác hash/terminal 409, không cấp lại token terminal; booking cùng holdId/snapshot trả DTO hiện tại khi pending/confirmed, khác payload/terminal 409; payment cùng bookingId khi payable trả attempt hiện có; cancel theo trạng thái.
  - Test concurrent/retry các thao tác theo ID nghiệp vụ, auth trước state, không snapshot response/retention 7 ngày; không tạo thêm hold/booking/payment/refund.

<a name="w3-n3-ac06"></a>

- [ ] **W3-N3-AC06** — Success trùng không phát thêm vé.

<a name="w3-n3-ac07"></a>

- [ ] **W3-N3-AC07** — **Payment success muộn và refund.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Success muộn không phát vé, hoàn late_payment; paymentId khác đã bind hoặc booking/attempt mismatch 409, không tạo refund khoản thừa.
  - Lưu test payment success đến muộn khi không còn giữ ghế: không phát vé, queue refund.
  - N3 xử lý event success muộn/trùng do N4 xác minh: không phát thêm vé, hoàn late_payment đúng identity; callback trùng no-op, khác identity 409; N4 kiểm transport/delivery/retry.

<a name="w3-n3-ac08"></a>

- [ ] **W3-N3-AC08** — **Cancellation confirmed/refund fail/success.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Hủy confirmed toàn đơn đủ 120 phút gồm combo.
  - Regression test Core: booking paid đủ điều kiện hủy, tạo cancellation_pending và ghế sold, vé void. Nhận refund.failed đúng identity sau hết retry: booking vẫn cancellation_pending, ghế vẫn sold, attempt không refunded, cancelled_at không được ghi, không trừ doanh thu refund; replay event không mutate. Event refund.succeeded sai booking/attempt/payment/refundRef/amount/currency bị từ chối, không nhả ghế; event reason late_payment không hoàn tất cancellation. Ca success riêng: chỉ refund.succeeded đúng identity/reason booking_cancellation mới chuyển cancelled và nhả sold trong transaction, duplicate không nhả lần hai.

#### Hồi quy suite Tuần 2

<a name="w3-n3-ac09"></a>

- [ ] **W3-N3-AC09** — **PATCH API thật: atomic/rollback/replay/converted.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - N3 kiểm luồng PATCH/replay trên API thật: dùng helper N1 nhưng luôn giữ token/version/hold ID/TTL cũ; không viết lại thuật toán HMAC, hồi quy DB.
  - Đổi hold atomic thành công, giữ TTL.
  - Đổi hold lỗi rollback, giữ ghế cũ còn hiệu lực.
  - Hold converted thành booking không đổi được (409).

<a name="w3-n3-ac10"></a>

- [ ] **W3-N3-AC10** — N3 phát/tái tạo ticket bằng ticket_public_code và TICKET_SECRET qua helper N1, đúng alphabet/format 8 và quyền lookup, không lưu raw code; test forced collision public code 10 lần tổng cộng, rollback toàn transaction, stable secret restart/replay/email retry, TICKET_SECRET độc lập, không tự xoay khóa; giữ transaction/locking.

<a name="w3-n3-ac11"></a>

- [ ] **W3-N3-AC11** — N3 kiểm ticket lookup API thật/hồi quy: QR chỉ trả khi booking confirmed và vé valid đúng quyền; vé checked_in/void (do N2 soát) không trả raw QR, kiểm snapshot DB. Kiểm checked_in/void null; snapshot immutable outbox không raw mã; email retry cùng dedup payload.

<a name="w3-n3-ac12"></a>

- [ ] **W3-N3-AC12** — **Concurrency giữ ghế, atomic và rollback.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Lưu test tranh ghế: hai request cùng ghế chỉ một thành công.
  - Lưu test giữ nhiều ghế thất bại rollback toàn bộ, không giữ một phần.

<a name="w3-n3-ac13"></a>

- [ ] **W3-N3-AC13** — **Hold expiry, release/converted và chống giữ ảo.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Lưu test hold hết hạn được giải phóng, hold cũ không hồi sinh.
  - Hồi quy now >= expires_at: nhả ghế, không hồi sinh hold.
  - N3 kiểm logic Seat API chống giữ ảo: TTL, release/converted và transaction không để ghế stuck; N1 chịu rate-limit 429, N2 đo API ghế và lưu raw performance.

<a name="w3-n3-ac14"></a>

- [ ] **W3-N3-AC14** — **Quy tắc ghế lẻ, giới hạn 8 vị trí.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Kiểm thử Core API thật khi tích hợp **và hồi quy sau sửa lỗi**: không tạo ghế lẻ mới ở giữa segment, ghế sát mép vẫn hợp lệ; lưu assertions trên DB test.
  - Hồi quy giới hạn tối đa 8 vị trí ghế trên hold.

<a name="w3-n3-ac15"></a>

- [ ] **W3-N3-AC15** — Hồi quy booking tổng 0 confirmed, phát vé theo contract, không gọi Payment.

<a name="w3-n3-ac16"></a>

- [ ] **W3-N3-AC16** — **Cancellation pending/free: 200 và nhả ghế.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Hồi quy hủy booking free đủ điều kiện trả 200 và giải phóng ghế.
  - Hồi quy hủy booking pending trả 200 và giải phóng ghế.

<a name="w3-n3-ac17"></a>

- [ ] **W3-N3-AC17** — Hồi quy giá chốt tại booking tính từ Core, kể cả giá 0.

<a name="w3-n3-ac18"></a>

- [ ] **W3-N3-AC18** — Race đổi/giữ/tạo đơn/nhả/expiry giữ invariant.

<a name="w3-n3-ac19"></a>

- [ ] **W3-N3-AC19** — Tích hợp và hồi quy Admin hủy đơn theo **cùng policy** của Customer, không được override điều kiện thời gian/trạng thái; assert DB.

#### Hiệu năng và review

<a name="w3-n3-ac20"></a>

- [ ] **W3-N3-AC20** — Khi N2 đo API ghế không đạt ngưỡng p95 warm <100 ms, N3 tối ưu logic/SQL/transaction Booking và EXPLAIN đúng phạm vi module, bàn giao commit/issue cho N2 đo lại bằng cùng fixture; N3 không chạy benchmark thay N2.

<a name="w3-n3-ac21"></a>

- [ ] **W3-N3-AC21** — N3 hoàn thành review các PR của task ở mục **Chịu trách nhiệm review**, chỉ trong phạm vi được giao; lưu link PR, GitHub Review/nhận xét cụ thể và commit SHA đã xem, ghi kết luận cùng link phản hồi/issue nếu cần. Không bắt reviewer kiểm tra toàn bộ công việc owner.

<a name="w3-n4"></a>

## N4 · Webhook, Payment và E2E Customer/Guest

- **Task ID:** `W3-N4`
- **Nhánh:** `feat/payment-email-integration`
- **Được review bởi:**
  - [N1 · W3-N1](tuan-3.md#w3-n1) — Payment webhook HMAC/raw body/JWT/audience, bảo mật liên dịch vụ.
  - [N5 · W3-N5](tuan-3.md#w3-n5) — frontend N4: architecture, lazy/exports, shared/API, design system, RTL/responsive/a11y.
  - [N3 · W3-N3](tuan-3.md#w3-n3) — webhook/Booking và frontend N4 về pricing/booking state/cancel/refund/ticket contract.

- **Chịu trách nhiệm review:**
  - [W3-N1](tuan-3.md#w3-n1) — service authentication/REST interface và delivery contract của Notification N1.
  - [W3-N3](tuan-3.md#w3-n3) — Payment event/identity/refund và ranh giới webhook transport–Booking.
  - [W3-N5](tuan-3.md#w3-n5) — review SeatMap→Checkout handoff, shared Context/reducer/router/API client.

- **Giới hạn review:** Chỉ review đúng phạm vi được phân công trên PR, không phải kiểm tra lại toàn bộ task của owner.

- **Task tuần 3:** N4 hoàn thiện Payment **sẵn sàng lên cloud**, Core webhook receiver transport (HMAC/JWT/timeout/retry), viết **E2E Customer + Guest** và frontend Checkout/Payment/Bookings/Tickets API thật. N4 bàn giao env/health/smoke để N5 trực tiếp deploy trên Render Free, tự sửa lỗi module nếu phát sinh; không dùng Render workspace; N4 sửa frontend đúng feature.
- **Ranh giới FE/kiểm thử:** N4 trực tiếp gen/sửa/RTL frontend feature Checkout/Payment/Bookings/Tickets; tự chuẩn bị fixture, README, unit/API integration tests, E2E thuộc luồng được giao và tự cập nhật AC evidence/PR của module.

### File giao việc

- `services/payment/src/modules/webhooks/service.js` — sender/retry
- `services/api/src/modules/payment-events/{routes,transport}.js` — N4 Core receiver transport, forward Booking handler N3
- `tests/e2e/{customer,guest}.spec.*` — N4 viết E2E cả Customer và Guest
- `apps/web/src/features/{checkout,payment,bookings,tickets}/` và RTL/component tests của N4; N5 giữ router/client/context/SeatMap/dependencies.
- `services/payment/src/modules/refunds/service.js`
- `services/payment/src/server.js`
- `packages/contracts/schemas/` Payment/Webhooks do N4; Notification do N1; ba OpenAPI JSON sinh bởi generator N5

- README/config mẫu không có secret, env key names, health/smoke scripts và log kiểm Payment cho N5 deploy; N1 giao Notification; `render.yaml` do N5 sở hữu

### API hoặc màn hình

- **UI N4 API thật:** `/checkout`/payment states, `/lookup`, `/me/bookings`, `/me/bookings/:bookingId`, QR text/copy và cancel/free; N5 tích hợp exports vào router.

- Core gọi Payment; Notification REST do N1 tích hợp, N4 chỉ kiểm hành vi email/vé quan sát được trong E2E Customer/Guest.
- phiên payment gửi POST /internal/payment-events;

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W3-N4](../ac-evidence.md#w3-n4-evidence)

> **Tuần 3:** tích hợp Core/Payment/Notification API thật và hồi quy; tái chạy suite Tuần 2 khi phù hợp, không viết lại test giống nhau. Phân biệt unit, API integration, E2E/measurement và chứng cứ owner.

**Ranh giới bắt buộc:** N4 triển khai/test Payment Service JWT/HMAC, webhook transport sender/receiver và retry Payment, UI Checkout/Payment/Bookings/Tickets và E2E Customer/Guest. Không yêu cầu N4 test lại hậu điều kiện Core Booking/ghế/vé/refund thuộc N3; dùng evidence [W3-N3](../ac-evidence.md#w3-n3-evidence), và báo cáo/số liệu trước–sau thuộc [W3-N2](../ac-evidence.md#w3-n2-evidence). Test Customer/Guest chỉ chứng minh hành vi UI/API quan sát được; DB invariants của N3 được đối chiếu bằng evidence owner. N5 độc quyền shared/router/build/deploy; N4 sửa frontend feature N4.


#### Webhook transport

<a name="w3-n4-ac01"></a>

- [ ] **W3-N4-AC01** — **Payment thật gửi vào Core thật qua transport.** Các ca nghiệm thu trong cùng đầu ra:
  - Dùng Payment thật gửi webhook đến Core thật.
  - N4 kiểm trực tiếp lớp transport webhook Core thật: service JWT/audience, raw-body HMAC/timestamp, payload/identity/schema, forward event đã xác thực sang handler Booking N3 và ghi delivery.

<a name="w3-n4-ac02"></a>

- [ ] **W3-N4-AC02** — **Webhook auth: JWT, key, raw HMAC, freshness/dedup.** Các ca nghiệm thu trong cùng đầu ra:
  - N4 kiểm lớp receiver transport chống duplicate/replay eventId, chỉ forward một lần theo contract; N3 bảo đảm idempotency trạng thái booking/vé/outbox; test API thật.
  - N4 kiểm HMAC JWT và webhook transport thiếu/sai chữ ký hoặc caller bị từ chối trước handler Booking, không mutate DB.
  - API key nội bộ sai bị từ chối 401.
  - N4 kiểm Core webhook receiver sai HMAC hoặc timestamp lệch quá 5 phút trả 401, không forward vào Booking.
  - N4 kiểm Core receiver JWT sai audience trả 401, không forward vào Booking, lưu assertion transport.

<a name="w3-n4-ac03"></a>

- [ ] **W3-N4-AC03** — **Signed mismatch 409: transport N4, DB N3, report N2.** Các ca nghiệm thu trong cùng đầu ra:
  - N4 gửi hai fixture amount/reference sai nhưng chữ ký/JWT hợp lệ vào receiver Core thật; N3 assert rejection 409 và DB Core không đổi, N2 đối chiếu report.
  - Dẫn link test receiver của W3-N3 về booking/ghế/vé/outbox/processed events không đổi và kết quả report của W3-N2.
  - N4 chạy E2E **transport** với signed amount/reference mismatch hợp lệ, kiểm response 409 và delivery; hậu điều kiện booking/attempt/ghế/vé/outbox lấy evidence DB từ N3, báo cáo từ N2, **không chạy lại suite Core nghiệp vụ**.
  - Đối chiếu report trước/sau từ N2.
  - N4 chứng minh delivery/cảnh báo/retry đúng identity, N3 chứng minh hậu điều kiện DB Core, N2 chứng minh doanh thu.

#### Retry và recovery

<a name="w3-n4-ac04"></a>

- [ ] **W3-N4-AC04** — **Retry timeout/5xx, 409 terminal, tối đa 4 attempts.** Các ca nghiệm thu trong cùng đầu ra:
  - N4 kiểm transport webhook timeout/5xx: retry theo DB-06 giữ eventId/raw body/economic identity, ký timestamp mới; recovery, không tạo payment/refund mới.
  - 409 không retry vô hạn.
  - N4 kiểm webhook transport REST timeout/retry đúng contract, không treo worker hoặc phát duplicate business event; handler Booking do N3 test trạng thái.
  - Hồi quy job retry: tối đa **3 lần retry sau lần đầu**, tổng 4 lượt tự động; không retry vô hạn khi 409 identity mismatch, lưu trạng thái delivery và raw evidence.

<a name="w3-n4-ac05"></a>

- [ ] **W3-N4-AC05** — **Stale/invalid event và restart recovery.** Các ca nghiệm thu trong cùng đầu ra:
  - HMAC fail event và success muộn, refund duplicate, signature sai/stale, aud sai, tối đa 3 retry + startup recovery processing → pending giữ attempts/identity.
  - Startup sau khi process cũ đã dừng, trước listen/worker, reset processing → pending giữ identity/attempts; không xử lý chồng, không lease/fencing/advisory lock. Test hết số lượt không gửi thêm; N5 kiểm điều kiện không deploy chồng process.

<a name="w3-n4-ac06"></a>

- [ ] **W3-N4-AC06** — **X-Request-Id và không log credential.** Các ca nghiệm thu trong cùng đầu ra:
  - Request ID xuyên REST, QR/email escape.
  - Request ID và log không credential.

<a name="w3-n4-ac07"></a>

- [ ] **W3-N4-AC07** — **Payment UI N4/Core state.** N4 tự triển khai/test pending/processing/success/failed UI trên Core API thật, không xác nhận 202 là success, payment_failed hướng dẫn tạo booking mới, không retry cùng booking. **Ca cũ từ N5:** UI payment fail hướng dẫn đặt mới.

<a name="w3-n4-ac08"></a>

- [ ] **W3-N4-AC08** — **Refund retry/refundRef không đổi.** Refund tự động có fixture lỗi, retry cùng refundRef. Test hết 4 lượt tổng cộng: refunds.status=failed, payment vẫn succeeded, event refund.failed đúng identity; restart/replay không mở lại job, không reset counter, không tạo refund thứ hai. Không CLI/API retry vận hành; retry delivery event vẫn giữ.

#### Payment integration và cloud

<a name="w3-n4-ac09"></a>

- [ ] **W3-N4-AC09** — **Payment fail/late/refund: N4 transport, N3 Core state.** Các ca nghiệm thu trong cùng đầu ra:
  - N4 kiểm chứng sender/receiver transport cho payment.fail, callback replay, success muộn, refund theo cùng event/refund identity, lưu log delivery/HTTP; không tự kiểm tra lại vé/ghế/Booking/refund state, trích dẫn các test/evidence Core N3 và report N2.
  - N4 kiểm transport và delivery khi refund.failed, giữ identity/refundRef; việc giữ ghế sold/cancellation_pending và chỉ release sau refund success dùng DB evidence owner N3, không chạy lại assertion nghiệp vụ.

<a name="w3-n4-ac10"></a>

- [ ] **W3-N4-AC10** — **SOA authentication architecture evidence.** REP-02/06 so sánh API key/HMAC/Ed25519.

#### E2E Customer/Guest

<a name="w3-n4-ac11"></a>

- [ ] **W3-N4-AC11** — **Playwright Guest paid/lookup/QR/cancel journey.** N4 viết Playwright E2E **Guest** từ đặt vé/checkout Payment mock-service API thật đến tra cứu mã/QR/hủy; kiểm trang tra cứu **hiển thị QR kèm đúng `qrToken` dạng văn bản có thể sao chép** khi booking `confirmed`/vé `valid`, không tạo credential mới; dùng framework/fixture N5, N3 hỗ trợ API/test case; N4 chỉ sửa frontend feature N4. Assert QR canonical 8 ký tự, chữ 4-4/copy khớp API.

<a name="w3-n4-ac12"></a>

- [ ] **W3-N4-AC12** — **Render Free handoff: env/health/smoke/evidence cho N5.** N4 bàn giao cấu hình/env keys (không chứa secret), lệnh health/smoke và test evidence Payment đủ điều kiện triển khai Render Free cho N5; **N5 trực tiếp deploy**, N4 kiểm log/response Payment webhook/auth/retry; N1 kiểm email demo và tự sửa lỗi module, không thao tác Render workspace.

<a name="w3-n4-ac13"></a>

- [ ] **W3-N4-AC13** — **Playwright Customer: PATCH/free/pending/cancel/QR/paid.** Các ca nghiệm thu trong cùng đầu ra:
  - N4 viết E2E Customer dùng API thật: PATCH hold đổi ghế lỗi rollback, ghế cũ còn hiệu lực và countdown UI không reset; N5 hỗ trợ fixture/runner/UI.
  - N4 viết E2E Customer booking miễn phí: confirmed, bỏ qua Payment và nhận QR đúng contract; N5 chỉ hỗ trợ UI/runner.
  - N4 viết E2E Customer hủy pending thành công, ghế nhả và UI cập nhật từ API thật; lưu assertion/evidence.
  - N4 viết E2E Customer xem lại QR khi booking `confirmed`/ticket `valid` đúng quyền, **QR và văn bản `qrToken` sao chép được phải là cùng mã API trả về**; `checked_in`/`void` hoặc khác chủ không hiển thị raw QR/token; **N4 tự thực hiện UI tickets**, N5 cung cấp shared/router/API client, N3 API/fixture, không sinh credential mới. Assert QR chứa canonical và chữ 4-4/copy khớp API.
  - N4 viết Playwright E2E **Customer** từ login → suất/ghế/checkout paid/free → vé/QR/tra cứu/hủy; chạy cùng suite Guest N4 trên Compose API thật, lưu report/CI/evidence; N5 chỉ cung cấp SeatMap/shared UI/Playwright framework; N4 sửa feature Customer/Guest.

#### Frontend N4 – API thật, component test và performance

<a name="w3-n4-ac14"></a>

- [ ] **W3-N4-AC14** — **Checkout/Payment API thật – N4.** N4 tích hợp `/checkout`, combo/contact/server total, Guest/Customer, payment simulation pending/processing/success/failed và free confirmed không gọi Payment. Dùng N5 SeatMap/shared `holdId/holdVersion/expiresAt`, không gia hạn TTL/viết lại pricing/hold. HTTP 202 không xác nhận thành công, lỗi payment_failed yêu cầu booking mới; RTL/component/UI integration 401/404/409/422/loading/responsive, N3 giữ DB business.

<a name="w3-n4-ac15"></a>

- [ ] **W3-N4-AC15** — **Lookup/Customer bookings/tickets API thật – N4.** N4 tích hợp `/lookup`, `/me/bookings`, `/me/bookings/:bookingId`, history/detail/cancel/QR/ticket text 4-4 copy từ Core; checked_in/void và sai quyền không lộ raw mã. N3 contract/fixture/backend, N5 API/Auth/router; N4 RTL/component & UI integration empty/loading/404/409/validation/responsive, không viết refund business.

<a name="w3-n4-ac16"></a>

- [ ] **W3-N4-AC16** — **RTL/regression và tối ưu feature N4.** N4 tự test component/integration UI Checkout/Payment/Bookings/Tickets, a11y 360/768/1280, state/cleanup/QR copy; giữ E2E Customer/Guest, N5 sở hữu Playwright runner/CI. N1 đo Lighthouse/CSR/SSR/bundle; nếu issue ở chunk N4, N4 tối ưu, nếu shared/router/build/feature N5 thì N5 sửa; N1 đo lại.

#### Review chéo trên GitHub

<a name="w3-n4-ac17"></a>

- [ ] **W3-N4-AC17** — **Review chéo theo phạm vi được giao.** N4 hoàn thành review các PR của task ở mục **Chịu trách nhiệm review**, chỉ trong phạm vi được giao; lưu link PR, GitHub Review/nhận xét cụ thể và commit SHA đã xem, ghi kết luận cùng link phản hồi/issue nếu cần. Không bắt reviewer kiểm tra toàn bộ công việc owner.

<a name="w3-n5"></a>

## N5 · Nghiệm thu giao diện AI và E2E

- **Task ID:** `W3-N5`
- **Nhánh:** `test/primary-user-journeys`
- **Được review bởi:**
  - [N1 · W3-N1](tuan-3.md#w3-n1) — UI Auth/direct Staff provisioning/logout, token/cookie/role/scope và CI OpenAPI generator/drift dùng schema Auth. N1 đối chiếu build/origin và issue hiệu năng web, N4/N5 sửa theo feature/shared scope nếu trượt.
  - [N2 · W3-N2](tuan-3.md#w3-n2) — UI Admin/Operations/check-in, report và dữ liệu thật.
  - [N3 · W3-N3](tuan-3.md#w3-n3) — SeatMap/hold/shared Booking Context thuộc N5 theo locking/TTL; N3 review riêng UI Guest/Customer của N4.
  - [N4 · W3-N4](tuan-3.md#w3-n4) — SeatMap→Checkout handoff và shared Booking Context; N4 review phạm vi N5.

- **Chịu trách nhiệm review:**
  - [W3-N1](tuan-3.md#w3-n1) — Notification schema/tooling/CI integration, env/health/smoke/deploy handoff và production build/evidence đo web; không kiểm thử lại Notification nghiệp vụ.
  - [W3-N2](tuan-3.md#w3-n2) — UI Admin/Operations/check-in/report API thật.
  - [W3-N4](tuan-3.md#w3-n4) — review frontend N4: lazy exports, shared state, design system, RTL/responsive/a11y.

- **Giới hạn review:** Chỉ review đúng phạm vi được phân công trên PR, không phải kiểm tra lại toàn bộ task của owner.

- **Task tuần 3:** N5 gen/chỉnh sửa/tối ưu frontend shared/feature N5 và tích hợp exports N4 vào SPA, **duy trì generator/registry/Redocly/drift** và CI/Playwright shared runner, tổng hợp evidence N1–N4; **trực tiếp deploy Core API, Payment, Notification trên Render Free và SPA Vercel**. N1–N4 tự giữ Zod/route metadata/validation tests, bàn giao cấu hình và sửa lỗi module/schema; N4 viết Customer/Guest E2E, N1 đo web, N5 không kiểm thử lại thay owner.
- **Màn hình gen UI Tuần 3:** Admin CRUD rạp/phòng/ghế, thể loại/phim, giá/combo; quản lý/tạo/sửa suất chiếu và trạng thái; Staff/Manager danh sách suất vận hành và danh sách khán giả/vé theo rạp; dashboard doanh thu Recharts (ngày/rạp/phim/groupBy/totals).
- **Màn hình Core API thật N5:** Auth/Profile/Catalog/SeatMap/Admin/Operations/check-in; Checkout/Payment/Lookup/Customer bookings/Tickets/QR/cancel do N4.

### File giao việc

- Link report performance do N2 đo API list/seats và N1 đo web; N1 chuyển issue web cho N4 tối ưu component/chunk feature N4 hoặc N5 tối ưu shared/build/feature N5, N5 bàn giao production build và N1 đo lại, không ai đo thay N1.
- `apps/web/src/app/router.jsx`
- `apps/web/src/features/{auth,catalog,profile,seatmap,admin,operations}/` và shared state/components — N5
- `apps/web/src/features/{checkout,payment,bookings,tickets}/` — N4; chỉ giao component/route exports cho N5 mount.
- `apps/web/src/api/client.js`
- `tests/e2e/` — N5 config/runner/shared helpers; N1 Auth, N2 Admin/Operations, N4 Customer+Guest
- `README.md`
- `render.yaml`, `apps/web/vercel.json` — N5 sở hữu config cloud và trực tiếp deploy ba Render service cùng SPA

- `tests/e2e/` — N5 tích hợp/CI/tổng hợp suite từ N1/N2/N4, không viết test nghiệp vụ

### API hoặc màn hình

- Duyệt phim/lịch, quản trị cấu hình, đăng ký và xác thực, đặt vé tài khoản, đặt vé guest, vận hành và soát vé.
- Các nhóm nghiệp vụ cung cấp dữ liệu và endpoint;
- AI sinh UI, N5 kiểm thử.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W3-N5](../ac-evidence.md#w3-n5-evidence)

#### Tích hợp và nghiệm thu API thật

<a name="w3-n5-ac01"></a>

- [ ] **W3-N5-AC01** — N5 chỉ có **một AC theo dõi tích hợp/blocker Tuần 3** ngay trên `ac-evidence.md`/`requirement-traceability.md`: link PR/SHA/CI và API/E2E/DB/performance baseline/final do N1–N4 bàn giao, owner/issue và tiến độ xử lý; nhận review theo luồng N1 Auth/direct Staff login/logout, N2 Operations/check-in và DB role, N3 Booking/cancel/QR, N4 Payment/webhook, N1 Notification/email, frontend Checkout/Payment/Bookings/Tickets và Customer–Guest E2E; N5 chỉ sửa shared/feature N5 khi cần. Không lập tracker khác hoặc chạy lại test module.

> Phạm vi / lưu ý: Không tạo lại nền tảng từ đầu.

<a name="w3-n5-ac02"></a>

- [ ] **W3-N5-AC02** — N5 **tích hợp và xác minh CI**: generator/registry/Redocly lint/drift do N5 duy trì sinh đúng 3 OpenAPI/Swagger và phát hiện spec drift; chạy validation/schema N1–N4, **HMAC khóa cố định/restart N1**, DB seed/role/perf script N2, Booking/outbox N3, Payment/webhook/transport/retry N4, UI/RTL/Playwright smoke; lưu CI artifact/command, **kiểm contract và secret không rò repo/build/log**, lỗi module do owner sửa. Mock không thay E2E API thật. CI tích hợp public-code lookup/xác minh HMAC signature, public-code collision 10 thử tổng, Notification dedup/replay và check-in 422/404/409/429 của N1–N4.

<a name="w3-n5-ac03"></a>

- [ ] **W3-N5-AC03** — Kiểm tra 360/768/1280 px, tải lại URL và trang chia sẻ SSR.

<a name="w3-n5-ac04"></a>

- [ ] **W3-N5-AC04** — Nghiệm thu FR theo vai trò và TECH-02..06 trên API thật, bao gồm **vé QR/email/tra cứu** giữ nguyên và hiển thị **`qrToken` dạng văn bản có thể sao chép** cạnh QR ở mọi màn người dùng có quyền xem vé `valid` thuộc booking `confirmed` (Guest qua mã tra cứu, Customer qua đơn mình); không lộ với `checked_in`/`void`/khác chủ, không cấp credential mới hoặc ghi token vào log.


<a name="w3-n5-ac05"></a>

- [ ] **W3-N5-AC05** — Form Admin tạo Staff/Manager gửi đúng role và cinemaId qua API thật; hiển thị kết quả tạo tài khoản và lỗi theo API-10.

<a name="w3-n5-ac06"></a>

- [ ] **W3-N5-AC06** — Admin hủy hỗ trợ qua API thật theo cùng policy, hiển thị trạng thái/kết quả.

<a name="w3-n5-ac07"></a>

- [ ] **W3-N5-AC07** — Dashboard Recharts hiển thị dữ liệu report thật, đúng chiều groupBy và totals.

<a name="w3-n5-ac08"></a>

- [ ] **W3-N5-AC08** — Tái sử dụng form/component W2-N5, không mock các endpoint nghiệp vụ trong ca nghiệm thu.

<a name="w3-n5-ac09"></a>

- [ ] **W3-N5-AC09** — N5 tích hợp form Admin tạo Staff/Manager bằng email/fullName/role/cinemaId/password ban đầu trên Core thật; active/login trực tiếp, validation/duplicate/permission errors; N1 sở hữu E2E nghiệp vụ, không activation UI.

<a name="w3-n5-ac10"></a>

- [ ] **W3-N5-AC10** — N5 bỏ UI/route/form/fixture Staff activation và resend; Admin tạo Staff/Manager bằng mật khẩu ban đầu, không log/hiển thị lại mật khẩu trong response; Customer verify/reset UI giữ nguyên. N5 nối hai form đổi/reset mật khẩu với Core thật; self thành công clear access/cache/session và điều hướng login, Admin reset giữ phiên Admin; 401 INVALID_CREDENTIALS không auto-refresh, 403/404/422/429, không log/password persistence; N1 sở hữu E2E.

<a name="w3-n5-ac11"></a>

- [ ] **W3-N5-AC11** — N5 tích hợp **form Staff/Manager/Admin nhập hoặc dán `qrToken`** với Core API **thật**: chỉ một phương thức nhập văn bản, gửi `POST /api/v1/ticket-check-ins` theo body/schema `{ qrToken }`, hiển thị trạng thái check-in/response, loading/validation/error; giữ role/scope và không tạo credential. N2 E2E/DB, N3 ticket fixture; không dùng mock để nghiệm thu API thật. API thật 422 sai format, 404 sai mã/rạp, 409 vé đã dùng, 429 rate limit; không camera. Gộp toàn bộ nghiệm thu hiển thị 404 sai mã/sai rạp, 409 mã đã dùng, giữ nội dung nhập để sửa, không xác nhận lại trái chính sách; N2 E2E/DB assert không mutation sai, N3 hỗ trợ rule Ticket. Hồi quy cả mã raw lowercase/dash/whitespace trên API thật.




> Phạm vi / lưu ý: Không assert access JWT đã phát bị vô hiệu ngay chỉ do logout.

<a name="w3-n5-ac12"></a>

- [ ] **W3-N5-AC12** — Kiểm logout với Core API thật: HTTP 200, refresh cookie bị xóa, client xóa access token RAM và protected route yêu cầu login; đối chiếu N1 evidence refresh family revoked, refresh cũ trả 401.

<a name="w3-n5-ac13"></a>

- [ ] **W3-N5-AC13** — N5 RTL form/SeatMap/shared (>=2 component theo yêu cầu); N4 RTL Checkout/Payment/Bookings/Tickets, N5 ghép CI.

<a name="w3-n5-ac14"></a>

- [ ] **W3-N5-AC14** — Reducer test kiểm các action chọn/đổi/nhả/reset ghế và combo theo state contract.

<a name="w3-n5-ac15"></a>

- [ ] **W3-N5-AC15** — WCAG/keyboard/label/alt/Intl, 360/768/1280 và admin tablet.

<a name="w3-n5-ac16"></a>

- [ ] **W3-N5-AC16** — Lưu sơ đồ route/component/Flux/state.

#### Hồi quy, kiểm thử và phát hành

**File kiểm thử và bàn giao:**

- `README.md`
- `render.yaml`
- `apps/web/vercel.json`
- `.github/workflows/verify.yml`, `packages/contracts/` generator/registry/Redocly/drift do N5 sở hữu
- `docs/evidence/release.md`

<a name="w3-n5-ac17"></a>

- [ ] **W3-N5-AC17** — N5 cập nhật **README gốc và bàn giao**: link README service/module và lệnh test của N1–N4, clone/Compose/CI/smoke, **URL SPA/Swagger/3 Render API** truy cập được, tài khoản demo và **cấp quyền repo cho người chấm**; N5 không viết lại hướng dẫn nghiệp vụ module.

> Phạm vi / lưu ý: Không tải video lớn vào Git.

<a name="w3-n5-ac18"></a>

- [ ] **W3-N5-AC18** — N5 nghiệm thu **CI release** xanh trên commit final, lưu link workflow/job/SHA/artifact cho lint/test/build/Redocly drift/security/Playwright; tích hợp **npm audit**, lưu kết quả và phân lỗi dependency backend cho N1–N4 sửa, frontend N4 sửa feature N4, N5 sửa shared/feature N5; không báo xanh nếu check bắt buộc chưa đạt.

<a name="w3-n5-ac19"></a>

- [ ] **W3-N5-AC19** — N5 thu coverage `services/api` từ CI đạt ≥60%, chuyển test thiếu cho đúng owner API bổ sung; N5 không tự viết unit/API integration test thay owner.

<a name="w3-n5-ac20"></a>

- [ ] **W3-N5-AC20** — Hồi quy responsive/WCAG AA trên production build final (360/768/1280, keyboard/label/alt), lưu kết quả sau fix; khác kiểm tra responsive ban đầu [W3-N5-AC03](tuan-3.md#w3-n5-ac03) và accessibility [W3-N5-AC15](tuan-3.md#w3-n5-ac15).

> Phạm vi / lưu ý: Không ghi đạt khi chưa đo.

<a name="w3-n5-ac21"></a>

- [ ] **W3-N5-AC21** — N5 thiết lập/chạy pipeline Playwright trên Compose và **tổng hợp** năm luồng API thật: N1 Auth, N2 Admin/Operations, N4 Customer/Guest; lấy report/artifact từ owner, không tự viết hoặc chạy lại thủ công test nghiệp vụ.

<a name="w3-n5-ac22"></a>

- [ ] **W3-N5-AC22** — Từ clone sạch, chạy Compose **thành công theo lệnh README** với SPA, ba service và PostgreSQL; health/API smoke đạt, lưu lệnh và log.

<a name="w3-n5-ac23"></a>

- [ ] **W3-N5-AC23** — **N5 trực tiếp deploy Core API, Payment, Notification trên Render Free và SPA trên Vercel**, cấu hình env/secret, kiểm HTTPS/health/Swagger/SPA/webhook/email demo; lưu URL, lệnh, log, PR/CI evidence. N1–N4 chỉ bàn giao cấu hình/test và sửa lỗi module, không cần quyền Render workspace.

<a name="w3-n5-ac24"></a>

- [ ] **W3-N5-AC24** — N5 chỉ có **một AC tổng hợp nghiệm thu cuối kỳ** từ AC evidence/traceability: PR/CI artifacts và kết quả thực QA-01..05 (unit/API integration, RTL, coverage, **5 Playwright E2E API thật**), DB/SEC, performance API baseline/final N2 và web Lighthouse/CSR-SSR/bundle N1, route/Flux/SOA, cloud URLs cùng REP-01..07; nêu blocker/issue, phân biệt mock vs API thật và chỉ Done sau reviewer xác nhận. Không chạy lại test owner.

#### Tối ưu frontend

<a name="w3-n5-ac25"></a>

- [ ] **W3-N5-AC25** — N1 đo Lighthouse/CSR/SSR/bundle; N4 tối ưu chunk/component Checkout/Payment/Bookings/Tickets, N5 tối ưu shared/router/build/feature N5 và giao build cho N1 retest, không sửa chéo.

#### Review chéo trên GitHub

<a name="w3-n5-ac26"></a>

- [ ] **W3-N5-AC26** — N5 hoàn thành review các PR của task ở mục **Chịu trách nhiệm review**, chỉ trong phạm vi được giao; lưu link PR, GitHub Review/nhận xét cụ thể và commit SHA đã xem, ghi kết luận cùng link phản hồi/issue nếu cần. Không bắt reviewer kiểm tra toàn bộ công việc owner.

## Điều kiện chốt tuần

- Luồng API thật đăng ký/đăng nhập → duyệt phim/chọn suất → hold/checkout Guest/Customer → Payment/Notification → nhận/tra cứu QR → check-in đạt trên DB test, qua HTTPS sau deploy.
- Admin/Manager CRUD và vận hành suất, danh sách khán giả, dashboard doanh thu theo role/rạp; UI đã nối API thật.
- Test/CI/E2E và assertion DB bao phủ cạnh tranh ghế, thanh toán/hủy/hoàn, idempotency, webhook mismatch, auth/role; kết quả minh chứng kỹ thuật gắn AC.
- N5 trực tiếp deploy cả Core API, Payment, Notification lên Render Free và SPA lên Vercel; Compose từ clone sạch, Supabase Free, Render, Vercel và inbox email demo hoạt động, không đòi mua domain/subdomain riêng.
- Kiểm responsive, accessibility, Lighthouse/bundle, API warm/cold và cập nhật traceability.



### Ranh giới triển khai mã vé mới (không mở thêm scope)

- **N1** sở hữu Auth/Users, Core credential/Ticket HMAC helper `services/api/src/modules/credentials/crypto.js`, config validation, Core middleware/rate limit **và toàn bộ Notification Service** Tuần 2–3 (REST/schema/templates/delivery/retry/tests/deploy handoff); đo web và review N2/N3/N4/N5 đúng phạm vi. Trong riêng nghiệp vụ mã vé, N1 cung cấp helper cho N3 phát hành và N2 check-in.
- **N2** sở hữu baseline DDL theo Database Contract, migration runner phối hợp N5, seed entrypoint và seed Catalog/Showtimes/Pricing; N1/N3/N4 viết seed module, N5 thực thi môi trường. N2 sở hữu `operations/` check-in API/SQL và review N3 locking.
- **N3** sở hữu `booking/`, `tickets/` issuance/lookup/collision public-code và immutable Booking/Ticket Core outbox, không sửa Operations; review N2 transaction, N1 ticket payload/Notification dedup-retry interface và N4 Payment event/refund contract.
- **N4** sở hữu Payment Service, webhook sender/Core receiver transport/retry, frontend `checkout/payment/lookup/bookings/tickets` và E2E Customer/Guest; không sửa shared/SeatMap hoặc nhận Core key.
- **N5** sở hữu shared SPA/router/API client/Booking Context/reducer/theme, feature `catalog/auth/profile/seatmap/admin/operations`, tooling/CI/env/cloud và duy nhất deploy; N4/N5 cùng sửa FE đúng feature, N1–N3 không sửa.

**Soát vé:** chỉ dùng `POST /api/v1/ticket-check-ins` nhập/dán mã; không camera permission/stream/scanner/fallback/fake-camera/fixture hay test thiết bị. Giữ nguyên toàn bộ nghiệp vụ và transaction/locking khác.
