# Phiếu giao việc Tuần 3 · Tích hợp nghiệp vụ từ đầu đến cuối

**9 giờ/người · 45 giờ-người.**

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
- N5 tích hợp các màn hình do AI sinh.

Theo dõi yêu cầu/PR/minh chứng tại [ma trận truy vết](../requirement-traceability.md); owner cập nhật đúng mã task và trạng thái khi nộp PR.

### Nguồn contract

- [Database Contract](../../design/database-contract.md)
- [Core OpenAPI](../../../contracts/openapi.core.json)
- [Payment OpenAPI](../../../contracts/openapi.payment.json)
- [Notification OpenAPI](../../../contracts/openapi.notification.json)
- [tiêu chí nghiệm thu chung](../../design/yeu-cau-bat-buoc-va-nghiem-thu.md)

Cơ chế credential HMAC, key rotation và email action outbox được quy định tại Database Contract mục 3.2.

## N1 · Ghép email, session và quyền

- **Task ID:** `W3-N1`
- **Nhánh:** `feat/auth-integration`
- **Review:** N4 + N3.

### File giao việc

- `services/api/src/modules/auth/{routes,service}.js`
- `services/api/src/modules/users/service.js`
- `services/api/src/app.js`
- `contracts/openapi.core.json`

### API hoặc màn hình

- POST /auth/register, /auth/email-verifications, /auth/login, /auth/refresh, /auth/logout;
- GET /me;
- quyền booking/operations.

### Nghiệm thu trước khi duyệt PR

- [ ] **Kích hoạt nhân viên**
  - Kích hoạt staff theo 3 endpoint Auth/Admin đã định nghĩa, token một lần 24h, không chuyển Customer sang vận hành;
  - response DTO User đầy đủ.

- [ ] **Email, refresh và logout**
  - Liên kết email demo xác thực một lần;
  - refresh cookie hoạt động qua same-origin.
  - Test logout qua Core thật với Origin hợp lệ: HTTP 200 và Set-Cookie xóa refresh cookie đúng Path;
  - toàn bộ refresh family bị revoke trong DB, gửi lại refresh token cũ của family trả 401.
  - Phối hợp N5 kiểm client xóa access token trong memory, UI chuyển sang chưa đăng nhập, không tự refresh bằng phiên đã thu hồi.
  - Access JWT đã phát trước logout có thể còn hiệu lực đến exp (tối đa 15 phút), vẫn kiểm auth_version, quyền và trạng thái hiện hành;
  - không yêu cầu 401 ngay chỉ vì logout.
  - Kịch bản 401/403/404 khớp quyền và phạm vi rạp.
  - Staff/Manager không đọc dữ liệu rạp khác.

- [ ] **Luồng tài khoản và quyền**
  - E2E Admin tạo Staff/Manager → kích hoạt → login đúng rạp;
  - role vận hành không checkout, Staff chỉ đọc suất đúng rạp;
  - UI verify/reset/profile hiển thị lỗi, Customer autofill /me không tự gộp Guest, sai chủ 404, token cũ sau reset/lock không refresh;
  - cookie HTTPS/same-origin.
  - API-05/10.

## N2 · Vận hành suất và số liệu báo cáo

- **Task ID:** `W3-N2`
- **Nhánh:** `feat/sales-reporting`
- **Review:** N3 + N5.

### File giao việc

- `docs/evidence/perf/t3-api-list.md` và kết quả raw/EXPLAIN; README Reporting cập nhật lệnh test
- `services/api/src/modules/reporting/{routes,service,repository}.js`
- `services/api/src/modules/showtimes/{routes,service}.js`
- `contracts/openapi.core.json`

### API hoặc màn hình

- GET /operations/reports/sales;
- PUT /operations/showtimes/{showtimeId}/status;
- GET /showtimes.

### Nghiệm thu trước khi duyệt PR

- [ ] **Baseline API danh sách**
  - Chạy baseline danh sách theo runbook (30 request warm, 3 cold riêng), lưu raw, median/p95 và EXPLAIN;
  - ghi issue nếu trượt 200 ms;
  - owner N2 xử lý.

- [ ] **Database và DTO**
  - Database Contract xác định segment_no, occupied_until, snapshot;
  - giá 0 hợp lệ;
  - report DTO groupKey/label/movieId/cinemaId/date, totals toàn bộ bộ lọc.

- [ ] **Vận hành và đối soát**
  - Mở bán → started → completed đi đúng thứ tự.
  - Report lọc ngày Việt Nam, rạp, phim, nhóm theo chiều đã chốt;
  - mẫu thu 2 đơn và hoàn 1 đơn đối chiếu đúng tiền/số vé/lấp đầy.
  - Manager bị giới hạn rạp;
  - không đếm lặp tiền vì join ghế/combo.

- [ ] **Báo cáo và webhook mismatch**
  - DB-03/04, API-09: report ngày chiếu VN, net tổng/tách vé-combo, issued/void/active, một groupBy movie/cinema/day (default day), totals trước pagination, occupancy snapshot;
  - đối chiếu đơn có combo hoàn toàn bộ, callback lặp và thu muộn/thừa hoàn tiền;
  - khoảng dọn 15 phút và chuyển trạng thái thủ công đúng thời gian.
  - Với ca mismatch receiver của W3-N3/W3-N4, N2 đọc report API thật cùng filter trước/sau, assert tiền thu/hoàn ròng, số vé và occupancy không đổi;
  - liên kết kết quả vào DB-03/API-04/API-09.

- [ ] **Review UI:** Review autocomplete, filter rạp/ngày/format/giờ, Admin CRUD và dashboard Recharts đúng phạm vi.

## N3 · Ghép checkout, QR và soát vé

- **Task ID:** `W3-N3`
- **Nhánh:** `feat/checkout-integration`
- **Review:** N4 + N1.

### File giao việc

- `docs/evidence/perf/t3-api-seats.md` và kết quả raw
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

- [ ] **Baseline API ghế**
  - Chạy baseline ghế trên cùng manifest (30 warm, 3 cold), lưu raw/median/p95, 100 ms;
  - issue nếu trượt, không sửa ngưỡng.

- [ ] **Schema và credential**
  - OpenAPI đã có X-Guest-Session, Idempotency-Key tạo hold, expectedVersion/holdVersion, paymentRequired và DTO QR;
  - credential helper HMAC cố định theo purpose/UUID/key version, DB hash, PATCH/replay giữ mã, QR valid tái tạo, test purpose separation/key rotation/sai mã;
  - test ghế lẻ mép/giữa, miễn phí, cancel pending, xem QR lại.

- [ ] **Checkout và soát vé**
  - Đặt vé guest và customer hoàn tất với cùng giá Core;
  - thanh toán lỗi không phát vé.
  - Event lặp không phát lại vé.
  - Hủy hợp lệ cập nhật đơn/ghế, hủy muộn bị từ chối;
  - QR sai rạp hoặc bị soát lần hai bị chặn.

- [ ] **Bằng chứng receiver Core thật (N3 chủ trì, N4 hỗ trợ ký/gửi)**
  - trên DB test có booking pending_payment còn hạn, ghế held và attempt hợp lệ, gửi POST /internal/payment-events với service auth/HMAC hợp lệ nhưng amountVnd sai;
  - ca riêng dùng reference đã tồn tại nhưng không khớp attempt/booking/payment.
  - Mỗi ca trả 409 reconciliation, không phải 401 do chữ ký sai hoặc 404 do ID không tồn tại.
  - So sánh snapshot trước/sau: bookings.status/confirmed_at, payment_attempts, showtime_seats không đổi;
  - không thêm tickets, outbox email hay processed_payment_events cho event bị từ chối, không gửi email vé.
  - Test đối chứng payload đúng được xử lý theo contract.
  - Lưu test log và assertion DB;
  - N4 cung cấp evidence sender, N2 đối chiếu report thật trước/sau.
  - Không dùng mock Core làm minh chứng ca này.

- [ ] **Đổi ghế và SeatMap**
  - Test đổi ghế trước booking bằng PATCH, thành công/rollback/tranh ghế, giữ nguyên TTL;
  - đồng bộ SeatMap ba loại, polling, expiry, Flux, combo/tổng tiền, checkout và hủy.
  - Sau booking không đổi ghế.

- [ ] **Thanh toán, hủy và QR**
  - Booking free confirmed không Payment;
  - hủy pending/free 200 nhả ghế;
  - Payment fail terminal/nhả ghế và 409 nếu tạo payment mới cùng đơn;
  - đặt mới thành công, replay request an toàn, retry transport/webhook, success trùng/muộn/thừa không phát thêm vé, hoàn khoản thừa/muộn.
  - Guest lookup/code sai;
  - hủy toàn đơn đủ 120 phút gồm combo, Admin cùng policy, refund fail giữ ghế đến success;
  - Staff chọn suất, QR check-in biên ±30 phút/endsAt và một lần.
  - API-02..07.

## N4 · Webhook có xác minh, hoàn tiền và email vé

- **Task ID:** `W3-N4`
- **Nhánh:** `feat/payment-email-integration`
- **Review:** N3 + N1.

### File giao việc

- `services/payment/src/modules/webhooks/service.js`
- `services/payment/src/modules/refunds/service.js`
- `services/notification/src/modules/jobs/service.js`
- `services/{payment,notification}/src/server.js`
- `contracts/openapi.{payment,notification}.json`

### API hoặc màn hình

- Core gọi Payment và Notification;
- phiên payment gửi POST /internal/payment-events;
- email verify và vé QR.

### Nghiệm thu trước khi duyệt PR

- [ ] **Review số đo SOA:** Review phân tích SOA và điều kiện cold/warm của N5, xác nhận số liệu liên dịch vụ không bị trộn với phép đo frontend.

- [ ] **Tích hợp sender/receiver (N4 + N3)**
  - dùng Payment thật gửi webhook đến Core thật;
  - kiểm payload, raw-body HMAC, service JWT, identity và kết quả delivery.
  - Phối hợp N3 tạo hai fixture lỗi amount/reference với chữ ký hợp lệ, xác nhận 409 và cảnh báo reconciliation;
  - dẫn link test receiver của W3-N3 về booking/ghế/vé/outbox/processed events không đổi và kết quả report của W3-N2.
  - Retry timeout/5xx giữ eventId/body/economic identity, ký timestamp mới;
  - 409 không retry vô hạn.
  - Refund mock tự động có fixture lỗi, retry cùng refundRef;
  - đủ 4 template.
  - Bằng chứng W2-N4 chỉ chứng minh sender, không thay bài tích hợp này.

- [ ] **Webhook, refund và inbox**
  - Webhook xác minh đúng body đã ký, chứng thực caller và dedup eventId;
  - retry thử lại cùng event, tổng tiền và ID nhất quán.
  - Thử đối soát payment/refund đến muộn;
  - inbox demo nhận đúng người, đúng QR, không gửi hai email trong ca event lặp.

- [ ] **Bảo mật, retry và email**
  - HMAC fail event và success muộn/thừa, refund duplicate, signature sai/stale, aud sai, tối đa 3 retry + lease/recovery sau restart/claim;
  - request ID xuyên REST, QR/email escape;
  - email kích hoạt nhân viên, verify/reset/ticket, không gửi mật khẩu thật.

- [ ] **Review giao diện thanh toán:** Review UI payment pending/processing/success/failed với API thật tại W3-N5: không xác nhận chỉ từ 202, không thử lại cùng booking failed.

## N5 · Nghiệm thu giao diện AI và E2E

- **Task ID:** `W3-N5`
- **Nhánh:** `test/primary-user-journeys`
- **Review:** N1–N4 theo luồng.

### File giao việc

- `docs/evidence/perf/t3-web.md`, Lighthouse JSON và số đo CSR/SSR; bảng baseline của N2/N3
- `apps/web/src/app/router.jsx`
- `apps/web/src/features/{auth,catalog,checkout,profile,operations}/`
- `apps/web/src/api/client.js`
- `tests/e2e/cinema.spec.js`
- `README.md`

### API hoặc màn hình

- Duyệt phim/lịch, quản trị cấu hình, đăng ký và xác thực, đặt vé tài khoản, đặt vé guest, vận hành và soát vé.
- Các nhóm nghiệp vụ cung cấp dữ liệu và endpoint;
- AI sinh UI, N5 kiểm thử.

### Nghiệm thu trước khi duyệt PR

- [ ] **Baseline hiệu năng web**
  - Baseline production build Lighthouse trang chủ và CSR/SSR cùng phim/fixture, 3 lượt cold-browser + 3 warm-browser theo runbook;
  - đo bundle gzip;
  - tổng hợp API của N2/N3, ghi issue và owner sửa trước T4.
  - Cập nhật ma trận.

- [ ] **Nền tảng và CI**
  - Tái sử dụng generator, Redocly, keyring và seed đã dựng T2;
  - CI drift check xanh sau ghép module, mock không thay cho E2E thật.
  - Kiểm key rotation/restart, không lộ secret;
  - không tạo lại nền tảng từ đầu.

- [ ] **E2E và responsive**
  - Playwright bao phủ 5 luồng đề bài bằng API chạy thật.
  - UI loading/lỗi/trống hoạt động;
  - giữ ghế lỗi 409 phản hồi được.
  - Kiểm tra 360/768/1280 px, tải lại URL và trang chia sẻ SSR.

- [ ] **Nghiệm thu UI theo nghiệp vụ**
  - Nghiệm thu FR theo vai trò và TECH-02..06;
  - UI free booking bỏ qua payment, pending/free cancel nhả ngay, QR xem lại hợp lệ;
  - UI payment fail hướng dẫn đặt mới, SeatMap polling 3s/max8/ghế lẻ/đổi atomic không reset countdown, lỗi đổi giữ nguyên lựa chọn cũ đã được server xác nhận;
  - camera QR và nhập mã khi từ chối quyền/thiếu thiết bị, Admin tạo nhân viên/hủy hỗ trợ, dashboard Recharts.

- [ ] **Mốc UI T3 (API thật)**
  - tái sử dụng form/component W2-N5, không mock các endpoint nghiệp vụ trong ca nghiệm thu.
  - Admin tạo Staff/Manager → nhận link email demo → tự kích hoạt → đăng nhập đúng role/rạp;
  - kiểm token hết hạn/dùng lại và lỗi form theo contract.
  - Staff quét QR hoặc nhập mã: vé hợp lệ đúng rạp thành công, sai rạp 404, quét lại 409;
  - kiểm fallback khi camera bị từ chối/thiếu thiết bị.
  - Playwright có thể dùng camera fixture để kiểm đọc QR, kèm demo camera trên thiết bị thật trong secure context;
  - request check-in và hậu điều kiện DB phải thật.
  - N1 review activation/logout, N3 review check-in, N4 review email.
  - Lưu evidence API/E2E, phân biệt fixture camera với mock API.

- [ ] **Logout UI**
  - Logout UI với Core thật: sau HTTP 200, access token không còn trong memory, client chuyển chưa đăng nhập và protected route yêu cầu login;
  - cookie xóa, refresh family đã revoke trả 401 theo evidence W3-N1.
  - Không assert access JWT đã phát bị vô hiệu ngay chỉ do logout.

- [ ] **Component test và E2E**
  - RTL form và SeatMap (>=2 component), reducer test, 5 luồng Playwright dùng API thật trên Compose;
  - WCAG/keyboard/label/alt/Intl, 360/768/1280 và admin tablet;
  - lưu sơ đồ route/component/Flux/state.

## Điều kiện chốt tuần

- Đi từ dữ liệu seed đến đặt vé, nhận/tra cứu vé và check-in trên stack local.
- Cả năm luồng có E2E chạy được hoặc có issue ghi rõ blocker.
- Có evidence receiver mismatch Core thật (N3/N4) và report trước/sau (N2), UI activation/check-in/logout thật (N1/N3/N5) hoặc issue blocker ghi đúng owner;
- mock T2 không thay thế.
- Có baseline API/CSR/SSR/Lighthouse/bundle và raw evidence, issue có owner cho mọi ngưỡng chưa đạt;
- ma trận cập nhật.
