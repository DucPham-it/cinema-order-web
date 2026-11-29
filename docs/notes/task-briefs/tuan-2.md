# Phiếu giao việc Tuần 2 · Triển khai module độc lập

**12 giờ/người · 60 giờ-người.**

### Phạm vi và quy ước

- Các API viết tương đối với `/api/v1` trừ `/health`.
- Dấu ngoặc nhọn giữa tên file là các file riêng có cùng thư mục.
- File đã có thì sửa, file mới thì tạo khi module cần.
- Các file kiểm thử module ở `services/<dịch-vụ>/test/`.
- Giữ DB test tách môi trường cloud.
- Frontend do AI sinh, N5 nghiệm thu và lắp ghép.

### Phụ thuộc trong tuần

- N2 bàn giao seed/rạp/phim/suất sớm;
- N1 đưa middleware mẫu cho N2/N3;
- N3 và N4 test bằng request mẫu đã thống nhất.

Theo dõi yêu cầu/PR/minh chứng tại [ma trận truy vết](../requirement-traceability.md); owner cập nhật đúng mã task và trạng thái khi nộp PR.

### Nguồn contract

- [Database Contract](../../design/database-contract.md)
- [Core OpenAPI](../../../contracts/openapi.core.json)
- [Payment OpenAPI](../../../contracts/openapi.payment.json)
- [Notification OpenAPI](../../../contracts/openapi.notification.json)
- [tiêu chí nghiệm thu chung](../../design/yeu-cau-bat-buoc-va-nghiem-thu.md)

Cơ chế credential HMAC, key rotation và email action outbox được quy định tại Database Contract mục 3.2.

## N1 · Auth và quản trị người dùng

- **Task ID:** `W2-N1`
- **Nhánh:** `feat/auth-users`
- **Review:** N3 + N4.

### File giao việc

- `services/api/README.md`, README Auth/Users — cập nhật lệnh test chạy thật
- `services/api/src/modules/auth/{routes,service,repository}.js`
- `services/api/src/modules/users/{routes,service,repository}.js`
- `services/api/src/app.js`
- `contracts/openapi.core.json`

### API hoặc màn hình

- POST /auth/{register,email-verifications,email-verification-requests,login,refresh,logout,password-reset-requests,password-resets};
- GET/PUT /me;
- POST /admin/users;
- GET /admin/users;
- PUT /admin/users/{userId}/access;
- POST /auth/staff-activations;
- POST /admin/users/{userId}/activation-requests.

### Nghiệm thu trước khi duyệt PR

- [ ] **README**
  - README cấp Core và Auth/Users khớp chức năng/endpoint/bảng/lệnh test thực tế;
  - phối hợp N2/N3 cập nhật module.

- [ ] **Kích hoạt nhân viên**
  - Kích hoạt staff theo 3 endpoint Auth/Admin đã định nghĩa, token một lần 24h, không chuyển Customer sang vận hành;
  - response DTO User đầy đủ.

- [ ] **Test Auth và phân quyền**
  - Dùng DB test và Notification mock.
  - Đăng ký → xác thực → login;
  - sai mật khẩu 401;
  - refresh được xoay và logout thu hồi;
  - Customer không tự nâng quyền, Manager rạp A không truy cập rạp B;
  - response tránh lộ hash/token refresh.

- [ ] **Stack bảo mật**
  - bcrypt, jose, cookie-parser;
  - JWT memory/15m/claims/alg, refresh rotate/reuse/revoke logout/reset/lock, middleware authorize/scopeToCinema, Origin/rate limit;
  - shared Zod Auth và spec sinh tự động.
  - QA-01/02, SEC-01/02/03/05/06.

- [ ] **Ca kích hoạt và chính sách token**
  - Admin tạo Staff/Manager và kích hoạt đúng rạp/email;
  - email trùng, sai role/rạp, non-admin, token hết hạn/dùng lại bị chặn;
  - verify trước login, password >=8, TTL 24h/30m/7d;
  - Staff chỉ GET suất đúng rạp, tài khoản vận hành không đặt vé.

## N2 · CRUD, sơ đồ ghế và lịch chiếu

- **Task ID:** `W2-N2`
- **Nhánh:** `feat/catalog-showtimes-admin`
- **Review:** N1 + N3.

### File giao việc

- `services/api/src/modules/{catalog,showtimes,reporting}/README.md`, phần Core README do N1 tổng hợp; `database/perf-fixture/` — manifest/seed benchmark riêng theo runbook
- `services/api/src/modules/catalog/{routes,repository}.js`
- `services/api/src/modules/showtimes/{routes,service,repository}.js`
- `database/seed.sql`
- `contracts/openapi.core.json`

### API hoặc màn hình

- CRUD /admin/{cinemas,auditoriums,seats,genres,movies,price-rules,combos};
- operations /operations/showtimes và /{showtimeId}/status;
- giữ các GET public đã có.

### Nghiệm thu trước khi duyệt PR

- [ ] **Fixture hiệu năng**
  - Fixture hiệu năng tái lập theo runbook, manifest có ID/date/counts, DB test riêng và không đổi seed demo;
  - smoke API danh sách, chưa chốt số đo cuối.

- [ ] **Database và báo cáo**
  - Database Contract xác định segment_no, occupied_until, snapshot;
  - giá 0 hợp lệ;
  - report DTO groupKey/label/movieId/cinemaId/date, totals toàn bộ bộ lọc.

- [ ] **Test CRUD và lịch chiếu**
  - Admin tạo đủ cấu hình và Manager chỉ quản lý rạp mình.
  - Hai lịch giao nhau cùng phòng trả 409;
  - mở bán tạo đúng kho ghế;
  - giá và trailer khớp truy vấn public.
  - Có seed suất tương lai và API test với DB riêng.

- [ ] **Migration và truy vấn**
  - Knex migration baseline/seed với N5;
  - snapshot kho, index/constraint, DB-04/07, API-01/08;
  - filter kết hợp, giờ VN, quyền, input sai, xóa dữ liệu tham chiếu, QA-01/02 và Zod shared.

- [ ] **Ràng buộc lịch phòng**
  - Migration DB-08 kiểm khoảng chiếm phòng gồm 15 phút dọn: đúng biên thành công, sớm 1 giây 409, hai request song song chỉ một hợp lệ;
  - ends_at vẫn là giờ phim kết thúc.
  - Draft-only sửa/xóa;
  - không hard-delete dữ liệu tham chiếu, chặn layout ảnh hưởng suất chưa kết thúc.

## N3 · Giữ ghế, đơn và QR

- **Task ID:** `W2-N3`
- **Nhánh:** `feat/booking-and-tickets`
- **Review:** N2 + N4.

### File giao việc

- `services/api/src/modules/credentials/crypto.js`, README Credentials/Booking/Tickets
- `services/api/src/modules/booking/{routes,service,repository}.js`
- `services/api/src/modules/tickets/{routes,service,repository}.js`
- `services/api/src/app.js`
- `database/ — migration Knex mới cho booking (không dùng lại tiền tố 002 của notification)`
- `contracts/openapi.core.json`

### API hoặc màn hình

- POST /showtimes/{showtimeId}/holds;
- PATCH /holds/{holdId};
- DELETE /holds/{holdId};
- POST /bookings, /bookings/lookup, /bookings/{bookingId}/cancellations;
- GET /me/bookings, /bookings/{bookingId}, /operations/bookings;
- POST /ticket-check-ins;
- GET /operations/showtimes/{showtimeId}/attendees;
- POST /operations/bookings/{bookingId}/cancellations.

### Nghiệm thu trước khi duyệt PR

- [ ] **Credential và README**
  - Credential helper thực thi đúng Database Contract 3.2, unit purpose/key rotation/replay;
  - README module Credentials, Booking, Tickets đủ bốn mục.
  - Phối hợp N2/N5 kiểm fixture ghế benchmark.

- [ ] **Schema và test credential**
  - OpenAPI đã có X-Guest-Session, Idempotency-Key tạo hold, expectedVersion/holdVersion, paymentRequired và DTO QR;
  - credential helper HMAC cố định theo purpose/UUID/key version, DB hash, PATCH/replay giữ mã, QR valid tái tạo, test purpose separation/key rotation/sai mã;
  - test ghế lẻ mép/giữa, miễn phí, cancel pending, xem QR lại.

- [ ] **Test giữ ghế và booking**
  - Dùng gateway mock.
  - Hai lệnh giữ cùng ghế chỉ có một lệnh thành công;
  - giữ nhiều ghế thành công toàn bộ hoặc rollback;
  - expired có thể giữ lại theo transaction.
  - Chủ đơn xem được, sai chủ bị chặn;
  - giá tính server;
  - test giữ/lặp request, hủy và QR hai lần.
  - Tạo migration bổ sung khi thiết kế idempotency theo bảng nghiệp vụ (D02-B);
  - đồng bộ hướng nạp local cùng N5.

- [ ] **Migration, idempotency và unit test**
  - Migration DB-02/05 theo runner chung, không dùng trùng prefix 002;
  - metadata idempotency seat_holds/bookings/payment_attempts, unique theo scope/operation, replay 7 ngày;
  - unit pricing/ghế lẻ, all-or-none, expiry, sai chủ, combo khác rạp, QR unique và idempotency concurrent;
  - rate limit lookup/hold/check-in;
  - QA-01/02.

- [ ] **Đổi ghế, giá và checkout**
  - PATCH /holds/{holdId}: đổi atomic trước booking, khóa hold và các ghế liên quan, giữ ID/expiry;
  - test đổi thành công, fail giữ ghế cũ còn hạn, sold/held/ghế lẻ ở giữa 409, mép hàng hợp lệ, sai chủ 404, expiry/converted 409, input sai 422, no-op không gia hạn, race với giữ/nhả/tạo booking.
  - Fail payment terminal nhả ghế;
  - max8, hold5 phút, Guest session/idempotency, giá chốt khi booking (0 hợp lệ), total0 confirm không Payment, combo nguyên dương không cap nghiệp vụ, contact đủ.

## N4 · Payment giả lập và Notification

- **Task ID:** `W2-N4`
- **Nhánh:** `feat/payment-notification`
- **Review:** N1 + N3.

### File giao việc

- `services/payment/README.md`, `services/notification/README.md`, README Payments/Refunds/Webhooks/Jobs
- `services/payment/src/modules/payments/{routes,service,repository}.js`
- `services/payment/src/modules/refunds/{routes,service}.js`
- `services/payment/src/modules/webhooks/service.js`
- `services/notification/src/modules/jobs/{routes,service,repository}.js`
- `services/{payment,notification}/src/server.js`
- `contracts/openapi.{payment,notification}.json`

### API hoặc màn hình

- POST /internal/payments;
- POST /internal/payments/{paymentId}/simulations, /refunds;
- POST /internal/notifications.
- Mock Core webhook /internal/payment-events.

### Nghiệm thu trước khi duyệt PR

- [ ] **README và retry**
  - README hai service và mỗi module cập nhật lệnh test chạy được;
  - sửa starter giới hạn 3 lượt tổng thành 1 lần đầu + 3 retry (4 lượt tối đa) và test;
  - đủ bốn template.

- [ ] **Bằng chứng phía gửi (N4, Core mock)**
  - Payment tạo đúng payload theo OpenAPI (eventId, attemptRef, paymentId, bookingRef, amountVnd, currency, occurredAt; refund có refundId/refundRef/reason), API key, JWT service và HMAC trên timestamp + raw body.
  - Test receiver mock trả 200: delivery được ghi nhận sent;
  - 409 reconciliation: ghi lỗi/cảnh báo, không đánh dấu delivered, không tự sửa amount/reference, không retry vô hạn;
  - timeout/5xx: retry theo DB-06, giữ nguyên eventId, raw body và economic identity, ký timestamp mới, không tạo payment/refund mới.
  - Lưu assertion request đã nhận, trạng thái delivery và số lần thử.
  - Refund tự động có fixture lỗi;
  - retry cùng refundRef.
  - Notification đủ 4 template.

- [ ] **Giới hạn bằng chứng mock**
  - Mock Core chỉ chứng minh hành vi phía Payment;
  - không dùng HTTP 409 của mock để kết luận booking, vé, email hoặc doanh thu Core không đổi.
  - Bằng chứng receiver thật thuộc W3-N3 phối hợp W3-N4;
  - W3-N2 đối chiếu báo cáo.

- [ ] **Payment và Notification**
  - Ngăn tạo bản ghi trùng cùng key, test success/fail/refund, gửi payload có eventId đúng.
  - Nội bộ từ chối caller sai.
  - Notification lưu kết quả và dựng đủ bốn template `verify_email`, `reset_password`, `staff_activation`, `ticket_issued`.
  - Phương án email qua Free được chạy thử trên inbox demo;
  - kiểm tra SMTP/Mailpit local nếu cần.

- [ ] **Xác thực và test**
  - Shared serviceAuth/HMAC raw body, REST timeout, DB-06 retry recovery;
  - signature/schema unit, API success/fail/refund/notification, key/payload trùng và sai;
  - QA-01/02, SEC-07.

- [ ] **Retry và event**
  - Tối đa 3 retry sau lần đầu, lease lớn hơn timeout;
  - event fail hợp lệ, duplicate/stale và refund không tạo trùng, restart recovery;
  - event amount/currency/time/identity;
  - kích hoạt nhân viên theo contract N1.

## N5 · CI, môi trường test và khung E2E

- **Task ID:** `W2-N5`
- **Nhánh:** `chore/ci-and-e2e`
- **Review:** N1 hoặc N2.

### File giao việc

- `packages/contracts/`, script sinh OpenAPI, config Redocly; `scripts/perf/` — script chạy đo theo runbook
- `.github/workflows/verify.yml`
- `docker-compose.yml`
- `README.md`
- `tests/e2e/cinema.spec.js`
- `apps/web/src/api/client.js`

### API hoặc màn hình

- Kiểm tra ba /health và schema/seed;
- tạo khung Playwright cho năm luồng.
- Kiểm tra SPA do AI sinh gọi mock và Core ở các trang đã có.

### Nghiệm thu trước khi duyệt PR

- [ ] **Generator và công cụ đo**
  - Hoàn thành generator/Redocly, keyring/outbox validation và seed tích hợp N3;
  - script đo API + hướng dẫn Lighthouse/CSR/SSR thử được với fixture T2, lưu lệnh vào runbook;
  - ghi PR/test vào ma trận.

- [ ] **Schema, mock và keyring**
  - Mock PATCH/CORS và UUID fixture khớp spec;
  - shared Zod tại packages/contracts sinh lại 3 OpenAPI từ schema/route metadata, Redocly lint + CI drift check;
  - cấu hình/validate keyring HMAC và outbox độc lập, seed demo dùng helper N3, không secret trong log/FE/DB plaintext.
  - Smoke test trên Compose/DB riêng;
  - không coi mock là bằng chứng nghiệp vụ.

- [ ] **Clone sạch và CI**
  - Từ clone sạch, npm ci, test backend, build frontend chạy được;
  - DB test tách DB thật.
  - CI có log ca lỗi và hướng dẫn chạy lại.
  - Các file cấu hình không chứa thông tin truy cập thật;
  - không mở mail sandbox công khai.

- [ ] **Stack FE và test framework**
  - Tailwind4/shadcn, Query5, RHF/resolver/Zod4, Recharts, nâng React Router 8.x (lockfile, Node/React tương thích, smoke Data Router), lazy route, provider/reducer skeleton;
  - form/query/UI mẫu;
  - packages/contracts, generator/Redocly;
  - Vitest/Supertest/RTL/Playwright và DB test.

- [ ] **Compose và vận hành:** Dockerfile + full-stack Compose smoke tự migrate/seed theo service, CI test/build/npm audit, request ID/compression/rate-limit và README.

- [ ] **Mốc UI T2 (mock/fixture)**
  - form Admin tạo Staff/Manager, form nhân viên tự kích hoạt và màn hình Staff check-in chạy với OpenAPI mock/fixture đã chỉ định;
  - test validation, loading, success/error/409, QR input thủ công và polling 3 giây.
  - Camera trên HTTPS hoặc localhost secure context chỉ xin quyền khi Staff mở chức năng quét;
  - test cấp/từ chối quyền, thiếu thiết bị và dừng camera khi đóng/rời màn.
  - Có thể dùng fake camera/ảnh QR fixture cho test UI;
  - nhập mã và quét đều tạo request đúng DTO.
  - Lưu test hoặc video/screenshot với mock được ghi rõ.
  - Không yêu cầu luồng tạo→email kích hoạt→login hoặc check-in thật ở T2;
  - cùng component chuyển sang Core thật tại W3-N5.

## Điều kiện chốt tuần

- N1–N4 chạy được API thuộc phạm vi T2 bằng seed và gateway mock;
- report/tích hợp thực thuộc T3.
- N5 có generator/Redocly, keyring/seed, CI/test/build và fixture/script đo chuẩn bị xong.
- UI T2 nghiệm thu component/form bằng mock/fixture, không dùng kết quả đó thay E2E thật.
- N4 nộp bằng chứng phía gửi webhook;
- hậu điều kiện Core thuộc T3.
- Cập nhật PR/test trong ma trận;
- không đòi kết quả tích hợp T3 trước hạn.
