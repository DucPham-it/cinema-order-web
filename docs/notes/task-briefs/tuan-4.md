# Phiếu giao việc Tuần 4 · Kiểm thử, minh chứng và phát hành Free

**7 giờ/người · 35 giờ-người.**

### Phạm vi và quy ước

- Các API viết tương đối với `/api/v1` trừ `/health`.
- Dấu ngoặc nhọn giữa tên file là các file riêng có cùng thư mục.
- File đã có thì sửa, file mới thì tạo khi module cần.
- Các file kiểm thử module ở `services/<dịch-vụ>/test/`.
- Giữ DB test tách môi trường cloud.
- Frontend do AI sinh, N5 nghiệm thu và lắp ghép.

### Phụ thuộc trong tuần

- Kiểm tra ba role của project Supabase đã chốt trước ngày deploy;
- chạy smoke Free trước khi quay video;
- khoá phạm vi mở rộng cho tới khi toàn bộ luồng bắt buộc được nghiệm thu.

Theo dõi [ma trận truy vết](../requirement-traceability.md) và [bảng kết quả theo AC](../ac-evidence.md). Mỗi checkbox có AC ID cố định; PR ghi AC ID → mã yêu cầu → test/minh chứng → kết quả. Chỉ tick khi chính AC đạt. Không đánh số lại khi sửa câu hoặc di chuyển; AC mới dùng số chưa cấp, không tái sử dụng mã đã bỏ.

### Nguồn contract

- [Database Contract](../../design/database-contract.md)
- [Core OpenAPI](../../../contracts/openapi.core.json)
- [Payment OpenAPI](../../../contracts/openapi.payment.json)
- [Notification OpenAPI](../../../contracts/openapi.notification.json)
- [tiêu chí nghiệm thu chung](../../design/yeu-cau-bat-buoc-va-nghiem-thu.md)

Cơ chế credential HMAC, key rotation và email action outbox được quy định tại Database Contract mục 3.2.

<a name="w4-n1"></a>

## N1 · Minh chứng xác thực và phân quyền

- **Task ID:** `W4-N1`
- **Nhánh:** `test/auth-hardening`
- **Review:** N3.

### File giao việc

- `services/api/test/auth.test.js`
- `services/api/test/authorization.test.js`
- `docs/evidence/auth.md`

### API hoặc màn hình

- Smoke /auth/login, /auth/refresh, /auth/logout, /me, /admin/users và các rule scope.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W4-N1](../ac-evidence.md#w4-n1-evidence)

#### Kích hoạt nhân viên

<a name="w4-n1-ac01"></a>

- [ ] **W4-N1-AC01** — Hồi quy ba endpoint tạo/kích hoạt/gửi lại lời mời Staff/Manager theo API-10.

<a name="w4-n1-ac02"></a>

- [ ] **W4-N1-AC02** — Hồi quy token kích hoạt TTL 24h, chỉ dùng thành công một lần.

<a name="w4-n1-ac03"></a>

- [ ] **W4-N1-AC03** — Hồi quy từ chối chuyển Customer thành tài khoản vận hành.

<a name="w4-n1-ac04"></a>

- [ ] **W4-N1-AC04** — Hồi quy response User đúng DTO, không lộ password/hash/refresh token.

#### Bảng ca bảo mật

<a name="w4-n1-ac05"></a>

- [ ] **W4-N1-AC05** — Có bảng ca JWT hết hạn/sai, refresh dùng lại, Origin sai và rạp sai.

<a name="w4-n1-ac06"></a>

- [ ] **W4-N1-AC06** — Test chạy qua CI trên DB test.

<a name="w4-n1-ac07"></a>

- [ ] **W4-N1-AC07** — Minh chứng public không lộ cookie/token.

<a name="w4-n1-ac08"></a>

- [ ] **W4-N1-AC08** — Đủ tài khoản demo theo vai trò.

#### Hồi quy Auth và phân quyền

<a name="w4-n1-ac09"></a>

- [ ] **W4-N1-AC09** — Minh chứng SEC-01..03/05/08 và QA-01/02: tamper, expired, alg none, claims sai.

<a name="w4-n1-ac10"></a>

- [ ] **W4-N1-AC10** — Refresh reuse/reset/lock, Origin, IDOR, DTO, secret không lộ.

<a name="w4-n1-ac11"></a>

- [ ] **W4-N1-AC11** — Test kích hoạt Staff/Manager hết hạn/replay/role/rạp và TTL.

<a name="w4-n1-ac12"></a>

- [ ] **W4-N1-AC12** — Tài khoản vận hành không checkout, Staff đọc đúng rạp không ghi.

<a name="w4-n2"></a>

## N2 · Dữ liệu, truy vấn và kiểm toán số liệu

- **Task ID:** `W4-N2`
- **Nhánh:** `test/catalog-reporting-evidence`
- **Review:** N3.

### File giao việc

- `services/api/test/catalog.test.js`
- `services/api/test/reporting.test.js`
- `docs/evidence/data-and-perf.md`

### API hoặc màn hình

- GET /movies, /showtimes, /operations/reports/sales.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W4-N2](../ac-evidence.md#w4-n2-evidence)

#### Đo lại API danh sách

> Phạm vi / lưu ý: Giải thích sai lệch.

<a name="w4-n2-ac01"></a>

- [ ] **W4-N2-AC01** — Đo lại cùng manifest/phương pháp T3, lưu docs/evidence/perf/t4-api-list.md, raw/EXPLAIN và bảng trước/sau.

#### Database và DTO

<a name="w4-n2-ac02"></a>

- [ ] **W4-N2-AC02** — Database Contract xác định segment_no, occupied_until, snapshot.

<a name="w4-n2-ac03"></a>

- [ ] **W4-N2-AC03** — Hồi quy giá 0 VND được lưu và trả đúng, không bị loại khi mở bán.

<a name="w4-n2-ac04"></a>

- [ ] **W4-N2-AC04** — Report DTO groupKey/label/movieId/cinemaId/date, totals toàn bộ bộ lọc.

#### Đối soát và minh chứng

<a name="w4-n2-ac05"></a>

- [ ] **W4-N2-AC05** — Đối chiếu seed và dữ liệu hủy/hoàn.

<a name="w4-n2-ac06"></a>

- [ ] **W4-N2-AC06** — Report đúng quyền và VND.

<a name="w4-n2-ac07"></a>

- [ ] **W4-N2-AC07** — Ghi kích thước dữ liệu, thời điểm đo, EXPLAIN ANALYZE và thời gian danh sách khi service đã ấm, mục tiêu dưới 200 ms.

#### ERD, truy vấn và báo cáo

<a name="w4-n2-ac08"></a>

- [ ] **W4-N2-AC08** — REP-03/06: ERD/table/constraint/index, EXPLAIN dữ liệu mẫu và thời gian list.

<a name="w4-n2-ac09"></a>

- [ ] **W4-N2-AC09** — Injection/sort whitelist, pagination, N+1.

<a name="w4-n2-ac10"></a>

- [ ] **W4-N2-AC10** — Lịch 15 phút đúng biên/concurrency, layout/inactive/archive.

<a name="w4-n2-ac11"></a>

- [ ] **W4-N2-AC11** — Report từ processed_payment_events, tách ròng vé/combo, ba số vé, snapshot occupancy, refund không nhân dòng.

<a name="w4-n3"></a>

## N3 · Kiểm thử giao dịch và ghế

- **Task ID:** `W4-N3`
- **Nhánh:** `test/booking-transaction-evidence`
- **Review:** N4.

### File giao việc

- `services/api/test/booking.test.js`
- `services/api/test/tickets.test.js`
- `docs/evidence/booking.md`

### API hoặc màn hình

- POST holds/bookings/cancellations/ticket-check-ins;
- PATCH /holds/{holdId};
- GET /showtimes/{showtimeId}/seats.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W4-N3](../ac-evidence.md#w4-n3-evidence)

#### Đo lại API ghế

<a name="w4-n3-ac01"></a>

- [ ] **W4-N3-AC01** — Đo lại cùng manifest/phương pháp T3, lưu docs/evidence/perf/t4-api-seats.md và raw.

<a name="w4-n3-ac02"></a>

- [ ] **W4-N3-AC02** — Đối chiếu baseline.

#### Schema và credential

<a name="w4-n3-ac03"></a>

- [ ] **W4-N3-AC03** — OpenAPI đã có X-Guest-Session, Idempotency-Key tạo hold, expectedVersion/holdVersion, paymentRequired và DTO QR.

<a name="w4-n3-ac04"></a>

- [ ] **W4-N3-AC04** — Credential helper HMAC cố định theo purpose/UUID/key version, DB hash; test purpose separation và sai mã.

<a name="w4-n3-ac05"></a>

- [ ] **W4-N3-AC05** — Hồi quy rotate key active giữ mã đã phát theo version cũ.

<a name="w4-n3-ac06"></a>

- [ ] **W4-N3-AC06** — Hồi quy PATCH/replay giữ mã credential gốc.

<a name="w4-n3-ac07"></a>

- [ ] **W4-N3-AC07** — Hồi quy tái tạo QR valid từ ticket ID/key version.

<a name="w4-n3-ac08"></a>

> **W4-N3-AC08 — Retired.** Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W4-N3-AC19](tuan-4.md#w4-n3-ac19).

<a name="w4-n3-ac09"></a>

> **W4-N3-AC09 — Retired.** Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W4-N3-AC21](tuan-4.md#w4-n3-ac21).

<a name="w4-n3-ac10"></a>

> **W4-N3-AC10 — Retired.** Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W4-N3-AC23](tuan-4.md#w4-n3-ac23).

<a name="w4-n3-ac11"></a>

- [ ] **W4-N3-AC11** — Hồi quy xem lại QR valid đúng quyền; checked_in/void không trả raw QR.

#### Minh chứng giao dịch

> Phạm vi / lưu ý: Nếu trượt ghi kết quả và điều kiện.

<a name="w4-n3-ac12"></a>

- [ ] **W4-N3-AC12** — Lưu test tranh ghế: hai request cùng ghế chỉ một thành công.

<a name="w4-n3-ac13"></a>

- [ ] **W4-N3-AC13** — Lưu test giữ nhiều ghế thất bại rollback toàn bộ, không giữ một phần.

<a name="w4-n3-ac14"></a>

- [ ] **W4-N3-AC14** — Lưu test hold hết hạn được giải phóng, hold cũ không hồi sinh.

<a name="w4-n3-ac15"></a>

- [ ] **W4-N3-AC15** — Lưu test payment success đến muộn khi không còn giữ ghế: không phát vé, queue refund.

<a name="w4-n3-ac16"></a>

- [ ] **W4-N3-AC16** — Lưu test race hủy/soát vé: chỉ chuyển trạng thái hợp lệ theo transaction.

<a name="w4-n3-ac17"></a>

- [ ] **W4-N3-AC17** — Lưu test QR check-in một lần, request lặp không tạo thêm check-in.

<a name="w4-n3-ac18"></a>

- [ ] **W4-N3-AC18** — Đo API ghế khi ấm, mục tiêu dưới 100 ms.

#### Hồi quy booking và thanh toán

<a name="w4-n3-ac19"></a>

- [ ] **W4-N3-AC19** — Hồi quy chặn ghế lẻ mới ở giữa segment, không chặn ghế sát mép.

<a name="w4-n3-ac20"></a>

- [ ] **W4-N3-AC20** — Hồi quy giới hạn tối đa 8 vị trí ghế trên hold.

<a name="w4-n3-ac21"></a>

- [ ] **W4-N3-AC21** — Hồi quy booking tổng 0 confirmed, phát vé theo contract, không gọi Payment.

<a name="w4-n3-ac22"></a>

- [ ] **W4-N3-AC22** — Hồi quy hủy booking free đủ điều kiện trả 200 và giải phóng ghế.

<a name="w4-n3-ac23"></a>

- [ ] **W4-N3-AC23** — Hồi quy hủy booking pending trả 200 và giải phóng ghế.

<a name="w4-n3-ac24"></a>

- [ ] **W4-N3-AC24** — Hồi quy giá chốt tại booking tính từ Core, kể cả giá 0.

<a name="w4-n3-ac25"></a>

- [ ] **W4-N3-AC25** — Test idempotency concurrent/replay 7 ngày và invariant sau retention.

<a name="w4-n3-ac26"></a>

- [ ] **W4-N3-AC26** — Hồi quy now >= expires_at: nhả ghế, không hồi sinh hold.

<a name="w4-n3-ac27"></a>

- [ ] **W4-N3-AC27** — Đổi hold atomic thành công, giữ TTL.

<a name="w4-n3-ac28"></a>

- [ ] **W4-N3-AC28** — Đổi hold lỗi rollback, giữ ghế cũ còn hiệu lực.

<a name="w4-n3-ac29"></a>

- [ ] **W4-N3-AC29** — Race đổi/giữ/tạo đơn/nhả/expiry giữ invariant.

<a name="w4-n3-ac30"></a>

- [ ] **W4-N3-AC30** — Hold converted thành booking không đổi được (409).

<a name="w4-n3-ac31"></a>

- [ ] **W4-N3-AC31** — Fail terminal nhả ghế và 409 thanh toán lại.

<a name="w4-n3-ac32"></a>

- [ ] **W4-N3-AC32** — Late/duplicate success xử lý refund theo contract.

#### Hủy, check-in và chống giữ ảo

<a name="w4-n3-ac33"></a>

- [ ] **W4-N3-AC33** — Admin hủy cùng policy, không override.

<a name="w4-n3-ac34"></a>

- [ ] **W4-N3-AC34** — Check-in hợp lệ trong cửa sổ ±30 phút và trước endsAt; ngoài cửa sổ bị từ chối.

<a name="w4-n3-ac35"></a>

- [ ] **W4-N3-AC35** — Race hủy/soát giữ invariant, không soát vé đã void hoặc hủy vé đã sử dụng trái policy.

<a name="w4-n3-ac36"></a>

- [ ] **W4-N3-AC36** — Seat API, chống giữ ảo/rate-limit và minh chứng.

<a name="w4-n4"></a>

## N4 · Kiểm thử và demo tích hợp liên dịch vụ

- **Task ID:** `W4-N4`
- **Nhánh:** `test/payment-notification-evidence`
- **Review:** N3.

### File giao việc

- `services/payment/test/payment.test.js`
- `services/notification/test/jobs.test.js`
- `docs/evidence/service-integration.md`

### API hoặc màn hình

- Tạo payment, callback, refund, email verify/ticket trong môi trường demo.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W4-N4](../ac-evidence.md#w4-n4-evidence)

#### Hồi quy mismatch liên dịch vụ

> Phạm vi / lưu ý: Mock 409 không thay test receiver.

<a name="w4-n4-ac01"></a>

- [ ] **W4-N4-AC01** — Hồi quy bài tích hợp W3-N3/W3-N4: chữ ký hợp lệ nhưng amount/reference không khớp → Core thật 409, snapshot booking/attempt/ghế không đổi, không thêm vé/outbox email/processed events.

<a name="w4-n4-ac02"></a>

- [ ] **W4-N4-AC02** — Đối chiếu report trước/sau từ N2.

<a name="w4-n4-ac03"></a>

- [ ] **W4-N4-AC03** — N4 chứng minh delivery/cảnh báo/retry đúng identity, N3 chứng minh hậu điều kiện DB Core, N2 chứng minh doanh thu.

<a name="w4-n4-ac04"></a>

- [ ] **W4-N4-AC04** — Refund tự động có fixture lỗi, retry cùng refundRef.

<a name="w4-n4-ac05"></a>

- [ ] **W4-N4-AC05** — Notification xử lý đủ bốn template theo API-11: `verify_email`, `reset_password`, `staff_activation`, `ticket_issued`.

#### Minh chứng retry và email

<a name="w4-n4-ac06"></a>

- [ ] **W4-N4-AC06** — Replay event trùng không tạo thêm payment projection, vé hoặc notification theo contract.

<a name="w4-n4-ac07"></a>

- [ ] **W4-N4-AC07** — Webhook chữ ký/credential sai bị từ chối, không mutate nghiệp vụ.

<a name="w4-n4-ac08"></a>

- [ ] **W4-N4-AC08** — Retry không vượt số lượt tự động đã chốt theo DB-06.

<a name="w4-n4-ac09"></a>

- [ ] **W4-N4-AC09** — Lỗi gửi email không làm mất trạng thái booking/ticket đã xác nhận.

<a name="w4-n4-ac10"></a>

- [ ] **W4-N4-AC10** — Có minh chứng email demo nhận được và QR hợp lệ.

<a name="w4-n4-ac11"></a>

- [ ] **W4-N4-AC11** — Ghi rõ phương án Free đã chạy được.

#### Bảo mật liên dịch vụ

<a name="w4-n4-ac12"></a>

- [ ] **W4-N4-AC12** — API key nội bộ sai bị từ chối 401.

<a name="w4-n4-ac13"></a>

- [ ] **W4-N4-AC13** — Webhook HMAC sai hoặc timestamp quá 5 phút bị từ chối 401.

<a name="w4-n4-ac14"></a>

- [ ] **W4-N4-AC14** — Service JWT sai audience bị từ chối 401.

<a name="w4-n4-ac15"></a>

- [ ] **W4-N4-AC15** — Replay event không xử lý nghiệp vụ lần hai.

<a name="w4-n4-ac16"></a>

- [ ] **W4-N4-AC16** — REST timeout được xử lý theo timeout/retry contract, không treo worker hoặc tạo giao dịch trùng.

<a name="w4-n4-ac17"></a>

- [ ] **W4-N4-AC17** — Failure/callback replay/thu muộn/thừa.

<a name="w4-n4-ac18"></a>

- [ ] **W4-N4-AC18** — Tối đa 3 retry sau lần đầu, tổng 4 lượt tự động.

<a name="w4-n4-ac19"></a>

- [ ] **W4-N4-AC19** — Lease hết hạn sau restart cho phép recovery đúng identity, không xử lý đồng thời trái contract.

<a name="w4-n4-ac20"></a>

- [ ] **W4-N4-AC20** — Refund lỗi không nhả ghế bán.

<a name="w4-n4-ac21"></a>

- [ ] **W4-N4-AC21** — Request ID và log không credential.

<a name="w4-n4-ac22"></a>

- [ ] **W4-N4-AC22** — Email kích hoạt và vé thật.

<a name="w4-n4-ac23"></a>

- [ ] **W4-N4-AC23** — REP-02/06 so sánh API key/HMAC/Ed25519.

<a name="w4-n5"></a>

## N5 · Phát hành và gom bài nộp

- **Task ID:** `W4-N5`
- **Nhánh:** `chore/release-demo`
- **Review:** N1–N4.

### File giao việc

- `README.md`
- `render.yaml`
- `apps/web/vercel.json`
- `.github/workflows/verify.yml`
- `docs/evidence/release.md`

### API hoặc màn hình

- Smoke ba /health, Swagger, 5 luồng đề bài, UI responsive, SSR/CSR và trailer.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W4-N5](../ac-evidence.md#w4-n5-evidence)

#### Số đo và báo cáo

<a name="w4-n5-ac01"></a>

- [ ] **W4-N5-AC01** — Lưu docs/evidence/perf/t4-web.md, raw Lighthouse/CSR/SSR/bundle, so sánh T3→T4 và trade-off CSR/SSR.

<a name="w4-n5-ac02"></a>

- [ ] **W4-N5-AC02** — Warm cloud smoke tách local benchmark, cold Free ghi riêng.

<a name="w4-n5-ac03"></a>

- [ ] **W4-N5-AC03** — REP-02/06 dùng số đo thật.

<a name="w4-n5-ac04"></a>

- [ ] **W4-N5-AC04** — Mã QA/REP chỉ Done khi có PR/evidence và reviewer xác nhận.

#### Contract, secret và README

<a name="w4-n5-ac05"></a>

- [ ] **W4-N5-AC05** — Kiểm hồi quy generator/Redocly/drift check, keyring và seed đã triển khai T2–3.

<a name="w4-n5-ac06"></a>

- [ ] **W4-N5-AC06** — Không còn lỗi contract/secret.

<a name="w4-n5-ac07"></a>

- [ ] **W4-N5-AC07** — Rà README cả ba service và tất cả module có lệnh test đúng.

<a name="w4-n5-ac08"></a>

- [ ] **W4-N5-AC08** — Hoàn tất ma trận theo PR và evidence thật.

#### CI và bài nộp

> Phạm vi / lưu ý: Không tải video lớn vào Git.

<a name="w4-n5-ac09"></a>

- [ ] **W4-N5-AC09** — Workflow CI release chạy xanh, lưu link job.

<a name="w4-n5-ac10"></a>

- [ ] **W4-N5-AC10** — Coverage services/api đạt ít nhất 60%, có report CI.

<a name="w4-n5-ac11"></a>

> **W4-N5-AC11 — Retired.** Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W4-N5-AC24](tuan-4.md#w4-n5-ac24).

<a name="w4-n5-ac12"></a>

- [ ] **W4-N5-AC12** — Có bản ghi kết quả chạy đủ 5 luồng nghiệp vụ thật.

<a name="w4-n5-ac13"></a>

- [ ] **W4-N5-AC13** — README ghi URL SPA và Swagger truy cập được.

<a name="w4-n5-ac14"></a>

- [ ] **W4-N5-AC14** — README có lệnh chạy Compose tái lập được từ clone sạch.

<a name="w4-n5-ac15"></a>

- [ ] **W4-N5-AC15** — Repository cấp quyền truy cập cho người chấm.

<a name="w4-n5-ac16"></a>

- [ ] **W4-N5-AC16** — Báo cáo PDF đủ nội dung REP-01..07 theo đề.

<a name="w4-n5-ac17"></a>

- [ ] **W4-N5-AC17** — Video demo không quá 15 phút, đủ 5 luồng.

#### Ngưỡng kiểm thử và hiệu năng

<a name="w4-n5-ac18"></a>

- [ ] **W4-N5-AC18** — CI có báo cáo các kiểm thử QA-01..05 và kết quả thực tế.

<a name="w4-n5-ac19"></a>

> **W4-N5-AC19 — Retired.** Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W4-N5-AC10](tuan-4.md#w4-n5-ac10).

<a name="w4-n5-ac20"></a>

- [ ] **W4-N5-AC20** — CI chạy npm audit, ghi kết quả và xử lý lỗi bảo mật theo yêu cầu.

<a name="w4-n5-ac21"></a>

- [ ] **W4-N5-AC21** — Request có body vượt giới hạn cấu hình trả `413`.

<a name="w4-n5-ac22"></a>

- [ ] **W4-N5-AC22** — Request vượt rate limit cấu hình trả 429.

<a name="w4-n5-ac23"></a>

- [ ] **W4-N5-AC23** — Initial bundle gzip không quá 250 KB theo runbook QA-06.

<a name="w4-n5-ac24"></a>

- [ ] **W4-N5-AC24** — Lighthouse Performance desktop trang chủ: trung vị ít nhất 80 theo runbook; lưu đủ số đo.

<a name="w4-n5-ac25"></a>

- [ ] **W4-N5-AC25** — Kiểm compression và cache theo QA-06; lưu header/kết quả đo.

<a name="w4-n5-ac26"></a>

- [ ] **W4-N5-AC26** — Lưu số đo CSR/SSR cùng điều kiện, so sánh T3/T4 theo runbook.

<a name="w4-n5-ac27"></a>

- [ ] **W4-N5-AC27** — Kiểm responsive 360/768/1280, keyboard/label/alt và WCAG AA theo QA-07.

#### E2E và phát hành

> Phạm vi / lưu ý: Không ghi đạt khi chưa đo.

<a name="w4-n5-ac28"></a>

- [ ] **W4-N5-AC28** — Playwright chạy đủ 5 luồng đề bài trên Compose với API thật.

<a name="w4-n5-ac29"></a>

- [ ] **W4-N5-AC29** — E2E đổi ghế thất bại rollback, giữ ghế cũ còn hiệu lực; countdown không reset.

<a name="w4-n5-ac30"></a>

- [ ] **W4-N5-AC30** — E2E booking free confirmed bỏ qua Payment.

<a name="w4-n5-ac31"></a>

- [ ] **W4-N5-AC31** — E2E hủy pending thành công, ghế được nhả.

<a name="w4-n5-ac32"></a>

- [ ] **W4-N5-AC32** — E2E Admin tạo nhân viên, nhận link, kích hoạt và login đúng role/rạp.

<a name="w4-n5-ac33"></a>

- [ ] **W4-N5-AC33** — E2E xem lại QR valid đúng quyền; vé đã dùng/void không trả raw QR.

<a name="w4-n5-ac34"></a>

- [ ] **W4-N5-AC34** — Demo camera QR thật trên HTTPS và nhập mã thủ công; check-in qua API thật.

<a name="w4-n5-ac35"></a>

- [ ] **W4-N5-AC35** — E2E report và form Admin hoạt động với API thật theo contract.

<a name="w4-n5-ac36"></a>

- [ ] **W4-N5-AC36** — Compose chạy thành công từ clone sạch theo README.

<a name="w4-n5-ac37"></a>

- [ ] **W4-N5-AC37** — SPA và Swagger truy cập public qua HTTPS.

<a name="w4-n5-ac38"></a>

- [ ] **W4-N5-AC38** — Kiểm role isolation: tài khoản DB runtime không truy cập schema ngoài quyền; API scope đúng vai trò.

<a name="w4-n5-ac39"></a>

- [ ] **W4-N5-AC39** — REP-01..07 đủ PDF/video <=15 phút/commit-PR.

## Điều kiện chốt tuần

- Có URL triển khai và các minh chứng chấm điểm, repo có quyền xem, báo cáo PDF và video không quá 15 phút.
- Ghi rõ hạng mục còn thiếu nếu phụ thuộc hạ tầng Free.
