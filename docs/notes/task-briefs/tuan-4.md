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

Theo dõi yêu cầu/PR/minh chứng tại [ma trận truy vết](../requirement-traceability.md); owner cập nhật đúng mã task và trạng thái khi nộp PR.

### Nguồn contract

- [Database Contract](../../design/database-contract.md)
- [Core OpenAPI](../../../contracts/openapi.core.json)
- [Payment OpenAPI](../../../contracts/openapi.payment.json)
- [Notification OpenAPI](../../../contracts/openapi.notification.json)
- [tiêu chí nghiệm thu chung](../../design/yeu-cau-bat-buoc-va-nghiem-thu.md)

Cơ chế credential HMAC, key rotation và email action outbox được quy định tại Database Contract mục 3.2.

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

- [ ] **Kích hoạt nhân viên**
  - Kích hoạt staff theo 3 endpoint Auth/Admin đã định nghĩa, token một lần 24h, không chuyển Customer sang vận hành;
  - response DTO User đầy đủ.

- [ ] **Bảng ca bảo mật**
  - Có bảng ca JWT hết hạn/sai, refresh dùng lại, Origin sai và rạp sai.
  - Test chạy qua CI trên DB test.
  - Minh chứng public không lộ cookie/token;
  - đủ tài khoản demo theo vai trò.

- [ ] **Hồi quy Auth và phân quyền**
  - Minh chứng SEC-01..03/05/08 và QA-01/02: tamper, expired, alg none, claims sai;
  - refresh reuse/reset/lock, Origin, IDOR, DTO, secret không lộ;
  - test kích hoạt Staff/Manager hết hạn/replay/role/rạp và TTL;
  - tài khoản vận hành không checkout, Staff đọc đúng rạp không ghi.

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

- [ ] **Đo lại API danh sách**
  - Đo lại cùng manifest/phương pháp T3, lưu docs/evidence/perf/t4-api-list.md, raw/EXPLAIN và bảng trước/sau;
  - giải thích sai lệch.

- [ ] **Database và DTO**
  - Database Contract xác định segment_no, occupied_until, snapshot;
  - giá 0 hợp lệ;
  - report DTO groupKey/label/movieId/cinemaId/date, totals toàn bộ bộ lọc.

- [ ] **Đối soát và minh chứng**
  - Đối chiếu seed và dữ liệu hủy/hoàn;
  - report đúng quyền và VND.
  - Ghi kích thước dữ liệu, thời điểm đo, EXPLAIN ANALYZE và thời gian danh sách khi service đã ấm, mục tiêu dưới 200 ms.

- [ ] **ERD, truy vấn và báo cáo**
  - REP-03/06: ERD/table/constraint/index, EXPLAIN dữ liệu mẫu và thời gian list;
  - injection/sort whitelist, pagination, N+1;
  - lịch 15 phút đúng biên/concurrency, layout/inactive/archive;
  - report từ processed_payment_events, tách ròng vé/combo, ba số vé, snapshot occupancy, refund không nhân dòng.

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

- [ ] **Đo lại API ghế**
  - Đo lại cùng manifest/phương pháp T3, lưu docs/evidence/perf/t4-api-seats.md và raw;
  - đối chiếu baseline.

- [ ] **Schema và credential**
  - OpenAPI đã có X-Guest-Session, Idempotency-Key tạo hold, expectedVersion/holdVersion, paymentRequired và DTO QR;
  - credential helper HMAC cố định theo purpose/UUID/key version, DB hash, PATCH/replay giữ mã, QR valid tái tạo, test purpose separation/key rotation/sai mã;
  - test ghế lẻ mép/giữa, miễn phí, cancel pending, xem QR lại.

- [ ] **Minh chứng giao dịch**
  - Có kết quả tranh ghế, nhiều ghế rollback, hết hạn, mất ghế khi payment về muộn, cancel/check-in đua nhau và QR một lần.
  - Đo API ghế khi ấm, mục tiêu dưới 100 ms;
  - nếu trượt ghi kết quả và điều kiện.

- [ ] **Hồi quy booking và thanh toán**
  - QA-01/02: ghế lẻ giữa hàng (không chặn mép)/max8, total0/free cancellation và pending cancellation, pricing, idempotency concurrent/replay 7 ngày và invariant sau retention, expiry;
  - đổi hold atomic thành công/rollback, giữ TTL, race đổi/giữ/tạo đơn/nhả/expiry, không đổi sau booking;
  - fail terminal nhả ghế và 409 thanh toán lại, late/duplicate success refund.

- [ ] **Hủy, check-in và chống giữ ảo**
  - Admin hủy cùng policy, không override;
  - QR check-in biên ±30 phút/endsAt, race hủy/soát;
  - seat API, chống giữ ảo/rate-limit và minh chứng.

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

- [ ] **Hồi quy mismatch liên dịch vụ**
  - Hồi quy bài tích hợp W3-N3/W3-N4: chữ ký hợp lệ nhưng amount/reference không khớp → Core thật 409, snapshot booking/attempt/ghế không đổi, không thêm vé/outbox email/processed events;
  - đối chiếu report trước/sau từ N2.
  - N4 chứng minh delivery/cảnh báo/retry đúng identity, N3 chứng minh hậu điều kiện DB Core, N2 chứng minh doanh thu.
  - Mock 409 không thay test receiver.
  - Refund tự động có fixture lỗi, retry cùng refundRef;
  - 4 template.

- [ ] **Minh chứng retry và email**
  - Test event trùng, chữ ký/credential sai, retry có giới hạn, lỗi gửi không làm mất trạng thái.
  - Có minh chứng email demo nhận được và QR hợp lệ;
  - ghi rõ phương án Free đã chạy được.

- [ ] **Bảo mật liên dịch vụ**
  - SEC-07: sai API key, HMAC sai/quá 5 phút, aud sai, replay, REST timeout;
  - failure/callback replay/thu muộn/thừa, 3 retry sau lần đầu, lease timeout/restart, refund lỗi không nhả ghế bán.
  - Request ID và log không credential;
  - email kích hoạt và vé thật;
  - REP-02/06 so sánh API key/HMAC/Ed25519.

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

- [ ] **Số đo và báo cáo**
  - Lưu docs/evidence/perf/t4-web.md, raw Lighthouse/CSR/SSR/bundle, so sánh T3→T4 và trade-off CSR/SSR;
  - warm cloud smoke tách local benchmark, cold Free ghi riêng.
  - REP-02/06 dùng số đo thật;
  - mã QA/REP chỉ Done khi có PR/evidence và reviewer xác nhận.

- [ ] **Contract, secret và README**
  - Kiểm hồi quy generator/Redocly/drift check, keyring và seed đã triển khai T2–3;
  - không còn lỗi contract/secret.
  - Rà README cả ba service và tất cả module có lệnh test đúng;
  - hoàn tất ma trận theo PR và evidence thật.

- [ ] **CI và bài nộp**
  - CI xanh, coverage services/api ≥60%, Lighthouse desktop ≥80 mục tiêu, có kết quả đo và bản ghi 5 luồng.
  - Ghi URL SPA/Swagger, cách chạy Compose, repo có quyền chấm, báo cáo PDF và video ≤15 phút.
  - Không tải video lớn vào Git.

- [ ] **Ngưỡng kiểm thử và hiệu năng**
  - CI QA-01..05, coverage Core >=60%, npm audit, body 413/rate 429;
  - QA-06 bundle <=250 KB gzip, Lighthouse >=80, compression/cache và số đo SSR/CSR;
  - QA-07 accessibility/responsive.

- [ ] **E2E và phát hành**
  - E2E 5 luồng và negative paths gồm đổi ghế atomic, free checkout, cancel pending, kích hoạt nhân viên, xem lại QR, camera HTTPS thật + nhập mã, report và form Admin;
  - Compose clone sạch, public SPA/Swagger HTTPS, role isolation;
  - REP-01..07 đủ PDF/video <=15 phút/commit-PR.
  - Không ghi đạt khi chưa đo.

## Điều kiện chốt tuần

- Có URL triển khai và các minh chứng chấm điểm, repo có quyền xem, báo cáo PDF và video không quá 15 phút.
- Ghi rõ hạng mục còn thiếu nếu phụ thuộc hạ tầng Free.
