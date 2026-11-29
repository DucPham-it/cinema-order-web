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

Theo dõi [ma trận truy vết](../requirement-traceability.md) và [bảng kết quả theo AC](../ac-evidence.md). Mỗi checkbox có AC ID cố định; PR ghi AC ID → mã yêu cầu → test/minh chứng → kết quả. Chỉ tick khi chính AC đạt. Không đánh số lại khi sửa câu hoặc di chuyển; AC mới dùng số chưa cấp, không tái sử dụng mã đã bỏ.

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

[Bảng minh chứng và kết quả W3-N1](../ac-evidence.md#w3-n1-evidence)

#### Kích hoạt nhân viên

<a name="w3-n1-ac01"></a>

- [ ] **W3-N1-AC01** — Ba endpoint Auth/Admin tạo, kích hoạt và gửi lại lời mời Staff/Manager chạy với API thật.

<a name="w3-n1-ac02"></a>

- [ ] **W3-N1-AC02** — Token kích hoạt hết hạn 24 giờ hoặc đã dùng bị từ chối theo contract.

<a name="w3-n1-ac03"></a>

- [ ] **W3-N1-AC03** — API thật từ chối chuyển Customer sang tài khoản vận hành.

<a name="w3-n1-ac04"></a>

- [ ] **W3-N1-AC04** — Response User đúng DTO, không lộ password/hash/refresh token.

#### Email, refresh và logout

> Phạm vi / lưu ý: Không yêu cầu 401 ngay chỉ vì logout.

<a name="w3-n1-ac05"></a>

- [ ] **W3-N1-AC05** — Liên kết email demo xác thực một lần.

<a name="w3-n1-ac06"></a>

- [ ] **W3-N1-AC06** — Refresh cookie hoạt động qua same-origin.

<a name="w3-n1-ac07"></a>

- [ ] **W3-N1-AC07** — Test logout qua Core thật với Origin hợp lệ: HTTP 200 và Set-Cookie xóa refresh cookie đúng Path.

<a name="w3-n1-ac08"></a>

- [ ] **W3-N1-AC08** — Sau logout, toàn bộ refresh family tương ứng bị đánh dấu thu hồi trong DB.

<a name="w3-n1-ac09"></a>

- [ ] **W3-N1-AC09** — Gửi lại refresh token cũ của family trả 401.

<a name="w3-n1-ac10"></a>

- [ ] **W3-N1-AC10** — Phối hợp N5 kiểm client xóa access token trong memory, UI chuyển sang chưa đăng nhập, không tự refresh bằng phiên đã thu hồi.

<a name="w3-n1-ac11"></a>

- [ ] **W3-N1-AC11** — Access JWT đã phát trước logout có thể còn hiệu lực đến exp (tối đa 15 phút), vẫn kiểm auth_version, quyền và trạng thái hiện hành.

<a name="w3-n1-ac12"></a>

- [ ] **W3-N1-AC12** — Kịch bản 401/403/404 khớp quyền và phạm vi rạp.

<a name="w3-n1-ac13"></a>

- [ ] **W3-N1-AC13** — Staff/Manager không đọc dữ liệu rạp khác.

#### Luồng tài khoản và quyền

> Phạm vi / lưu ý: API-05/10.

<a name="w3-n1-ac14"></a>

- [ ] **W3-N1-AC14** — E2E Admin tạo Staff/Manager → kích hoạt → login đúng rạp.

<a name="w3-n1-ac15"></a>

- [ ] **W3-N1-AC15** — Role vận hành bị từ chối khi checkout như Customer.

<a name="w3-n1-ac16"></a>

- [ ] **W3-N1-AC16** — Staff chỉ đọc được danh sách suất vận hành thuộc rạp mình.

<a name="w3-n1-ac17"></a>

- [ ] **W3-N1-AC17** — UI verify/reset/profile hiển thị lỗi, Customer autofill /me không tự gộp Guest, sai chủ 404, token cũ sau reset/lock không refresh.

<a name="w3-n1-ac18"></a>

- [ ] **W3-N1-AC18** — Refresh cookie hoạt động qua HTTPS/same-origin đúng thuộc tính đã chốt.

<a name="w3-n2"></a>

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

[Bảng minh chứng và kết quả W3-N2](../ac-evidence.md#w3-n2-evidence)

#### Baseline API danh sách

> Phạm vi / lưu ý: Ghi issue nếu trượt 200 ms. Owner N2 xử lý.

<a name="w3-n2-ac01"></a>

- [ ] **W3-N2-AC01** — Chạy baseline danh sách theo runbook (30 request warm, 3 cold riêng), lưu raw, median/p95 và EXPLAIN.

#### Database và DTO

<a name="w3-n2-ac02"></a>

- [ ] **W3-N2-AC02** — Database Contract xác định segment_no, occupied_until, snapshot.

<a name="w3-n2-ac03"></a>

- [ ] **W3-N2-AC03** — Kiểm chứng giá 0 VND được lưu và trả đúng; không bị bỏ khỏi dữ liệu suất mở bán.

<a name="w3-n2-ac04"></a>

- [ ] **W3-N2-AC04** — Report DTO groupKey/label/movieId/cinemaId/date, totals toàn bộ bộ lọc.

#### Vận hành và đối soát

<a name="w3-n2-ac05"></a>

- [ ] **W3-N2-AC05** — Mở bán → started → completed đi đúng thứ tự.

<a name="w3-n2-ac06"></a>

- [ ] **W3-N2-AC06** — Report lọc ngày Việt Nam, rạp, phim, nhóm theo chiều đã chốt.

<a name="w3-n2-ac07"></a>

- [ ] **W3-N2-AC07** — Mẫu thu 2 đơn và hoàn 1 đơn đối chiếu đúng tiền/số vé/lấp đầy.

<a name="w3-n2-ac08"></a>

- [ ] **W3-N2-AC08** — Manager bị giới hạn rạp.

<a name="w3-n2-ac09"></a>

- [ ] **W3-N2-AC09** — Không đếm lặp tiền vì join ghế/combo.

#### Báo cáo và webhook mismatch

> Phạm vi / lưu ý: Liên kết kết quả vào DB-03/API-04/API-09.

<a name="w3-n2-ac10"></a>

- [ ] **W3-N2-AC10** — Báo cáo lọc theo ngày chiếu tại Asia/Ho_Chi_Minh.

<a name="w3-n2-ac11"></a>

- [ ] **W3-N2-AC11** — Báo cáo trả đúng doanh thu ròng tổng và tách vé/combo theo snapshot.

<a name="w3-n2-ac12"></a>

- [ ] **W3-N2-AC12** — Báo cáo trả số vé issued/void/active đúng trạng thái vé.

<a name="w3-n2-ac13"></a>

- [ ] **W3-N2-AC13** — Một groupBy movie/cinema/day (default day), totals trước pagination.

<a name="w3-n2-ac14"></a>

- [ ] **W3-N2-AC14** — Occupancy dùng sức chứa kho ghế snapshot; ghế đôi tính một vị trí.

<a name="w3-n2-ac15"></a>

- [ ] **W3-N2-AC15** — Đối chiếu đơn có combo hoàn toàn bộ, callback lặp và thu muộn/thừa hoàn tiền.

<a name="w3-n2-ac16"></a>

- [ ] **W3-N2-AC16** — Khoảng dọn 15 phút và chuyển trạng thái thủ công đúng thời gian.

<a name="w3-n2-ac17"></a>

- [ ] **W3-N2-AC17** — Với ca mismatch receiver của W3-N3/W3-N4, N2 đọc report API thật cùng filter trước/sau, assert tiền thu/hoàn ròng, số vé và occupancy không đổi.

#### Review UI

<a name="w3-n2-ac18"></a>

- [ ] **W3-N2-AC18** — Review autocomplete, filter rạp/ngày/format/giờ, Admin CRUD và dashboard Recharts đúng phạm vi.

<a name="w3-n3"></a>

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

[Bảng minh chứng và kết quả W3-N3](../ac-evidence.md#w3-n3-evidence)

#### Baseline API ghế

> Phạm vi / lưu ý: Issue nếu trượt, không sửa ngưỡng.

<a name="w3-n3-ac01"></a>

- [ ] **W3-N3-AC01** — Chạy baseline ghế trên cùng manifest (30 warm, 3 cold), lưu raw/median/p95, 100 ms.

#### Schema và credential

<a name="w3-n3-ac02"></a>

- [ ] **W3-N3-AC02** — OpenAPI đã có X-Guest-Session, Idempotency-Key tạo hold, expectedVersion/holdVersion, paymentRequired và DTO QR.

<a name="w3-n3-ac03"></a>

- [ ] **W3-N3-AC03** — Credential helper HMAC cố định theo purpose/UUID/key version, DB hash; test purpose separation và sai mã.

<a name="w3-n3-ac04"></a>

- [ ] **W3-N3-AC04** — Rotate key active vẫn tái tạo đúng mã đã phát theo key version cũ.

<a name="w3-n3-ac05"></a>

- [ ] **W3-N3-AC05** — PATCH hold hoặc replay idempotency giữ nguyên mã credential theo bản ghi gốc.

<a name="w3-n3-ac06"></a>

- [ ] **W3-N3-AC06** — QR valid được tái tạo theo ticket ID/key version; không lưu raw QR trong DB.

<a name="w3-n3-ac07"></a>

- [ ] **W3-N3-AC07** — Test ghế lẻ mới giữa segment bị chặn và ghế sát mép không bị chặn vì quy tắc ghế lẻ.

<a name="w3-n3-ac08"></a>

> **W3-N3-AC08 — Retired.** Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W3-N3-AC27](tuan-3.md#w3-n3-ac27).

<a name="w3-n3-ac09"></a>

> **W3-N3-AC09 — Retired.** Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W3-N3-AC28](tuan-3.md#w3-n3-ac28).

<a name="w3-n3-ac10"></a>

- [ ] **W3-N3-AC10** — Guest/Customer có quyền xem lại QR valid; QR checked_in/void không được trả raw.

#### Checkout và soát vé

<a name="w3-n3-ac11"></a>

- [ ] **W3-N3-AC11** — Đặt vé guest và customer hoàn tất với cùng giá Core.

<a name="w3-n3-ac12"></a>

- [ ] **W3-N3-AC12** — Thanh toán lỗi không phát vé.

<a name="w3-n3-ac13"></a>

- [ ] **W3-N3-AC13** — Event lặp không phát lại vé.

<a name="w3-n3-ac14"></a>

- [ ] **W3-N3-AC14** — Hủy hợp lệ cập nhật đơn/ghế.

<a name="w3-n3-ac15"></a>

- [ ] **W3-N3-AC15** — Hủy confirmed quá sát giờ chiếu (dưới 120 phút) bị từ chối theo policy.

<a name="w3-n3-ac16"></a>

- [ ] **W3-N3-AC16** — Staff check-in vé thuộc rạp khác trả 404, vé không đổi trạng thái.

<a name="w3-n3-ac17"></a>

- [ ] **W3-N3-AC17** — QR đã check-in bị từ chối khi quét lần hai; không thêm check-in thứ hai.

#### Bằng chứng receiver Core thật (N3 chủ trì, N4 hỗ trợ ký/gửi)

<a name="w3-n3-ac18"></a>

- [ ] **W3-N3-AC18** — Core thật, DB test: booking pending_payment còn hạn, ghế held, attempt hợp lệ. POST /internal/payment-events với service auth/HMAC hợp lệ nhưng sai amountVnd trả 409 reconciliation (không phải 401/404); bookings.status/confirmed_at, payment_attempts, showtime_seats không đổi; không thêm tickets, outbox email, processed_payment_events, không gửi email vé.

<a name="w3-n3-ac19"></a>

- [ ] **W3-N3-AC19** — Ca riêng reference tồn tại nhưng không khớp attempt/booking/payment, chữ ký hợp lệ: 409 reconciliation (không phải 401/404); bookings.status/confirmed_at, payment_attempts, showtime_seats không đổi; không thêm tickets, outbox email, processed_payment_events, không gửi email vé.

<a name="w3-n3-ac20"></a>

- [ ] **W3-N3-AC20** — Ca đối chứng payload đúng được xử lý theo contract.

<a name="w3-n3-ac21"></a>

- [ ] **W3-N3-AC21** — Lưu test log và assertion DB thật; N4 cung cấp evidence sender, N2 đối chiếu report trước/sau. Không dùng mock Core làm minh chứng receiver.

#### Đổi ghế và SeatMap

<a name="w3-n3-ac22"></a>

- [ ] **W3-N3-AC22** — PATCH trước booking đổi ghế thành công, giữ nguyên TTL.

<a name="w3-n3-ac23"></a>

- [ ] **W3-N3-AC23** — PATCH thất bại rollback, giữ nguyên danh sách ghế cũ còn hiệu lực.

<a name="w3-n3-ac24"></a>

- [ ] **W3-N3-AC24** — PATCH tranh ghế không phá invariant.

<a name="w3-n3-ac25"></a>

- [ ] **W3-N3-AC25** — Đồng bộ SeatMap ba loại, polling, expiry, Flux, combo/tổng tiền, checkout và hủy.

<a name="w3-n3-ac26"></a>

- [ ] **W3-N3-AC26** — Hold đã converted thành booking không đổi được qua PATCH (409).

#### Thanh toán, hủy và QR

> Phạm vi / lưu ý: API-02..07.

<a name="w3-n3-ac27"></a>

- [ ] **W3-N3-AC27** — Booking tổng 0 chuyển confirmed, phát vé theo contract, không gọi Payment.

<a name="w3-n3-ac28"></a>

- [ ] **W3-N3-AC28** — Hủy booking pending hợp lệ trả 200, giải phóng ghế ngay.

<a name="w3-n3-ac29"></a>

- [ ] **W3-N3-AC29** — Hủy free đủ điều kiện 200 nhả ghế.

<a name="w3-n3-ac30"></a>

- [ ] **W3-N3-AC30** — Payment fail terminal nhả ghế.

<a name="w3-n3-ac31"></a>

- [ ] **W3-N3-AC31** — Tạo payment mới cùng đơn đã failed trả 409.

<a name="w3-n3-ac32"></a>

- [ ] **W3-N3-AC32** — Sau payment_failed, khách tạo hold/booking mới và thanh toán thành công nếu ghế còn khả dụng.

<a name="w3-n3-ac33"></a>

- [ ] **W3-N3-AC33** — Replay cùng actor/key/hash trả kết quả cũ, không tạo hold/booking/payment mới.

<a name="w3-n3-ac34"></a>

- [ ] **W3-N3-AC34** — Retry transport/webhook đúng identity.

<a name="w3-n3-ac35"></a>

- [ ] **W3-N3-AC35** — Success trùng không phát thêm vé.

<a name="w3-n3-ac36"></a>

- [ ] **W3-N3-AC36** — Success muộn/thừa không phát thêm vé, hoàn khoản thừa/muộn.

<a name="w3-n3-ac37"></a>

- [ ] **W3-N3-AC37** — Tra cứu Guest bằng booking code đúng định dạng nhưng không khớp trả `404`, không trả dữ liệu đơn.

<a name="w3-n3-ac38"></a>

- [ ] **W3-N3-AC38** — Hủy confirmed toàn đơn đủ 120 phút gồm combo.

<a name="w3-n3-ac39"></a>

- [ ] **W3-N3-AC39** — Admin hủy cùng policy.

<a name="w3-n3-ac40"></a>

- [ ] **W3-N3-AC40** — Refund fail giữ ghế đến success.

<a name="w3-n3-ac41"></a>

- [ ] **W3-N3-AC41** — Staff gọi danh sách suất vận hành và chỉ chọn được suất thuộc rạp được phân công; không đọc suất rạp khác.

<a name="w3-n3-ac42"></a>

- [ ] **W3-N3-AC42** — Check-in trong cửa sổ ±30 phút quanh giờ bắt đầu và trước endsAt; ngoài cửa sổ bị từ chối theo contract.

<a name="w3-n3-ac43"></a>

- [ ] **W3-N3-AC43** — Mỗi vé chỉ check-in thành công một lần; request lặp không thêm check-in.

<a name="w3-n4"></a>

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

[Bảng minh chứng và kết quả W3-N4](../ac-evidence.md#w3-n4-evidence)

#### Review số đo SOA

<a name="w3-n4-ac01"></a>

- [ ] **W3-N4-AC01** — Review phân tích SOA và điều kiện cold/warm của N5, xác nhận số liệu liên dịch vụ không bị trộn với phép đo frontend.

#### Tích hợp sender/receiver (N4 + N3)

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

- [ ] **W3-N4-AC08** — Refund mock tự động có fixture lỗi, retry cùng refundRef.

<a name="w3-n4-ac09"></a>

- [ ] **W3-N4-AC09** — Notification xử lý đủ bốn template verify_email/reset_password/staff_activation/ticket_issued trong stack tích hợp.

#### Webhook, refund và inbox

<a name="w3-n4-ac10"></a>

- [ ] **W3-N4-AC10** — Webhook xác minh đúng body đã ký, chứng thực caller và dedup eventId.

<a name="w3-n4-ac11"></a>

- [ ] **W3-N4-AC11** — Retry thử lại cùng event, tổng tiền và ID nhất quán.

<a name="w3-n4-ac12"></a>

- [ ] **W3-N4-AC12** — Thử đối soát payment/refund đến muộn.

<a name="w3-n4-ac13"></a>

- [ ] **W3-N4-AC13** — Inbox demo nhận đúng người, đúng QR, không gửi hai email trong ca event lặp.

#### Bảo mật, retry và email

<a name="w3-n4-ac14"></a>

- [ ] **W3-N4-AC14** — HMAC fail event và success muộn/thừa, refund duplicate, signature sai/stale, aud sai, tối đa 3 retry + lease/recovery sau restart/claim.

<a name="w3-n4-ac15"></a>

- [ ] **W3-N4-AC15** — Request ID xuyên REST, QR/email escape.

<a name="w3-n4-ac16"></a>

- [ ] **W3-N4-AC16** — Email kích hoạt nhân viên, verify/reset/ticket, không gửi mật khẩu thật.

#### Review giao diện thanh toán

<a name="w3-n4-ac17"></a>

- [ ] **W3-N4-AC17** — Review UI payment pending/processing/success/failed với API thật tại W3-N5: không xác nhận chỉ từ 202, không thử lại cùng booking failed.

<a name="w3-n5"></a>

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

[Bảng minh chứng và kết quả W3-N5](../ac-evidence.md#w3-n5-evidence)

#### Baseline hiệu năng web

<a name="w3-n5-ac01"></a>

- [ ] **W3-N5-AC01** — Baseline production build Lighthouse trang chủ và CSR/SSR cùng phim/fixture, 3 lượt cold-browser + 3 warm-browser theo runbook.

<a name="w3-n5-ac02"></a>

- [ ] **W3-N5-AC02** — Đo và lưu tổng gzip initial JS/CSS của production build theo runbook.

<a name="w3-n5-ac03"></a>

- [ ] **W3-N5-AC03** — Tổng hợp API của N2/N3, ghi issue và owner sửa trước T4.

<a name="w3-n5-ac04"></a>

- [ ] **W3-N5-AC04** — Cập nhật ma trận theo PR, minh chứng và kết quả baseline thực tế.

#### Nền tảng và CI

> Phạm vi / lưu ý: Không tạo lại nền tảng từ đầu.

<a name="w3-n5-ac05"></a>

- [ ] **W3-N5-AC05** — Tái sử dụng generator, Redocly, keyring và seed đã dựng T2.

<a name="w3-n5-ac06"></a>

- [ ] **W3-N5-AC06** — CI drift check xanh sau ghép module, mock không thay cho E2E thật.

<a name="w3-n5-ac07"></a>

- [ ] **W3-N5-AC07** — Kiểm key rotation/restart, không lộ secret.

#### E2E và responsive

<a name="w3-n5-ac08"></a>

> **W3-N5-AC08 — Retired.** Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W3-N5-AC43](tuan-3.md#w3-n5-ac43).

<a name="w3-n5-ac09"></a>

- [ ] **W3-N5-AC09** — UI loading/lỗi/trống hoạt động.

<a name="w3-n5-ac10"></a>

- [ ] **W3-N5-AC10** — Giữ ghế lỗi 409 phản hồi được.

<a name="w3-n5-ac11"></a>

- [ ] **W3-N5-AC11** — Kiểm tra 360/768/1280 px, tải lại URL và trang chia sẻ SSR.

#### Nghiệm thu UI theo nghiệp vụ

<a name="w3-n5-ac12"></a>

- [ ] **W3-N5-AC12** — Nghiệm thu FR theo vai trò và TECH-02..06.

<a name="w3-n5-ac13"></a>

- [ ] **W3-N5-AC13** — Với booking tổng 0, UI nhận confirmed/paymentRequired=false và bỏ qua màn payment.

<a name="w3-n5-ac14"></a>

- [ ] **W3-N5-AC14** — UI hủy pending thành công, hiển thị kết quả và đồng bộ ghế đã nhả.

<a name="w3-n5-ac15"></a>

- [ ] **W3-N5-AC15** — UI hủy booking free đủ điều kiện thành công, đồng bộ ghế đã nhả.

<a name="w3-n5-ac16"></a>

- [ ] **W3-N5-AC16** — UI hiển thị lại QR của vé valid thuộc booking confirmed cho người có quyền.

<a name="w3-n5-ac17"></a>

- [ ] **W3-N5-AC17** — UI payment fail hướng dẫn đặt mới.

<a name="w3-n5-ac18"></a>

- [ ] **W3-N5-AC18** — SeatMap polling 3 giây khi chọn ghế; dừng khi rời màn theo TECH-03.

<a name="w3-n5-ac19"></a>

- [ ] **W3-N5-AC19** — UI không cho chọn quá 8 vị trí ghế trong một hold.

<a name="w3-n5-ac20"></a>

- [ ] **W3-N5-AC20** — UI phản ánh lỗi ghế lẻ mới giữa segment; không chặn ghế sát mép vì quy tắc ghế lẻ.

<a name="w3-n5-ac21"></a>

- [ ] **W3-N5-AC21** — Đổi ghế atomic thành công không reset countdown TTL.

<a name="w3-n5-ac22"></a>

- [ ] **W3-N5-AC22** — Lỗi đổi giữ nguyên lựa chọn cũ đã được server xác nhận.

<a name="w3-n5-ac23"></a>

- [ ] **W3-N5-AC23** — Camera QR và nhập mã khi từ chối quyền/thiếu thiết bị.

<a name="w3-n5-ac24"></a>

- [ ] **W3-N5-AC24** — Form Admin tạo Staff/Manager gửi đúng role và cinemaId qua API thật; hiển thị kết quả tạo tài khoản và lỗi theo API-10.

<a name="w3-n5-ac25"></a>

- [ ] **W3-N5-AC25** — Admin hủy hỗ trợ qua API thật theo cùng policy, hiển thị trạng thái/kết quả.

<a name="w3-n5-ac26"></a>

- [ ] **W3-N5-AC26** — Dashboard Recharts hiển thị dữ liệu report thật, đúng chiều groupBy và totals.

#### Mốc UI T3 (API thật)

<a name="w3-n5-ac27"></a>

- [ ] **W3-N5-AC27** — Tái sử dụng form/component W2-N5, không mock các endpoint nghiệp vụ trong ca nghiệm thu.

<a name="w3-n5-ac28"></a>

- [ ] **W3-N5-AC28** — Admin tạo Staff/Manager → nhận link email demo → tự kích hoạt → đăng nhập đúng role/rạp.

<a name="w3-n5-ac29"></a>

- [ ] **W3-N5-AC29** — Token kích hoạt hết hạn/dùng lại hiển thị lỗi từ API và không cho hoàn tất kích hoạt.

<a name="w3-n5-ac30"></a>

- [ ] **W3-N5-AC30** — Staff quét QR valid đúng rạp: API check-in thành công, vé chuyển checked_in.

<a name="w3-n5-ac31"></a>

- [ ] **W3-N5-AC31** — Staff nhập mã QR valid đúng rạp: API check-in thành công, vé chuyển checked_in.

<a name="w3-n5-ac32"></a>

- [ ] **W3-N5-AC32** — Quét vé sai rạp trả 404, UI hiển thị lỗi và không đổi trạng thái vé.

<a name="w3-n5-ac33"></a>

- [ ] **W3-N5-AC33** — Quét lại vé đã check-in trả 409; UI không hiển thị thành công lần hai.

<a name="w3-n5-ac34"></a>

- [ ] **W3-N5-AC34** — Kiểm fallback khi camera bị từ chối/thiếu thiết bị.

<a name="w3-n5-ac35"></a>

- [ ] **W3-N5-AC35** — Playwright có thể dùng camera fixture để kiểm đọc QR, kèm demo camera trên thiết bị thật trong secure context.

<a name="w3-n5-ac36"></a>

- [ ] **W3-N5-AC36** — Request check-in và hậu điều kiện DB phải thật.

<a name="w3-n5-ac37"></a>

- [ ] **W3-N5-AC37** — N1 review activation/logout, N3 review check-in, N4 review email.

<a name="w3-n5-ac38"></a>

- [ ] **W3-N5-AC38** — Lưu evidence API/E2E, phân biệt fixture camera với mock API.

#### Logout UI

> Phạm vi / lưu ý: Không assert access JWT đã phát bị vô hiệu ngay chỉ do logout.

<a name="w3-n5-ac39"></a>

- [ ] **W3-N5-AC39** — Logout UI với Core thật: sau HTTP 200, access token không còn trong memory, client chuyển chưa đăng nhập và protected route yêu cầu login.

<a name="w3-n5-ac40"></a>

- [ ] **W3-N5-AC40** — Cookie xóa, refresh family đã revoke trả 401 theo evidence W3-N1.

#### Component test và E2E

<a name="w3-n5-ac41"></a>

- [ ] **W3-N5-AC41** — RTL form và SeatMap (>=2 component).

<a name="w3-n5-ac42"></a>

- [ ] **W3-N5-AC42** — Reducer test kiểm các action chọn/đổi/nhả/reset ghế và combo theo state contract.

<a name="w3-n5-ac43"></a>

- [ ] **W3-N5-AC43** — 5 luồng Playwright dùng API thật trên Compose.

<a name="w3-n5-ac44"></a>

- [ ] **W3-N5-AC44** — WCAG/keyboard/label/alt/Intl, 360/768/1280 và admin tablet.

<a name="w3-n5-ac45"></a>

- [ ] **W3-N5-AC45** — Lưu sơ đồ route/component/Flux/state.

## Điều kiện chốt tuần

- Đi từ dữ liệu seed đến đặt vé, nhận/tra cứu vé và check-in trên stack local.
- Cả năm luồng có E2E chạy được hoặc có issue ghi rõ blocker.
- Có evidence receiver mismatch Core thật (N3/N4) và report trước/sau (N2), UI activation/check-in/logout thật (N1/N3/N5) hoặc issue blocker ghi đúng owner;
- mock T2 không thay thế.
- Có baseline API/CSR/SSR/Lighthouse/bundle và raw evidence, issue có owner cho mọi ngưỡng chưa đạt;
- ma trận cập nhật.
