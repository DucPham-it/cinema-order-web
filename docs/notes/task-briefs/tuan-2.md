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

Theo dõi [ma trận truy vết](../requirement-traceability.md) và [bảng kết quả theo AC](../ac-evidence.md). Mỗi checkbox có AC ID cố định; PR ghi AC ID → mã yêu cầu → test/minh chứng → kết quả. Chỉ tick khi chính AC đạt. Không đánh số lại khi sửa câu hoặc di chuyển; AC mới dùng số chưa cấp, không tái sử dụng mã đã bỏ.

### Nguồn contract

- [Database Contract](../../design/database-contract.md)
- [Core OpenAPI](../../../contracts/openapi.core.json)
- [Payment OpenAPI](../../../contracts/openapi.payment.json)
- [Notification OpenAPI](../../../contracts/openapi.notification.json)
- [tiêu chí nghiệm thu chung](../../design/yeu-cau-bat-buoc-va-nghiem-thu.md)

Cơ chế credential HMAC, key rotation và email action outbox được quy định tại Database Contract mục 3.2.

<a name="w2-n1"></a>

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

[Bảng minh chứng và kết quả W2-N1](../ac-evidence.md#w2-n1-evidence)

#### README

<a name="w2-n1-ac01"></a>

- [ ] **W2-N1-AC01** — README cấp Core và Auth/Users khớp chức năng/endpoint/bảng/lệnh test thực tế.

<a name="w2-n1-ac02"></a>

- [ ] **W2-N1-AC02** — Phối hợp N2/N3 cập nhật module.

#### Kích hoạt nhân viên

<a name="w2-n1-ac03"></a>

- [ ] **W2-N1-AC03** — Ba endpoint tạo Staff/Manager, kích hoạt và gửi lại lời mời hoạt động theo API-10.

<a name="w2-n1-ac04"></a>

- [ ] **W2-N1-AC04** — Token kích hoạt có TTL 24 giờ và chỉ dùng thành công một lần.

<a name="w2-n1-ac05"></a>

- [ ] **W2-N1-AC05** — Không cho chuyển Customer thành tài khoản vận hành; request vi phạm bị từ chối theo API-10.

<a name="w2-n1-ac06"></a>

- [ ] **W2-N1-AC06** — Response DTO User đầy đủ.

#### Test Auth và phân quyền

> Phạm vi / lưu ý: Dùng DB test và Notification mock.

<a name="w2-n1-ac07"></a>

- [ ] **W2-N1-AC07** — Customer đăng ký, xác thực email thành công rồi đăng nhập được với DB test và Notification mock.

<a name="w2-n1-ac08"></a>

- [ ] **W2-N1-AC08** — Sai mật khẩu 401.

<a name="w2-n1-ac09"></a>

- [ ] **W2-N1-AC09** — Refresh hợp lệ cấp token refresh mới và xoay vòng token cũ theo SEC-02.

<a name="w2-n1-ac10"></a>

- [ ] **W2-N1-AC10** — Logout thu hồi refresh family; refresh token thuộc family bị thu hồi không còn sử dụng được.

<a name="w2-n1-ac11"></a>

- [ ] **W2-N1-AC11** — Customer không thể tự nâng quyền hoặc gọi API quản trị; trả 403 theo phạm vi API.

<a name="w2-n1-ac12"></a>

- [ ] **W2-N1-AC12** — Manager rạp A không đọc/sửa tài nguyên bị giới hạn của rạp B; response theo quy tắc scope.

<a name="w2-n1-ac13"></a>

- [ ] **W2-N1-AC13** — Response tránh lộ hash/token refresh.

#### Stack bảo mật

> Phạm vi / lưu ý: QA-01/02, SEC-01/02/03/05/06.

<a name="w2-n1-ac14"></a>

- [ ] **W2-N1-AC14** — Bcrypt, jose, cookie-parser.

<a name="w2-n1-ac15"></a>

- [ ] **W2-N1-AC15** — JWT memory/15m/claims/alg, refresh rotate/reuse/revoke logout/reset/lock, middleware authorize/scopeToCinema, Origin/rate limit.

<a name="w2-n1-ac16"></a>

- [ ] **W2-N1-AC16** — Shared Zod Auth và spec sinh tự động.

#### Ca kích hoạt và chính sách token

<a name="w2-n1-ac17"></a>

- [ ] **W2-N1-AC17** — Admin tạo Staff/Manager và kích hoạt đúng rạp/email.

<a name="w2-n1-ac18"></a>

- [ ] **W2-N1-AC18** — Tạo nhân viên với email trùng bị từ chối theo API-10.

<a name="w2-n1-ac19"></a>

- [ ] **W2-N1-AC19** — Sai role/rạp bị chặn.

<a name="w2-n1-ac20"></a>

- [ ] **W2-N1-AC20** — Non-admin bị chặn khi tạo nhân viên.

<a name="w2-n1-ac21"></a>

- [ ] **W2-N1-AC21** — Token kích hoạt hết hạn bị chặn.

<a name="w2-n1-ac22"></a>

- [ ] **W2-N1-AC22** — Token kích hoạt dùng lại bị chặn.

<a name="w2-n1-ac23"></a>

- [ ] **W2-N1-AC23** — Verify trước login, password >=8, TTL 24h/30m/7d.

<a name="w2-n1-ac24"></a>

- [ ] **W2-N1-AC24** — Staff chỉ GET suất thuộc rạp được phân công; không đọc suất rạp khác.

<a name="w2-n1-ac25"></a>

- [ ] **W2-N1-AC25** — Tài khoản vận hành không được tạo hold/booking với tư cách Customer.

<a name="w2-n2"></a>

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

[Bảng minh chứng và kết quả W2-N2](../ac-evidence.md#w2-n2-evidence)

#### Fixture hiệu năng

<a name="w2-n2-ac01"></a>

- [ ] **W2-N2-AC01** — Fixture hiệu năng tái lập theo runbook, manifest có ID/date/counts, DB test riêng và không đổi seed demo.

<a name="w2-n2-ac02"></a>

- [ ] **W2-N2-AC02** — Smoke API danh sách, chưa chốt số đo cuối.

#### Database và báo cáo

<a name="w2-n2-ac03"></a>

- [ ] **W2-N2-AC03** — Database Contract xác định segment_no, occupied_until, snapshot.

<a name="w2-n2-ac04"></a>

- [ ] **W2-N2-AC04** — Giá vé/combo 0 VND được chấp nhận, lưu và trả đúng trong DTO.

<a name="w2-n2-ac05"></a>

- [ ] **W2-N2-AC05** — Report DTO groupKey/label/movieId/cinemaId/date, totals toàn bộ bộ lọc.

#### Test CRUD và lịch chiếu

<a name="w2-n2-ac06"></a>

- [ ] **W2-N2-AC06** — Admin tạo được cấu hình rạp/phòng/ghế/phim/giá/combo/suất theo API-08 và catalog contract.

<a name="w2-n2-ac07"></a>

- [ ] **W2-N2-AC07** — Manager chỉ quản lý suất và tài nguyên được phép trong rạp mình; truy cập ngoài scope bị chặn.

<a name="w2-n2-ac08"></a>

- [ ] **W2-N2-AC08** — Hai lịch giao nhau cùng phòng trả 409.

<a name="w2-n2-ac09"></a>

- [ ] **W2-N2-AC09** — Mở bán tạo đúng kho ghế.

<a name="w2-n2-ac10"></a>

- [ ] **W2-N2-AC10** — Giá khớp truy vấn public.

<a name="w2-n2-ac11"></a>

- [ ] **W2-N2-AC11** — Trailer khớp truy vấn public.

<a name="w2-n2-ac12"></a>

- [ ] **W2-N2-AC12** — Có seed suất tương lai và API test với DB riêng.

#### Migration và truy vấn

<a name="w2-n2-ac13"></a>

- [ ] **W2-N2-AC13** — Knex migration baseline và seed chạy cùng N5 trên PostgreSQL theo DB-01: DB trống migrate được, chạy lại không tạo dữ liệu trùng.

<a name="w2-n2-ac14"></a>

- [ ] **W2-N2-AC14** — Snapshot kho, index/constraint, DB-04/07, API-01/08.

<a name="w2-n2-ac15"></a>

- [ ] **W2-N2-AC15** — Filter kết hợp, giờ VN, quyền, input sai, xóa dữ liệu tham chiếu, QA-01/02 và Zod shared.

#### Ràng buộc lịch phòng

<a name="w2-n2-ac16"></a>

- [ ] **W2-N2-AC16** — Migration DB-08 kiểm khoảng chiếm phòng gồm 15 phút dọn: đúng biên thành công.

<a name="w2-n2-ac17"></a>

- [ ] **W2-N2-AC17** — Tạo lịch cùng phòng sớm hơn biên occupied_until 1 giây trả 409.

<a name="w2-n2-ac18"></a>

- [ ] **W2-N2-AC18** — Hai request tạo lịch xung đột song song: chỉ một hợp lệ.

<a name="w2-n2-ac19"></a>

- [ ] **W2-N2-AC19** — ends_at bằng thời điểm phim kết thúc; occupied_until mới cộng 15 phút dọn.

<a name="w2-n2-ac20"></a>

- [ ] **W2-N2-AC20** — Chỉ suất draft đủ điều kiện được sửa/xóa; suất đã mở bán bị từ chối theo API-08.

<a name="w2-n2-ac21"></a>

- [ ] **W2-N2-AC21** — Không hard-delete dữ liệu tham chiếu.

<a name="w2-n2-ac22"></a>

- [ ] **W2-N2-AC22** — Chặn layout ảnh hưởng suất chưa kết thúc.

<a name="w2-n3"></a>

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

[Bảng minh chứng và kết quả W2-N3](../ac-evidence.md#w2-n3-evidence)

> Phạm vi T2: dùng gateway mock; test trên Core/DB test; tích hợp thật T3.

#### Credential và README

<a name="w2-n3-ac01"></a>

- [ ] **W2-N3-AC01** — Credential helper thực thi Database Contract 3.2: HMAC theo purpose/UUID/key version, DB lưu hash; unit purpose separation/sai mã.

<a name="w2-n3-ac02"></a>

- [ ] **W2-N3-AC02** — Key rotation giữ mã cũ; replay tái tạo đúng mã.

<a name="w2-n3-ac03"></a>

- [ ] **W2-N3-AC03** — README Credentials, Booking, Tickets đủ bốn mục.

<a name="w2-n3-ac04"></a>

- [ ] **W2-N3-AC04** — Phối hợp N2/N5 kiểm fixture ghế benchmark.

#### Schema và test credential

<a name="w2-n3-ac05"></a>

- [ ] **W2-N3-AC05** — OpenAPI có X-Guest-Session, Idempotency-Key tạo hold, expectedVersion/holdVersion.

<a name="w2-n3-ac06"></a>

- [ ] **W2-N3-AC06** — OpenAPI/shared schema khai báo paymentRequired đúng kiểu boolean theo booking DTO.

<a name="w2-n3-ac07"></a>

- [ ] **W2-N3-AC07** — OpenAPI/shared schema khai báo DTO QR và trường nullable đúng contract.

<a name="w2-n3-ac08"></a>

- [ ] **W2-N3-AC08** — PATCH/replay giữ mã, QR valid tái tạo; mã sai bị từ chối.

<a name="w2-n3-ac09"></a>

- [ ] **W2-N3-AC09** — Ghế lẻ mới ở giữa bị chặn, mép hàng hợp lệ.

<a name="w2-n3-ac10"></a>

> **W2-N3-AC10 — Retired.** Trùng ca booking tổng 0; nghiệm thu một lần tại AC49. Xem [W2-N3-AC49](tuan-2.md#w2-n3-ac49).

<a name="w2-n3-ac11"></a>

- [ ] **W2-N3-AC11** — Hủy booking pending hợp lệ trả 200, nhả ghế ngay.

<a name="w2-n3-ac12"></a>

- [ ] **W2-N3-AC12** — Guest/Customer có quyền xem lại qrToken khi booking confirmed và vé valid; checked_in/void không trả raw QR.

#### Test giữ ghế và booking

<a name="w2-n3-ac13"></a>

- [ ] **W2-N3-AC13** — Hai lệnh giữ cùng ghế chỉ một thành công.

<a name="w2-n3-ac14"></a>

- [ ] **W2-N3-AC14** — Giữ nhiều ghế thành công toàn bộ hoặc rollback.

<a name="w2-n3-ac15"></a>

- [ ] **W2-N3-AC15** — Sau khi hold hết hạn, ghế được giải phóng và có thể giữ bằng hold mới trong transaction; hold cũ không được hồi sinh.

<a name="w2-n3-ac16"></a>

- [ ] **W2-N3-AC16** — Chủ đơn xem được, sai chủ bị chặn.

<a name="w2-n3-ac17"></a>

- [ ] **W2-N3-AC17** — Core tính tổng giá từ snapshot/giá server; không dùng tổng tiền do client cung cấp.

<a name="w2-n3-ac18"></a>

- [ ] **W2-N3-AC18** — Lặp request giữ ghế không tạo hold trùng.

<a name="w2-n3-ac19"></a>

- [ ] **W2-N3-AC19** — Hủy đơn theo contract với gateway mock.

<a name="w2-n3-ac20"></a>

- [ ] **W2-N3-AC20** — QR soát lần hai bị chặn.

<a name="w2-n3-ac21"></a>

- [ ] **W2-N3-AC21** — Migration idempotency theo bảng nghiệp vụ (D02-B), đồng bộ hướng nạp local với N5.

#### Migration, idempotency và unit test

<a name="w2-n3-ac22"></a>

- [ ] **W2-N3-AC22** — Migration DB-02/05 theo runner chung, không dùng trùng prefix 002.

<a name="w2-n3-ac23"></a>

- [ ] **W2-N3-AC23** — Metadata idempotency seat_holds/bookings/payment_attempts, unique theo scope/operation, replay 7 ngày.

<a name="w2-n3-ac24"></a>

- [ ] **W2-N3-AC24** — Unit pricing kiểm tính tổng giá vé và combo từ giá server, kể cả giá 0, theo contract.

<a name="w2-n3-ac25"></a>

- [ ] **W2-N3-AC25** — Unit ghế lẻ chặn ghế lẻ mới ở giữa segment, không chặn ghế sát mép.

<a name="w2-n3-ac26"></a>

- [ ] **W2-N3-AC26** — Test giữ nhiều ghế: nếu một ghế không khả dụng, rollback toàn bộ; không giữ một phần.

<a name="w2-n3-ac27"></a>

- [ ] **W2-N3-AC27** — Test now >= expires_at: hold hết hạn không được chuyển thành booking hoặc đổi ghế; giải phóng ghế theo transaction.

<a name="w2-n3-ac28"></a>

- [ ] **W2-N3-AC28** — Test truy cập hold/booking của chủ khác trả 404 và không trả dữ liệu.

<a name="w2-n3-ac29"></a>

- [ ] **W2-N3-AC29** — Test combo khác rạp bị từ chối theo booking contract; không tạo booking sai.

<a name="w2-n3-ac30"></a>

- [ ] **W2-N3-AC30** — Test không tạo QR trùng theo unique qr_token_hash.

<a name="w2-n3-ac31"></a>

- [ ] **W2-N3-AC31** — Test request idempotency đồng thời cùng actor/key/hash không tạo bản ghi trùng.

<a name="w2-n3-ac32"></a>

- [ ] **W2-N3-AC32** — Lookup/hold/check-in vượt rate limit cấu hình trả 429.

#### Đổi ghế, giá và checkout

<a name="w2-n3-ac33"></a>

- [ ] **W2-N3-AC33** — PATCH /holds/{holdId} đổi ghế thành công trước booking: atomic, khóa theo Database Contract, giữ hold ID/expiry.

<a name="w2-n3-ac34"></a>

- [ ] **W2-N3-AC34** — PATCH thất bại rollback, giữ nguyên ghế cũ còn hiệu lực.

<a name="w2-n3-ac35"></a>

- [ ] **W2-N3-AC35** — PATCH gặp ghế sold/held trả 409.

<a name="w2-n3-ac36"></a>

- [ ] **W2-N3-AC36** — PATCH tạo ghế lẻ mới ở giữa hàng trả 409.

<a name="w2-n3-ac37"></a>

- [ ] **W2-N3-AC37** — PATCH để ghế lẻ sát mép hợp lệ nếu không vi phạm quy tắc khác.

<a name="w2-n3-ac38"></a>

- [ ] **W2-N3-AC38** — PATCH sai chủ trả 404.

<a name="w2-n3-ac39"></a>

- [ ] **W2-N3-AC39** — PATCH expired/converted trả 409; không đổi sau booking.

<a name="w2-n3-ac40"></a>

- [ ] **W2-N3-AC40** — PATCH input sai trả 422.

<a name="w2-n3-ac41"></a>

- [ ] **W2-N3-AC41** — PATCH no-op không gia hạn TTL.

<a name="w2-n3-ac42"></a>

- [ ] **W2-N3-AC42** — Race PATCH với giữ/nhả/tạo booking giữ invariant kho ghế.

<a name="w2-n3-ac43"></a>

- [ ] **W2-N3-AC43** — Payment fail terminal nhả ghế.

<a name="w2-n3-ac44"></a>

- [ ] **W2-N3-AC44** — Hold tối đa 8 vị trí ghế (ghế đôi tính một vị trí); vượt giới hạn bị từ chối theo API-02.

<a name="w2-n3-ac45"></a>

- [ ] **W2-N3-AC45** — Hold TTL 5 phút, không gia hạn khi đổi.

<a name="w2-n3-ac46"></a>

- [ ] **W2-N3-AC46** — Guest gửi X-Guest-Session khi tạo hold; session được kiểm theo contract, không thay holdToken.

<a name="w2-n3-ac47"></a>

- [ ] **W2-N3-AC47** — Cùng actor/operation/key/hash trả kết quả cũ; cùng key khác hash trả 409, không tạo thêm bản ghi.

<a name="w2-n3-ac48"></a>

- [ ] **W2-N3-AC48** — Chốt giá khi tạo booking; giá 0 hợp lệ.

<a name="w2-n3-ac49"></a>

- [ ] **W2-N3-AC49** — Booking tổng 0 confirmed, không gọi Payment.

<a name="w2-n3-ac50"></a>

- [ ] **W2-N3-AC50** — Combo quantity nguyên dương, không cap nghiệp vụ.

<a name="w2-n3-ac51"></a>

- [ ] **W2-N3-AC51** — Thiếu tên, email hoặc điện thoại bắt buộc khiến tạo booking bị từ chối theo schema.

<a name="w2-n4"></a>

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

[Bảng minh chứng và kết quả W2-N4](../ac-evidence.md#w2-n4-evidence)

#### README và retry

<a name="w2-n4-ac01"></a>

- [ ] **W2-N4-AC01** — README hai service và mỗi module cập nhật lệnh test chạy được.

<a name="w2-n4-ac02"></a>

- [ ] **W2-N4-AC02** — Sửa starter giới hạn 3 lượt tổng thành 1 lần đầu + 3 retry (4 lượt tối đa) và test.

<a name="w2-n4-ac03"></a>

> **W2-N4-AC03 — Retired.** Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W2-N4-AC19](tuan-2.md#w2-n4-ac19).

#### Bằng chứng phía gửi (N4, Core mock)

<a name="w2-n4-ac04"></a>

- [ ] **W2-N4-AC04** — Payment tạo đúng payload OpenAPI: eventId, attemptRef, paymentId, bookingRef, amountVnd, currency, occurredAt; refund có refundId/refundRef/reason.

<a name="w2-n4-ac05"></a>

- [ ] **W2-N4-AC05** — API key, JWT service và HMAC trên timestamp + raw body đúng contract.

<a name="w2-n4-ac06"></a>

- [ ] **W2-N4-AC06** — Core mock 200: delivery ghi sent.

<a name="w2-n4-ac07"></a>

- [ ] **W2-N4-AC07** — Core mock 409 reconciliation: ghi lỗi/cảnh báo, không delivered, không tự sửa amount/reference, không retry vô hạn.

<a name="w2-n4-ac08"></a>

- [ ] **W2-N4-AC08** — Core mock timeout/5xx: retry DB-06 giữ eventId, raw body, economic identity, ký timestamp mới; không tạo payment/refund mới.

<a name="w2-n4-ac09"></a>

- [ ] **W2-N4-AC09** — Lưu assertion request nhận được, trạng thái delivery, số lần thử.

<a name="w2-n4-ac10"></a>

- [ ] **W2-N4-AC10** — Refund tự động có fixture lỗi.

<a name="w2-n4-ac11"></a>

- [ ] **W2-N4-AC11** — Retry refund giữ nguyên refundRef và không tạo refund mới.

<a name="w2-n4-ac12"></a>

> **W2-N4-AC12 — Retired.** Trùng tiêu chí trong cùng task; nghiệm thu một lần tại [W2-N4-AC19](tuan-2.md#w2-n4-ac19).

#### Phạm vi bằng chứng và bàn giao (không phải AC tuần 2)

<a name="w2-n4-ac13"></a>

> **W2-N4-AC13 — Retired.** Ghi chú phạm vi: mock Core chỉ chứng minh hành vi phía Payment.

<a name="w2-n4-ac14"></a>

> **W2-N4-AC14 — Retired.** Ghi chú phạm vi: không dùng 409 mock để kết luận booking/vé/email/doanh thu Core không đổi.

<a name="w2-n4-ac15"></a>

> **W2-N4-AC15 — Retired.** Bàn giao receiver thật cho W3-N3 phối hợp W3-N4; cả ca sai amount và reference thuộc W3-N3-AC18/AC19. Xem [W3-N3-AC18](tuan-3.md#w3-n3-ac18).

<a name="w2-n4-ac16"></a>

> **W2-N4-AC16 — Retired.** Bàn giao đối chiếu report thật trước/sau cho N2 tuần 3. Xem [W3-N2-AC17](tuan-3.md#w3-n2-ac17).

#### Payment và Notification

<a name="w2-n4-ac17"></a>

- [ ] **W2-N4-AC17** — Ngăn tạo bản ghi trùng cùng key, test success/fail/refund, gửi payload có eventId đúng.

<a name="w2-n4-ac18"></a>

- [ ] **W2-N4-AC18** — Caller nội bộ không hợp lệ bị từ chối theo service authentication contract.

<a name="w2-n4-ac19"></a>

- [ ] **W2-N4-AC19** — Notification lưu kết quả và xử lý đúng payload/schema của bốn template `verify_email`, `reset_password`, `staff_activation`, `ticket_issued`; kiểm success/error theo API-11.

<a name="w2-n4-ac20"></a>

- [ ] **W2-N4-AC20** — Phương án email qua Free được chạy thử trên inbox demo.

<a name="w2-n4-ac21"></a>

- [ ] **W2-N4-AC21** — Kiểm tra SMTP/Mailpit local nếu cần.

#### Xác thực và test

> Phạm vi / lưu ý: QA-01/02, SEC-07.

<a name="w2-n4-ac22"></a>

- [ ] **W2-N4-AC22** — Shared serviceAuth/HMAC raw body, REST timeout, DB-06 retry recovery.

<a name="w2-n4-ac23"></a>

- [ ] **W2-N4-AC23** — Signature/schema unit, API success/fail/refund/notification, key/payload trùng và sai.

#### Retry và event

<a name="w2-n4-ac24"></a>

- [ ] **W2-N4-AC24** — Job tự động thử tối đa 4 lượt tổng cộng (lần đầu + 3 retry).

<a name="w2-n4-ac25"></a>

- [ ] **W2-N4-AC25** — Lease có thời hạn lớn hơn timeout gọi REST/provider theo DB-06.

<a name="w2-n4-ac26"></a>

- [ ] **W2-N4-AC26** — Event fail hợp lệ, duplicate/stale và refund không tạo trùng, restart recovery.

<a name="w2-n4-ac27"></a>

- [ ] **W2-N4-AC27** — Event có amountVnd, currency VND, occurredAt và identity đúng schema.

<a name="w2-n4-ac28"></a>

- [ ] **W2-N4-AC28** — Kích hoạt nhân viên theo contract N1.

<a name="w2-n5"></a>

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

[Bảng minh chứng và kết quả W2-N5](../ac-evidence.md#w2-n5-evidence)

#### Generator và công cụ đo

<a name="w2-n5-ac01"></a>

- [ ] **W2-N5-AC01** — Hoàn thành generator/Redocly, keyring/outbox validation và seed tích hợp N3.

<a name="w2-n5-ac02"></a>

- [ ] **W2-N5-AC02** — Script đo API + hướng dẫn Lighthouse/CSR/SSR thử được với fixture T2, lưu lệnh vào runbook.

<a name="w2-n5-ac03"></a>

- [ ] **W2-N5-AC03** — PR cập nhật mã task/AC, link test và trạng thái thực tế trong ma trận.

#### Schema, mock và keyring

> Phạm vi / lưu ý: Không coi mock là bằng chứng nghiệp vụ.

<a name="w2-n5-ac04"></a>

- [ ] **W2-N5-AC04** — Mock PATCH/CORS khớp spec.

<a name="w2-n5-ac05"></a>

- [ ] **W2-N5-AC05** — UUID trong mock fixture đúng schema và nhất quán giữa các response liên quan.

<a name="w2-n5-ac06"></a>

- [ ] **W2-N5-AC06** — Shared Zod tại packages/contracts sinh lại 3 OpenAPI từ schema/route metadata.

<a name="w2-n5-ac07"></a>

- [ ] **W2-N5-AC07** — Redocly lint và CI drift check.

<a name="w2-n5-ac08"></a>

- [ ] **W2-N5-AC08** — Cấu hình/validate keyring HMAC và outbox độc lập.

<a name="w2-n5-ac09"></a>

- [ ] **W2-N5-AC09** — Seed demo phát credential bằng helper N3, hash/version khớp contract.

<a name="w2-n5-ac10"></a>

- [ ] **W2-N5-AC10** — Không secret trong log/FE/DB plaintext.

<a name="w2-n5-ac11"></a>

- [ ] **W2-N5-AC11** — Smoke test trên Compose/DB riêng.

#### Clone sạch và CI

<a name="w2-n5-ac12"></a>

- [ ] **W2-N5-AC12** — Từ clone sạch, npm ci, test backend, build frontend chạy được.

<a name="w2-n5-ac13"></a>

- [ ] **W2-N5-AC13** — Test dùng DB riêng, không ghi vào DB cloud/demo thật.

<a name="w2-n5-ac14"></a>

- [ ] **W2-N5-AC14** — CI có log ca lỗi và hướng dẫn chạy lại.

<a name="w2-n5-ac15"></a>

- [ ] **W2-N5-AC15** — Các file cấu hình không chứa thông tin truy cập thật.

<a name="w2-n5-ac16"></a>

- [ ] **W2-N5-AC16** — Không mở mail sandbox công khai.

#### Stack FE và test framework

<a name="w2-n5-ac17"></a>

- [ ] **W2-N5-AC17** — Tailwind4/shadcn, Query5, RHF/resolver/Zod4, Recharts, nâng React Router 8.x (lockfile, Node/React tương thích, smoke Data Router), lazy route, provider/reducer skeleton.

<a name="w2-n5-ac18"></a>

- [ ] **W2-N5-AC18** — Form/query/UI mẫu.

<a name="w2-n5-ac19"></a>

- [ ] **W2-N5-AC19** — Packages/contracts, generator/Redocly.

<a name="w2-n5-ac20"></a>

- [ ] **W2-N5-AC20** — Vitest/Supertest/RTL/Playwright và DB test.

#### Compose và vận hành

<a name="w2-n5-ac21"></a>

- [ ] **W2-N5-AC21** — Dockerfile và full-stack Compose chạy SPA, 3 Express service Node/ES modules và PostgreSQL, tự migrate/seed theo service; 3 health trả 200. CI test/build/npm audit; request ID, compression, rate-limit và README theo TECH-07/11.

#### Mốc UI T2 (mock/fixture)

> Phạm vi / lưu ý: Không yêu cầu luồng tạo→email kích hoạt→login hoặc check-in thật ở T2. Cùng component chuyển sang Core thật tại W3-N5.

<a name="w2-n5-ac22"></a>

- [ ] **W2-N5-AC22** — Form Admin tạo Staff/Manager chạy với OpenAPI mock/fixture.

<a name="w2-n5-ac23"></a>

- [ ] **W2-N5-AC23** — Form tự kích hoạt chạy với OpenAPI mock/fixture.

<a name="w2-n5-ac24"></a>

- [ ] **W2-N5-AC24** — Màn hình Staff check-in chạy với OpenAPI mock/fixture.

<a name="w2-n5-ac25"></a>

- [ ] **W2-N5-AC25** — Test validation, loading, success/error/409 với mock/fixture.

<a name="w2-n5-ac26"></a>

- [ ] **W2-N5-AC26** — Nhập mã QR thủ công tạo request check-in đúng DTO và hiển thị response mock.

<a name="w2-n5-ac27"></a>

- [ ] **W2-N5-AC27** — SeatMap polling mỗi 3 giây theo contract khi đang chọn ghế.

<a name="w2-n5-ac28"></a>

- [ ] **W2-N5-AC28** — Camera trên HTTPS hoặc localhost secure context chỉ xin quyền khi Staff mở chức năng quét.

<a name="w2-n5-ac29"></a>

- [ ] **W2-N5-AC29** — Khi cấp quyền camera, màn Staff nhận video để đọc QR fixture.

<a name="w2-n5-ac30"></a>

- [ ] **W2-N5-AC30** — Khi người dùng từ chối quyền camera, UI hiển thị lỗi và cho nhập mã thủ công.

<a name="w2-n5-ac31"></a>

- [ ] **W2-N5-AC31** — Khi thiếu thiết bị camera, UI cho nhập mã thủ công thay thế.

<a name="w2-n5-ac32"></a>

- [ ] **W2-N5-AC32** — Camera dừng stream khi đóng chức năng hoặc rời màn.

<a name="w2-n5-ac33"></a>

- [ ] **W2-N5-AC33** — Có thể dùng fake camera/ảnh QR fixture cho test UI.

<a name="w2-n5-ac34"></a>

- [ ] **W2-N5-AC34** — Nhập mã và quét đều tạo request đúng DTO.

<a name="w2-n5-ac35"></a>

- [ ] **W2-N5-AC35** — Lưu test hoặc video/screenshot với mock được ghi rõ.

## Điều kiện chốt tuần

- N1–N4 chạy được API thuộc phạm vi T2 bằng seed và gateway mock;
- report/tích hợp thực thuộc T3.
- N5 có generator/Redocly, keyring/seed, CI/test/build và fixture/script đo chuẩn bị xong.
- UI T2 nghiệm thu component/form bằng mock/fixture, không dùng kết quả đó thay E2E thật.
- N4 nộp bằng chứng phía gửi webhook;
- hậu điều kiện Core thuộc T3.
- Cập nhật PR/test trong ma trận;
- không đòi kết quả tích hợp T3 trước hạn.
