# Phiếu giao việc Tuần 4 · Kiểm thử, minh chứng và phát hành Free

**7 giờ/người · 35 giờ-người.** Các API viết tương đối với `/api/v1` trừ `/health`. Dấu ngoặc nhọn giữa tên file là các file riêng có cùng thư mục. File đã có thì sửa, file mới thì tạo khi module cần. Các file kiểm thử module ở `services/<dịch-vụ>/test/`. Giữ DB test tách môi trường cloud. Frontend do AI sinh, N5 nghiệm thu và lắp ghép.

**Phụ thuộc trong tuần** — Kiểm tra ba role của project Supabase đã chốt trước ngày deploy; chạy smoke Free trước khi quay video; khoá phạm vi mở rộng cho tới khi toàn bộ luồng bắt buộc được nghiệm thu.

## N1 · Minh chứng xác thực và phân quyền

**Nhánh** `test/auth-hardening` · **Review** N3.

**File giao việc**

- `services/api/test/auth.test.js`
- `services/api/test/authorization.test.js`
- `docs/evidence/auth.md`

**API hoặc màn hình** — Smoke /auth/login, /auth/refresh, /auth/logout, /me, /admin/users và các rule scope.

**Nghiệm thu trước khi duyệt PR** — Có bảng ca JWT hết hạn/sai, refresh dùng lại, Origin sai và rạp sai. Test chạy qua CI trên DB test. Minh chứng public không lộ cookie/token; đủ tài khoản demo theo vai trò.

## N2 · Dữ liệu, truy vấn và kiểm toán số liệu

**Nhánh** `test/catalog-reporting-evidence` · **Review** N3.

**File giao việc**

- `services/api/test/catalog.test.js`
- `services/api/test/reporting.test.js`
- `docs/evidence/data-and-perf.md`

**API hoặc màn hình** — GET /movies, /showtimes, /operations/reports/sales.

**Nghiệm thu trước khi duyệt PR** — Đối chiếu seed và dữ liệu hủy/hoàn; report đúng quyền và VND. Ghi kích thước dữ liệu, thời điểm đo, EXPLAIN ANALYZE và thời gian danh sách khi service đã ấm, mục tiêu dưới 200 ms.

## N3 · Kiểm thử giao dịch và ghế

**Nhánh** `test/booking-transaction-evidence` · **Review** N4.

**File giao việc**

- `services/api/test/booking.test.js`
- `services/api/test/tickets.test.js`
- `docs/evidence/booking.md`

**API hoặc màn hình** — POST holds/bookings/cancellations/ticket-check-ins; GET /showtimes/{showtimeId}/seats.

**Nghiệm thu trước khi duyệt PR** — Có kết quả tranh ghế, nhiều ghế rollback, hết hạn, mất ghế khi payment về muộn, cancel/check-in đua nhau và QR một lần. Đo API ghế khi ấm, mục tiêu dưới 100 ms; nếu trượt ghi kết quả và điều kiện.

## N4 · Kiểm thử và demo tích hợp liên dịch vụ

**Nhánh** `test/payment-notification-evidence` · **Review** N3.

**File giao việc**

- `services/payment/test/payment.test.js`
- `services/notification/test/jobs.test.js`
- `docs/evidence/service-integration.md`

**API hoặc màn hình** — Tạo payment, callback, refund, email verify/ticket trong môi trường demo.

**Nghiệm thu trước khi duyệt PR** — Test event trùng, chữ ký/credential sai, retry có giới hạn, lỗi gửi không làm mất trạng thái. Có minh chứng email demo nhận được và QR hợp lệ; ghi rõ phương án Free đã chạy được.

## N5 · Phát hành và gom bài nộp

**Nhánh** `chore/release-demo` · **Review** N1–N4.

**File giao việc**

- `README.md`
- `render.yaml`
- `apps/web/vercel.json`
- `.github/workflows/verify.yml`
- `docs/evidence/release.md`

**API hoặc màn hình** — Smoke ba /health, Swagger, 5 luồng đề bài, UI responsive, SSR/CSR và trailer.

**Nghiệm thu trước khi duyệt PR** — CI xanh, coverage services/api ≥60%, Lighthouse desktop ≥80 mục tiêu, có kết quả đo và bản ghi 5 luồng. Ghi URL SPA/Swagger, cách chạy Compose, repo có quyền chấm, báo cáo PDF và video ≤15 phút. Không tải video lớn vào Git.

## Điều kiện chốt tuần

Có URL triển khai và các minh chứng chấm điểm, repo có quyền xem, báo cáo PDF và video không quá 15 phút. Ghi rõ hạng mục còn thiếu nếu phụ thuộc hạ tầng Free.

## Bổ sung nghiệm thu Tuần 4 – đối chiếu đề bài (lựa chọn đã ghi nhận)
Áp dụng [phụ lục](../../design/yeu-cau-bat-buoc-va-nghiem-thu.md); giữ AC hiện có khi không mâu thuẫn; lựa chọn tại Decision Log ưu tiên hơn các đề xuất cũ.
| Task | AC bổ sung trước khi duyệt PR |
|---|---|
| N1 – Auth evidence | Minh chứng SEC-01..03/05/08: tamper, expired, alg none, claims sai; refresh reuse/reset/lock, Origin, IDOR, DTO, secret không lộ; đối chiếu QA-01/02. |
| N2 – Data/perf | REP-03/06: ERD/table/constraint/index và EXPLAIN; test injection/sort whitelist và report refund không nhân dòng, ghế snapshot, pagination, N+1; ghi số đo list và fixture. |
| N3 – Transaction | QA-01/02: ghế lẻ, pricing, idempotency concurrent, expiry, payment thừa/muộn, cancel/check-in; báo cáo seat API và chống giữ ảo/rate-limit. |
| N4 – Integration evidence | SEC-07 toàn bộ negative test (API key, HMAC sai/quá 5 phút, aud sai, replay), REST timeout, retry/recovery, log request ID không secret; REP-02/06 so sánh API key/HMAC/Ed25519 và minh chứng email thật. |
| N5 – Release | CI đủ QA-01..05, coverage Core >=60%, npm audit, body 413 và rate 429, QA-06 bundle <=250 KB gzip/Lighthouse >=80/compression/cache/SSR-CSR đo được, QA-07 accessibility/responsive; Compose clone sạch + public SPA/Swagger HTTPS, kiểm role isolation; REP-01..07 đủ PDF/video <=15 phút/commit-PR. Không ghi đạt khi chưa có kết quả thật. |

## Nghiệm thu bổ sung theo lựa chọn đã ghi nhận

| Owner | AC bổ sung |
|---|---|
| N1 | Test kích hoạt Staff/Manager hết hạn/replay/role/rạp; verify/reset/refresh TTL, khóa tài khoản, role vận hành không checkout; Staff đọc đúng rạp và không ghi suất. |
| N2 | Test lịch 15 phút (biên và concurrency), layout và inactive/archive; báo cáo tách ròng vé/combo, 3 số vé và occupancy; EXPLAIN và đối soát thu/hoàn từ processed_payment_events. |
| N3 | Test fail terminal, nhả ghế và 409 nếu thanh toán lại cùng booking, late success/refund, 7 ngày replay/guard sau retention, ghế lẻ/max8, hủy Admin đúng policy/không override; QR check-in tại biên 30 phút và endsAt, race hủy/soát. |
| N4 | Test failure/callback replay/thu muộn/thừa, 3 retry sau lần đầu, lease timeout/restart, refund lỗi không nhả ghế đã bán; ghi minh chứng không lộ credential, email kích hoạt đúng. |
| N5 | E2E 5 luồng và negative paths; camera thật trên HTTPS + nhập mã dự phòng, report và form Admin; D06 chỉ nghiệm thu nếu đã được nhóm chốt sau đó, nếu chưa ghi rõ blocker, không báo đã đạt chức năng đổi hold. |
