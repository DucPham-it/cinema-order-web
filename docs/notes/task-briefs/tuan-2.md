# Phiếu giao việc Tuần 2 · Triển khai nghiệp vụ, môi trường và UI (kế hoạch 3 tuần)

### Phạm vi và quy ước

- Các API viết tương đối với `/api/v1` trừ `/health`.
- Dấu ngoặc nhọn giữa tên file là các file riêng có cùng thư mục.
- File đã có thì sửa, file mới thì tạo khi module cần.
- Các file kiểm thử module ở `services/<dịch-vụ>/test/`.
- Khởi tạo Supabase Free và schema/role trong tuần, DB test phải tách cloud/demo; không commit secret.
- Frontend do AI sinh, N5 nghiệm thu và lắp ghép.

### Phụ thuộc trong tuần

- N5 tạo Supabase và setup môi trường cùng N2 ngay đầu tuần; N2 chạy migration/seed, bàn giao phim/rạp/phòng/suất sớm;
- N1 đưa middleware mẫu cho N2/N3;
- N3/N4 test bằng request mẫu thống nhất; N5 làm UI song song bằng mock/fixture.

### Milestone bàn giao và phối hợp

- **Ngày 1–2:** N5 setup Supabase Free/env/role/DB test; N2 migration/seed; N1 bàn giao middleware phân quyền, quy ước shared Zod và command generator/Redocly.
- **Ngày 3–5:** N1–N4 triển khai API/unit/API integration/schema theo module; N2 script API; N5 gen frontend và Playwright framework song song.
- **Ngày 6–7:** merge backend, bàn giao API/test case/fixture, thử kết nối Core–Payment–Notification khi sẵn sàng. N5 có thể chuẩn bị skeleton UI quản trị, **không bắt buộc**.

Theo dõi [ma trận truy vết](../requirement-traceability.md) và [bảng kết quả theo AC](../ac-evidence.md). Mỗi task đánh số AC liên tục từ AC01; PR ghi AC ID → mã yêu cầu → test/minh chứng → kết quả. Chỉ tick khi chính AC đạt. Mỗi AC phải có test hoặc minh chứng tương ứng; phân biệt mock, API thật và kiểm thử hồi quy.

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

- **Task tuần 2:** N1 triển khai Auth/Users và quyền, sở hữu OpenAPI generator/Redocly/drift và quy ước shared Zod, tự phụ trách schema Auth/Users; bàn giao middleware/quy ước sớm cho các module.
- **Ranh giới FE:** N1 chỉ review nghiệp vụ frontend, cung cấp API/fixture/test case; **không gen hoặc sửa mã nguồn frontend**. Unit và API integration test vẫn do N1 làm theo module.
- **Bàn giao sớm:** middleware `authorize`/`scopeToCinema`, DTO phiên và API mẫu cho N2/N3/N5.

### File giao việc

- `services/api/README.md`, README Auth/Users — cập nhật lệnh test chạy thật
- `services/api/src/modules/auth/{routes,service,repository}.js`
- `services/api/src/modules/users/{routes,service,repository}.js`
- `services/api/src/app.js`
- `contracts/openapi.core.json`

- `packages/contracts/` — generator/registry/Redocly config do N1 làm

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

#### Test Auth và phân quyền

> Phạm vi / lưu ý: Dùng DB test và Notification mock.

<a name="w2-n1-ac03"></a>

- [ ] **W2-N1-AC03** — Customer đăng ký, xác thực email thành công rồi đăng nhập được với DB test và Notification mock.

<a name="w2-n1-ac04"></a>

- [ ] **W2-N1-AC04** — Sai mật khẩu 401.

<a name="w2-n1-ac05"></a>

- [ ] **W2-N1-AC05** — Refresh hợp lệ cấp token refresh mới và xoay vòng token cũ theo SEC-02.

<a name="w2-n1-ac06"></a>

- [ ] **W2-N1-AC06** — Logout thu hồi refresh family; refresh token thuộc family bị thu hồi không còn sử dụng được.

<a name="w2-n1-ac07"></a>

- [ ] **W2-N1-AC07** — Customer không thể tự nâng quyền hoặc gọi API quản trị; trả 403 theo phạm vi API.

<a name="w2-n1-ac08"></a>

- [ ] **W2-N1-AC08** — Manager rạp A không đọc/sửa tài nguyên bị giới hạn của rạp B; response theo quy tắc scope.

#### Stack bảo mật

> Phạm vi / lưu ý: QA-01/02, SEC-01/02/03/05/06.

<a name="w2-n1-ac09"></a>

- [ ] **W2-N1-AC09** — Bcrypt, jose, cookie-parser.

<a name="w2-n1-ac10"></a>

- [ ] **W2-N1-AC10** — JWT memory/15m/claims/alg, refresh rotate/reuse/revoke logout/reset/lock, middleware authorize/scopeToCinema, Origin/rate limit.

<a name="w2-n1-ac11"></a>

- [ ] **W2-N1-AC11** — Shared Zod Auth và spec sinh tự động.

#### Ca kích hoạt và chính sách token

<a name="w2-n1-ac12"></a>

- [ ] **W2-N1-AC12** — Admin tạo Staff/Manager và kích hoạt đúng rạp/email.

<a name="w2-n1-ac13"></a>

- [ ] **W2-N1-AC13** — Tạo nhân viên với email trùng bị từ chối theo API-10.

<a name="w2-n1-ac14"></a>

- [ ] **W2-N1-AC14** — Sai role/rạp bị chặn.

<a name="w2-n1-ac15"></a>

- [ ] **W2-N1-AC15** — Non-admin bị chặn khi tạo nhân viên.

<a name="w2-n1-ac16"></a>

- [ ] **W2-N1-AC16** — Verify trước login, password >=8, TTL 24h/30m/7d.

<a name="w2-n1-ac17"></a>

- [ ] **W2-N1-AC17** — Staff chỉ GET suất thuộc rạp được phân công; không đọc suất rạp khác.

<a name="w2-n1-ac18"></a>

- [ ] **W2-N1-AC18** — Tài khoản vận hành không được tạo hold/booking với tư cách Customer.

#### Auth và quyền trên API thật

<a name="w2-n1-ac19"></a>

- [ ] **W2-N1-AC19** — Ba endpoint Auth/Admin tạo, kích hoạt và gửi lại lời mời Staff/Manager chạy với API thật.

<a name="w2-n1-ac20"></a>

- [ ] **W2-N1-AC20** — API thật kiểm token quá 24h và token đã dùng: từ chối cả hai ca, không cho kích hoạt thành công lần hai.

<a name="w2-n1-ac21"></a>

- [ ] **W2-N1-AC21** — API thật từ chối chuyển Customer sang tài khoản vận hành.

<a name="w2-n1-ac22"></a>

- [ ] **W2-N1-AC22** — User DTO đầy đủ trên API thật và không lộ password/hash/refresh token.

> Phạm vi / lưu ý: Không yêu cầu 401 ngay chỉ vì logout.

<a name="w2-n1-ac23"></a>

- [ ] **W2-N1-AC23** — Liên kết email demo xác thực một lần.

<a name="w2-n1-ac24"></a>

- [ ] **W2-N1-AC24** — Refresh cookie hoạt động qua same-origin.

#### Công cụ OpenAPI và schema Auth

<a name="w2-n1-ac25"></a>

- [ ] **W2-N1-AC25** — N1 sở hữu OpenAPI generator/registry/path metadata trong `packages/contracts/`, sinh lại đủ 3 OpenAPI từ shared Zod theo module với lệnh tái lập. N5 chỉ gọi trong CI/CD.

<a name="w2-n1-ac26"></a>

- [ ] **W2-N1-AC26** — N1 cấu hình Redocly lint và drift check cho 3 OpenAPI; có command và exit code khi sai, bàn giao N5 tích hợp CI.

<a name="w2-n1-ac27"></a>

- [ ] **W2-N1-AC27** — N1 chốt quy ước shared Zod/schema/registry; N1 tự viết Auth/Users schema, N2–N4 tự sở hữu schema module; N5 chỉ dùng từ frontend/CI.

<a name="w2-n1-ac28"></a>

- [ ] **W2-N1-AC28** — N1 validate outbox Auth/Users (verify/reset/staff_activation): payload/template/purpose/TTL/mã hóa action URL, unit/API test lỗi; N5 quản lý env/CI.

<a name="w2-n2"></a>

## N2 · CRUD, sơ đồ ghế và lịch chiếu

- **Task ID:** `W2-N2`
- **Nhánh:** `feat/catalog-showtimes-admin`
- **Review:** N1 + N3.

- **Task tuần 2:** N2 migration/seed catalog/showtimes/reporting, shared Zod module và script hiệu năng API dùng chung list/seats; bàn giao fixture/API sớm.
- **Ranh giới FE:** N2 chỉ review nghiệp vụ frontend, cung cấp API/fixture/test case; **không gen hoặc sửa mã nguồn frontend**. Unit và API integration test vẫn do N2 làm theo module.
- **Thứ tự DB:** N5 tạo Supabase Free trước; N2 rà `database/001_init_schema.sql`, `002_notification_delivery.sql`, `003_supabase_roles.sql` (các file schema/role, không phải seed) rồi `database/seed.sql` và migration Knex tương ứng; kiểm DB trống/re-run, DB test riêng.

### File giao việc

- `services/api/src/modules/{catalog,showtimes,reporting}/README.md`, phần Core README do N1 tổng hợp; `database/perf-fixture/` — manifest/seed benchmark riêng theo runbook
- `services/api/src/modules/catalog/{routes,repository}.js`
- `services/api/src/modules/showtimes/{routes,service,repository}.js`
- `database/seed.sql`
- `contracts/openapi.core.json`

- `scripts/perf/api.mjs` và `packages/contracts/` schema Catalog/Showtimes/Reporting do N2 làm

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

- [ ] **W2-N2-AC04** — Report DTO groupKey/label/movieId/cinemaId/date, totals toàn bộ bộ lọc.

#### Test CRUD và lịch chiếu

<a name="w2-n2-ac05"></a>

- [ ] **W2-N2-AC05** — Admin tạo được cấu hình rạp/phòng/ghế/phim/giá/combo/suất theo API-08 và catalog contract.

<a name="w2-n2-ac06"></a>

- [ ] **W2-N2-AC06** — Manager chỉ quản lý suất và tài nguyên được phép trong rạp mình; truy cập ngoài scope bị chặn.

<a name="w2-n2-ac07"></a>

- [ ] **W2-N2-AC07** — Hai lịch giao nhau cùng phòng trả 409.

<a name="w2-n2-ac08"></a>

- [ ] **W2-N2-AC08** — Mở bán tạo đúng kho ghế.

<a name="w2-n2-ac09"></a>

- [ ] **W2-N2-AC09** — Giá khớp truy vấn public.

<a name="w2-n2-ac10"></a>

- [ ] **W2-N2-AC10** — Trailer khớp truy vấn public.

<a name="w2-n2-ac11"></a>

- [ ] **W2-N2-AC11** — Có seed suất tương lai và API test với DB riêng.

#### Migration và truy vấn

<a name="w2-n2-ac12"></a>

- [ ] **W2-N2-AC12** — Knex migration baseline và seed chạy cùng N5 trên PostgreSQL theo DB-01: DB trống migrate được, chạy lại không tạo dữ liệu trùng.

<a name="w2-n2-ac13"></a>

- [ ] **W2-N2-AC13** — Snapshot kho, index/constraint, DB-04/07, API-01/08.

<a name="w2-n2-ac14"></a>

- [ ] **W2-N2-AC14** — Filter kết hợp, giờ VN, quyền, input sai, xóa dữ liệu tham chiếu, QA-01/02 và Zod shared.

#### Ràng buộc lịch phòng

<a name="w2-n2-ac15"></a>

- [ ] **W2-N2-AC15** — Migration DB-08 kiểm khoảng chiếm phòng gồm 15 phút dọn: đúng biên thành công.

<a name="w2-n2-ac16"></a>

- [ ] **W2-N2-AC16** — Tạo lịch cùng phòng sớm hơn biên occupied_until 1 giây trả 409.

<a name="w2-n2-ac17"></a>

- [ ] **W2-N2-AC17** — Hai request tạo lịch xung đột song song: chỉ một hợp lệ.

<a name="w2-n2-ac18"></a>

- [ ] **W2-N2-AC18** — ends_at bằng thời điểm phim kết thúc; occupied_until mới cộng 15 phút dọn.

<a name="w2-n2-ac19"></a>

- [ ] **W2-N2-AC19** — Chỉ suất draft đủ điều kiện được sửa/xóa; suất đã mở bán bị từ chối theo API-08.

<a name="w2-n2-ac20"></a>

- [ ] **W2-N2-AC20** — Không hard-delete dữ liệu tham chiếu.

<a name="w2-n2-ac21"></a>

- [ ] **W2-N2-AC21** — Chặn layout ảnh hưởng suất chưa kết thúc.

#### Vòng đời suất và báo cáo

<a name="w2-n2-ac22"></a>

- [ ] **W2-N2-AC22** — Giá vé/combo 0 VND được lưu, trả đúng DTO và không bị loại khi suất mở bán; test DB/API.

<a name="w2-n2-ac23"></a>

- [ ] **W2-N2-AC23** — Mở bán → started → completed đi đúng thứ tự.

<a name="w2-n2-ac24"></a>

- [ ] **W2-N2-AC24** — Report lọc ngày Việt Nam, rạp, phim, nhóm theo chiều đã chốt.

<a name="w2-n2-ac25"></a>

- [ ] **W2-N2-AC25** — Mẫu thu 2 đơn và hoàn 1 đơn đối chiếu đúng tiền/số vé/lấp đầy.

<a name="w2-n2-ac26"></a>

- [ ] **W2-N2-AC26** — Manager bị giới hạn rạp.

<a name="w2-n2-ac27"></a>

- [ ] **W2-N2-AC27** — Không đếm lặp tiền vì join ghế/combo.

> Phạm vi / lưu ý: Liên kết kết quả vào DB-03/API-04/API-09.

<a name="w2-n2-ac28"></a>

- [ ] **W2-N2-AC28** — Báo cáo lọc theo ngày chiếu tại Asia/Ho_Chi_Minh.

<a name="w2-n2-ac29"></a>

- [ ] **W2-N2-AC29** — Báo cáo trả đúng doanh thu ròng tổng và tách vé/combo theo snapshot.

<a name="w2-n2-ac30"></a>

- [ ] **W2-N2-AC30** — Báo cáo trả số vé issued/void/active đúng trạng thái vé.

<a name="w2-n2-ac31"></a>

- [ ] **W2-N2-AC31** — Một groupBy movie/cinema/day (default day), totals trước pagination.

<a name="w2-n2-ac32"></a>

- [ ] **W2-N2-AC32** — Occupancy dùng sức chứa kho ghế snapshot; ghế đôi tính một vị trí.

#### Shared schema và script hiệu năng

<a name="w2-n2-ac33"></a>

- [ ] **W2-N2-AC33** — N2 tự viết shared Zod/route metadata Catalog/Showtimes/Reporting và unit validation, giao N1 generator; không sửa frontend.

<a name="w2-n2-ac34"></a>

- [ ] **W2-N2-AC34** — N2 viết script API performance dùng chung `scripts/perf/api.mjs` đọc manifest/base URL, xuất JSON raw/median/p95 theo runbook; N2/N3 dùng đo baseline/final, N5 tích hợp CI.

<a name="w2-n3"></a>

## N3 · Giữ ghế, đơn và QR

- **Task ID:** `W2-N3`
- **Nhánh:** `feat/booking-and-tickets`
- **Review:** N2 + N4.

- **Task tuần 2:** N3 hold/booking/tickets/QR/check-in, keyring HMAC credential đang phụ trách và validate outbox Booking/Tickets; bàn giao API/fixture/test case UI cho N5.
- **Ranh giới FE:** N3 chỉ review nghiệp vụ frontend, cung cấp API/fixture/test case; **không gen hoặc sửa mã nguồn frontend**. Unit và API integration test vẫn do N3 làm theo module.
- **Phụ thuộc:** phim/suất/seed từ N2, phân quyền từ N1, contract Payment từ N4; unit/transaction test triển khai song song, không chờ UI.

### File giao việc

- `services/api/src/modules/credentials/crypto.js`, README Credentials/Booking/Tickets
- `services/api/src/modules/booking/{routes,service,repository}.js`
- `services/api/src/modules/tickets/{routes,service,repository}.js`
- `services/api/src/app.js`
- `database/ — migration Knex mới cho booking (không dùng lại tiền tố 002 của notification)`
- `contracts/openapi.core.json`

- `packages/contracts/` schema Booking/Tickets; Core credential keyring và outbox tests do N3 làm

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

- [ ] **W2-N3-AC10** — Hủy booking pending hợp lệ trả 200, nhả ghế ngay.

<a name="w2-n3-ac11"></a>

- [ ] **W2-N3-AC11** — Guest/Customer có quyền xem lại qrToken khi booking confirmed và vé valid; checked_in/void không trả raw QR.

#### Test giữ ghế và booking

<a name="w2-n3-ac12"></a>

- [ ] **W2-N3-AC12** — Hai lệnh giữ cùng ghế chỉ một thành công.

<a name="w2-n3-ac13"></a>

- [ ] **W2-N3-AC13** — Sau khi hold hết hạn, ghế được giải phóng và có thể giữ bằng hold mới trong transaction; hold cũ không được hồi sinh.

<a name="w2-n3-ac14"></a>

- [ ] **W2-N3-AC14** — Chủ đơn xem được, sai chủ bị chặn.

<a name="w2-n3-ac15"></a>

- [ ] **W2-N3-AC15** — Core tính tổng giá từ snapshot/giá server; không dùng tổng tiền do client cung cấp.

<a name="w2-n3-ac16"></a>

- [ ] **W2-N3-AC16** — Lặp request giữ ghế không tạo hold trùng.

<a name="w2-n3-ac17"></a>

- [ ] **W2-N3-AC17** — Hủy đơn theo contract với gateway mock.

<a name="w2-n3-ac18"></a>

- [ ] **W2-N3-AC18** — Migration idempotency theo bảng nghiệp vụ (D02-B), đồng bộ hướng nạp local với N5.

#### Migration, idempotency và unit test

<a name="w2-n3-ac19"></a>

- [ ] **W2-N3-AC19** — Migration DB-02/05 theo runner chung, không dùng trùng prefix 002.

<a name="w2-n3-ac20"></a>

- [ ] **W2-N3-AC20** — Metadata idempotency seat_holds/bookings/payment_attempts, unique theo scope/operation, replay 7 ngày.

<a name="w2-n3-ac21"></a>

- [ ] **W2-N3-AC21** — Unit pricing kiểm tính tổng giá vé và combo từ giá server, kể cả giá 0, theo contract.

<a name="w2-n3-ac22"></a>

- [ ] **W2-N3-AC22** — Unit ghế lẻ chặn ghế lẻ mới ở giữa segment, không chặn ghế sát mép.

<a name="w2-n3-ac23"></a>

- [ ] **W2-N3-AC23** — Giữ nhiều ghế atomic: giữ đủ ghế hợp lệ, một ghế không khả dụng rollback toàn bộ.

<a name="w2-n3-ac24"></a>

- [ ] **W2-N3-AC24** — Test now >= expires_at: hold hết hạn không được chuyển thành booking hoặc đổi ghế; giải phóng ghế theo transaction.

<a name="w2-n3-ac25"></a>

- [ ] **W2-N3-AC25** — Test truy cập hold/booking của chủ khác trả 404 và không trả dữ liệu.

<a name="w2-n3-ac26"></a>

- [ ] **W2-N3-AC26** — Test combo khác rạp bị từ chối theo booking contract; không tạo booking sai.

<a name="w2-n3-ac27"></a>

- [ ] **W2-N3-AC27** — Test không tạo QR trùng theo unique qr_token_hash.

<a name="w2-n3-ac28"></a>

- [ ] **W2-N3-AC28** — Test request idempotency đồng thời cùng actor/key/hash không tạo bản ghi trùng.

<a name="w2-n3-ac29"></a>

- [ ] **W2-N3-AC29** — Lookup/hold/check-in vượt rate limit cấu hình trả 429.

#### Đổi ghế, giá và checkout

<a name="w2-n3-ac30"></a>

- [ ] **W2-N3-AC30** — PATCH /holds/{holdId} đổi ghế thành công trước booking: atomic, khóa theo Database Contract, giữ hold ID/expiry.

<a name="w2-n3-ac31"></a>

- [ ] **W2-N3-AC31** — PATCH thất bại rollback, giữ nguyên ghế cũ còn hiệu lực.

<a name="w2-n3-ac32"></a>

- [ ] **W2-N3-AC32** — PATCH gặp ghế sold/held trả 409.

<a name="w2-n3-ac33"></a>

- [ ] **W2-N3-AC33** — PATCH tạo ghế lẻ mới ở giữa hàng trả 409.

<a name="w2-n3-ac34"></a>

- [ ] **W2-N3-AC34** — PATCH để ghế lẻ sát mép hợp lệ nếu không vi phạm quy tắc khác.

<a name="w2-n3-ac35"></a>

- [ ] **W2-N3-AC35** — PATCH sai chủ trả 404.

<a name="w2-n3-ac36"></a>

- [ ] **W2-N3-AC36** — PATCH expired/converted trả 409; không đổi sau booking.

<a name="w2-n3-ac37"></a>

- [ ] **W2-N3-AC37** — PATCH input sai trả 422.

<a name="w2-n3-ac38"></a>

- [ ] **W2-N3-AC38** — PATCH no-op không gia hạn TTL.

<a name="w2-n3-ac39"></a>

- [ ] **W2-N3-AC39** — Race PATCH với giữ/nhả/tạo booking giữ invariant kho ghế.

<a name="w2-n3-ac40"></a>

- [ ] **W2-N3-AC40** — Payment fail terminal nhả ghế.

<a name="w2-n3-ac41"></a>

- [ ] **W2-N3-AC41** — Hold tối đa 8 vị trí ghế (ghế đôi tính một vị trí); vượt giới hạn bị từ chối theo API-02.

<a name="w2-n3-ac42"></a>

- [ ] **W2-N3-AC42** — Hold TTL 5 phút, không gia hạn khi đổi.

<a name="w2-n3-ac43"></a>

- [ ] **W2-N3-AC43** — Guest gửi X-Guest-Session khi tạo hold; session được kiểm theo contract, không thay holdToken.

<a name="w2-n3-ac44"></a>

- [ ] **W2-N3-AC44** — Cùng actor/operation/key/hash trả kết quả cũ; cùng key khác hash trả 409, không tạo thêm bản ghi.

<a name="w2-n3-ac45"></a>

- [ ] **W2-N3-AC45** — Chốt giá khi tạo booking; giá 0 hợp lệ.

<a name="w2-n3-ac46"></a>

- [ ] **W2-N3-AC46** — Combo quantity nguyên dương, không cap nghiệp vụ.

<a name="w2-n3-ac47"></a>

- [ ] **W2-N3-AC47** — Thiếu tên, email hoặc điện thoại bắt buộc khiến tạo booking bị từ chối theo schema.

#### Booking, checkout và kiểm thử API

<a name="w2-n3-ac48"></a>

- [ ] **W2-N3-AC48** — Đặt vé guest và customer hoàn tất với cùng giá Core.

<a name="w2-n3-ac49"></a>

- [ ] **W2-N3-AC49** — Thanh toán lỗi không phát vé.

<a name="w2-n3-ac50"></a>

- [ ] **W2-N3-AC50** — Event lặp không phát lại vé.

<a name="w2-n3-ac51"></a>

- [ ] **W2-N3-AC51** — Hủy hợp lệ cập nhật đơn/ghế.

<a name="w2-n3-ac52"></a>

- [ ] **W2-N3-AC52** — Hủy confirmed quá sát giờ chiếu (dưới 120 phút) bị từ chối theo policy.

<a name="w2-n3-ac53"></a>

- [ ] **W2-N3-AC53** — Staff check-in vé thuộc rạp khác trả 404, vé không đổi trạng thái.

<a name="w2-n3-ac54"></a>

- [ ] **W2-N3-AC54** — Quét QR lần hai bị chặn, giữ nguyên trạng thái checked_in và không thêm check-in.

<a name="w2-n3-ac55"></a>

- [ ] **W2-N3-AC55** — N3 cung cấp API/fixture/test case cho SeatMap ba loại, polling, expiry, Flux, combo/tổng tiền, checkout và hủy; N5 là người duy nhất gen/chỉnh sửa/tích hợp frontend, N3 review nghiệp vụ.

> Phạm vi / lưu ý: API-02..07.

<a name="w2-n3-ac56"></a>

- [ ] **W2-N3-AC56** — Booking có tổng tiền bằng 0 được xác nhận `confirmed`, phát vé/QR đúng contract và **không gọi Payment**; test Core thật với DB test, không tạo payment attempt.

<a name="w2-n3-ac57"></a>

- [ ] **W2-N3-AC57** — Hủy free đủ điều kiện 200 nhả ghế.

<a name="w2-n3-ac58"></a>

- [ ] **W2-N3-AC58** — Tra cứu Guest bằng booking code đúng định dạng nhưng không khớp trả `404`, không trả dữ liệu đơn.

#### Credential, schema và outbox

<a name="w2-n3-ac59"></a>

- [ ] **W2-N3-AC59** — N3 validate keyring HMAC credential Core (purpose/key version/rotation/giữ key cũ), kiểm sai cấu hình/không lộ mã; tái sử dụng helper sẵn AC01–02, N5 giữ env/CI.

<a name="w2-n3-ac60"></a>

- [ ] **W2-N3-AC60** — N3 tự viết shared Zod/schema/route metadata Booking/Tickets/Credentials và unit validation, giao N1 generator; không sửa frontend.

<a name="w2-n3-ac61"></a>

- [ ] **W2-N3-AC61** — N3 validate outbox Booking/Tickets Core theo payload/credential, test replay/rollback không phát event/email sai; không mở rộng kiến trúc.

<a name="w2-n4"></a>

## N4 · Payment giả lập và Notification

- **Task ID:** `W2-N4`
- **Nhánh:** `feat/payment-notification`
- **Review:** N1 + N3.

- **Task tuần 2:** N4 Payment/refund/webhook/Notification, schema module và outbox validation; chuẩn bị deploy Payment/Notification Tuần 3.
- **Ranh giới FE:** N4 chỉ review nghiệp vụ frontend, cung cấp API/fixture/test case; **không gen hoặc sửa mã nguồn frontend**. Unit và API integration test vẫn do N4 làm theo module.
- **Bàn giao sớm:** payload/trạng thái pending/success/fail, mock callback và QR/email fixture cho N5.

### File giao việc

- `services/payment/README.md`, `services/notification/README.md`, README Payments/Refunds/Webhooks/Jobs
- `services/payment/src/modules/payments/{routes,service,repository}.js`
- `services/payment/src/modules/refunds/{routes,service}.js`
- `services/payment/src/modules/webhooks/service.js`
- `services/notification/src/modules/jobs/{routes,service,repository}.js`
- `services/{payment,notification}/src/server.js`
- `contracts/openapi.{payment,notification}.json`

- `packages/contracts/` schema Payment/Notification và outbox tests do N4 làm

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

- [ ] **W2-N4-AC02** — Sửa starter và kiểm thử worker/job: **1 lần đầu + tối đa 3 retry = 4 lượt tự động**; không vượt giới hạn DB-06 sau timeout/restart.

#### Kiểm thử phía gửi với Core mock

> **Ranh giới nghiệm thu:** Core mock ở Tuần 2 chỉ chứng minh hành vi phía Payment. Hậu điều kiện booking/ghế/vé/email và doanh thu phải kiểm với Core thật ở Tuần 3, không suy kết quả từ mock.

<a name="w2-n4-ac03"></a>

- [ ] **W2-N4-AC03** — Payment tạo đúng payload OpenAPI: eventId, attemptRef, paymentId, bookingRef, amountVnd, currency, occurredAt; refund có refundId/refundRef/reason.

<a name="w2-n4-ac04"></a>

- [ ] **W2-N4-AC04** — API key, JWT service và HMAC trên timestamp + raw body đúng contract.

<a name="w2-n4-ac05"></a>

- [ ] **W2-N4-AC05** — Core mock 200: delivery ghi sent.

<a name="w2-n4-ac06"></a>

- [ ] **W2-N4-AC06** — Core mock 409 reconciliation: ghi lỗi/cảnh báo, không delivered, không tự sửa amount/reference, không retry vô hạn.

<a name="w2-n4-ac07"></a>

- [ ] **W2-N4-AC07** — Core mock timeout/5xx: retry DB-06 giữ eventId, raw body, economic identity, ký timestamp mới; không tạo payment/refund mới.

<a name="w2-n4-ac08"></a>

- [ ] **W2-N4-AC08** — Lưu assertion request nhận được, trạng thái delivery, số lần thử.

<a name="w2-n4-ac09"></a>

- [ ] **W2-N4-AC09** — Refund tự động có fixture lỗi; khi retry **giữ nguyên refundRef**, không tạo thêm refund, có assertion trạng thái và số lần thử.

#### Payment và Notification

<a name="w2-n4-ac10"></a>

- [ ] **W2-N4-AC10** — Ngăn tạo bản ghi trùng cùng key, test success/fail/refund, gửi payload có eventId đúng.

<a name="w2-n4-ac11"></a>

- [ ] **W2-N4-AC11** — Caller nội bộ không hợp lệ bị từ chối theo service authentication contract.

<a name="w2-n4-ac12"></a>

- [ ] **W2-N4-AC12** — Notification lưu kết quả và xử lý đúng payload/schema của bốn template `verify_email`, `reset_password`, `staff_activation`, `ticket_issued`; kiểm success/error theo API-11.

<a name="w2-n4-ac13"></a>

- [ ] **W2-N4-AC13** — Phương án email qua Free được chạy thử trên inbox demo.

<a name="w2-n4-ac14"></a>

- [ ] **W2-N4-AC14** — Kiểm tra SMTP/Mailpit local nếu cần.

#### Xác thực và test

> Phạm vi / lưu ý: QA-01/02, SEC-07.

<a name="w2-n4-ac15"></a>

- [ ] **W2-N4-AC15** — Shared serviceAuth/HMAC raw body, REST timeout, DB-06 retry recovery.

<a name="w2-n4-ac16"></a>

- [ ] **W2-N4-AC16** — Signature/schema unit, API success/fail/refund/notification, key/payload trùng và sai.

#### Retry và event

<a name="w2-n4-ac17"></a>

- [ ] **W2-N4-AC17** — Lease có thời hạn lớn hơn timeout gọi REST/provider theo DB-06.

<a name="w2-n4-ac18"></a>

- [ ] **W2-N4-AC18** — Event fail hợp lệ, duplicate/stale và refund không tạo trùng, restart recovery.

<a name="w2-n4-ac19"></a>

- [ ] **W2-N4-AC19** — Kích hoạt nhân viên theo contract N1.

#### Notification và đối chiếu tích hợp

<a name="w2-n4-ac20"></a>

- [ ] **W2-N4-AC20** — Notification xử lý đủ bốn template verify_email/reset_password/staff_activation/ticket_issued trong stack tích hợp.

<a name="w2-n4-ac21"></a>

- [ ] **W2-N4-AC21** — Webhook xác minh đúng body đã ký, chứng thực caller và dedup eventId.

<a name="w2-n4-ac22"></a>

- [ ] **W2-N4-AC22** — Retry thử lại cùng event, tổng tiền và ID nhất quán.

<a name="w2-n4-ac23"></a>

- [ ] **W2-N4-AC23** — Inbox demo nhận đúng người, đúng QR, không gửi hai email trong ca event lặp.

<a name="w2-n4-ac24"></a>

- [ ] **W2-N4-AC24** — Email kích hoạt nhân viên, verify/reset/ticket, không gửi mật khẩu thật.

#### Shared schema và outbox

<a name="w2-n4-ac25"></a>

- [ ] **W2-N4-AC25** — N4 tự viết shared Zod/schema/route metadata Payment/Refunds/Webhooks/Notification và unit validation; N1 generator tổng hợp, N5 CI.

<a name="w2-n4-ac26"></a>

- [ ] **W2-N4-AC26** — N4 validate outbox/delivery/notification jobs theo schema/idempotency/lease/retry, test lỗi cấu hình và không gửi trùng; N5 env/CI.

<a name="w2-n5"></a>

## N5 · CI, môi trường test và khung E2E

- **Task ID:** `W2-N5`
- **Nhánh:** `chore/ci-and-e2e`
- **Review:** N1 hoặc N2.

- **Task tuần 2:** N5 setup Supabase Free, env/secret, DB test, Docker Compose, CI/CD chung, Playwright framework/shared fixtures; độc quyền gen/chỉnh sửa/tích hợp frontend, ghép tool từ N1/N2/N3/N4 vào CI.
- **Màn hình gen UI Tuần 2:** đăng ký, đăng nhập, xác thực email, quên/đặt lại mật khẩu, hồ sơ; danh sách/chi tiết phim và chọn suất (hoàn thiện màn mẫu); chọn/đổi ghế SeatMap, giữ ghế/countdown, chọn combo, checkout Guest/Customer; trạng thái thanh toán, tra cứu đơn bằng mã, vé QR/xem lại vé; Admin danh sách/tạo/kích hoạt Staff/Manager; Staff quét QR hoặc nhập mã check-in.
- **Tiêu chí UI:** mỗi màn ghi route/component, thể hiện loading/error/empty/409/responsive; chạy mock/fixture theo contract, chưa nghiệm thu là API thật. Màn CRUD quản trị suất/rạp/phòng/giá, danh sách khán giả và dashboard doanh thu hoàn thiện trong Tuần 3; Tuần 2 có thể chuẩn bị skeleton UI quản trị nếu kịp, không bắt buộc.

### File giao việc

- `.github/workflows/verify.yml` — tích hợp công cụ N1/N2/N3/N4 vào CI; N5 làm Lighthouse/CSR-SSR/bundle
- `.github/workflows/verify.yml`
- `docker-compose.yml`
- `README.md`
- `tests/e2e/` — Playwright framework/config/shared fixtures/helpers, smoke skeleton
- `apps/web/src/api/client.js`

### API hoặc màn hình

- Kiểm tra ba /health và schema/seed;
- dựng Playwright shared framework/fixtures/smoke; N1/N2/N4 viết nghiệp vụ, N5 viết Customer và tổng hợp E2E.
- Kiểm tra SPA do AI sinh gọi mock và Core ở các trang đã có.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W2-N5](../ac-evidence.md#w2-n5-evidence)

#### Bàn giao công cụ và đo web

<a name="w2-n5-ac01"></a>

- [ ] **W2-N5-AC01** — PR cập nhật mã task/AC, link test và trạng thái thực tế trong ma trận.

#### Tích hợp CI, mock và môi trường

> Phạm vi / lưu ý: Không coi mock là bằng chứng nghiệp vụ.

<a name="w2-n5-ac02"></a>

- [ ] **W2-N5-AC02** — Mock PATCH/CORS khớp spec.

<a name="w2-n5-ac03"></a>

- [ ] **W2-N5-AC03** — UUID trong mock fixture đúng schema và nhất quán giữa các response liên quan.

<a name="w2-n5-ac04"></a>

- [ ] **W2-N5-AC04** — Seed demo phát credential bằng helper N3, hash/version khớp contract.

<a name="w2-n5-ac05"></a>

- [ ] **W2-N5-AC05** — Không secret trong log/FE/DB plaintext.

<a name="w2-n5-ac06"></a>

- [ ] **W2-N5-AC06** — Smoke test trên Compose/DB riêng.

#### Clone sạch và CI

<a name="w2-n5-ac07"></a>

- [ ] **W2-N5-AC07** — Từ clone sạch, npm ci, test backend, build frontend chạy được.

<a name="w2-n5-ac08"></a>

- [ ] **W2-N5-AC08** — Test dùng DB riêng, không ghi vào DB cloud/demo thật.

<a name="w2-n5-ac09"></a>

- [ ] **W2-N5-AC09** — CI có log ca lỗi và hướng dẫn chạy lại.

<a name="w2-n5-ac10"></a>

- [ ] **W2-N5-AC10** — Các file cấu hình không chứa thông tin truy cập thật.

<a name="w2-n5-ac11"></a>

- [ ] **W2-N5-AC11** — Không mở mail sandbox công khai.

#### Stack FE và test framework

<a name="w2-n5-ac12"></a>

- [ ] **W2-N5-AC12** — Tailwind4/shadcn, Query5, RHF/resolver/Zod4, Recharts, nâng React Router 8.x (lockfile, Node/React tương thích, smoke Data Router), lazy route, provider/reducer skeleton.

<a name="w2-n5-ac13"></a>

- [ ] **W2-N5-AC13** — Form/query/UI mẫu.

<a name="w2-n5-ac14"></a>

- [ ] **W2-N5-AC14** — N5 thiết lập Vitest/Supertest/RTL/Playwright, Compose/DB test và shared fixtures/helpers; N1/N2/N4 viết E2E nghiệp vụ, N5 viết Customer E2E và chạy tổng hợp.

#### Compose và vận hành

<a name="w2-n5-ac15"></a>

- [ ] **W2-N5-AC15** — Dockerfile và full-stack Compose chạy SPA, 3 Express service Node/ES modules và PostgreSQL, tự migrate/seed theo service; 3 health trả 200. CI test/build/npm audit; request ID, compression, rate-limit và README theo TECH-07/11.

#### Mốc UI T2 (mock/fixture)

> Phạm vi / lưu ý: Không yêu cầu luồng tạo→email kích hoạt→login hoặc check-in thật ở T2. Cùng component chuyển sang Core thật tại W3-N5.

<a name="w2-n5-ac16"></a>

- [ ] **W2-N5-AC16** — Form Admin tạo Staff/Manager chạy với OpenAPI mock/fixture.

<a name="w2-n5-ac17"></a>

- [ ] **W2-N5-AC17** — Form tự kích hoạt chạy với OpenAPI mock/fixture.

<a name="w2-n5-ac18"></a>

- [ ] **W2-N5-AC18** — Màn hình Staff check-in chạy với OpenAPI mock/fixture.

<a name="w2-n5-ac19"></a>

- [ ] **W2-N5-AC19** — Kiểm thử giao diện mock/fixture: form và các màn có validation, loading, empty, success/error và lỗi 409, không dùng mock thay E2E API thật.

<a name="w2-n5-ac20"></a>

- [ ] **W2-N5-AC20** — Camera trên HTTPS hoặc localhost secure context chỉ xin quyền khi Staff mở chức năng quét.

<a name="w2-n5-ac21"></a>

- [ ] **W2-N5-AC21** — Khi cấp quyền camera, màn Staff nhận video để đọc QR fixture.

<a name="w2-n5-ac22"></a>

- [ ] **W2-N5-AC22** — Khi người dùng từ chối quyền camera, UI hiển thị lỗi và cho nhập mã thủ công.

<a name="w2-n5-ac23"></a>

- [ ] **W2-N5-AC23** — Khi thiếu thiết bị camera, UI cho nhập mã thủ công thay thế.

<a name="w2-n5-ac24"></a>

- [ ] **W2-N5-AC24** — Camera dừng stream khi đóng chức năng hoặc rời màn.

<a name="w2-n5-ac25"></a>

- [ ] **W2-N5-AC25** — Có thể dùng fake camera/ảnh QR fixture cho test UI.

<a name="w2-n5-ac26"></a>

- [ ] **W2-N5-AC26** — Cả **quét QR** và **nhập mã thủ công** đều tạo request check-in đúng DTO, nhận/hiển thị response từ OpenAPI mock/fixture.

<a name="w2-n5-ac27"></a>

- [ ] **W2-N5-AC27** — Lưu test hoặc screenshot với mock được ghi rõ.

#### SeatMap và tương tác giao diện

<a name="w2-n5-ac28"></a>

- [ ] **W2-N5-AC28** — Giữ ghế lỗi 409 phản hồi được.

<a name="w2-n5-ac29"></a>

- [ ] **W2-N5-AC29** — Với booking tổng 0, UI nhận confirmed/paymentRequired=false và bỏ qua màn payment.

<a name="w2-n5-ac30"></a>

- [ ] **W2-N5-AC30** — UI hủy pending thành công, hiển thị kết quả và đồng bộ ghế đã nhả.

<a name="w2-n5-ac31"></a>

- [ ] **W2-N5-AC31** — UI hủy booking free đủ điều kiện thành công, đồng bộ ghế đã nhả.

<a name="w2-n5-ac32"></a>

- [ ] **W2-N5-AC32** — UI hiển thị lại QR của vé valid thuộc booking confirmed cho người có quyền.

<a name="w2-n5-ac33"></a>

- [ ] **W2-N5-AC33** — SeatMap polling 3 giây khi chọn ghế, dừng timer/polling khi rời màn, có test cleanup.

<a name="w2-n5-ac34"></a>

- [ ] **W2-N5-AC34** — UI không cho chọn quá 8 vị trí ghế trong một hold.

<a name="w2-n5-ac35"></a>

- [ ] **W2-N5-AC35** — UI phản ánh lỗi ghế lẻ mới giữa segment; không chặn ghế sát mép vì quy tắc ghế lẻ.

<a name="w2-n5-ac36"></a>

- [ ] **W2-N5-AC36** — Đổi ghế atomic thành công không reset countdown TTL.

<a name="w2-n5-ac37"></a>

- [ ] **W2-N5-AC37** — Lỗi đổi giữ nguyên lựa chọn cũ đã được server xác nhận.

#### Công cụ tích hợp CI và đo web

<a name="w2-n5-ac38"></a>

- [ ] **W2-N5-AC38** — N5 tích hợp generator/Redocly/drift N1, schema/test N1–N4, script API N2, keyring N3 và outbox validation các owner vào CI/CD chung; không viết logic công cụ/module.

<a name="w2-n5-ac39"></a>

- [ ] **W2-N5-AC39** — N5 chuẩn bị và chạy thử công cụ Lighthouse, CSR/SSR và bundle gzip trên production build Tuần 2 để đo baseline/final web Tuần 3; không viết script API N2.

## Điều kiện chốt tuần

- Project Supabase Free được tạo, schema/role và migration/seed chạy lại được, DB test tách biệt.
- Auth/Users, catalog/showtimes, hold/booking/QR, Payment/Notification hoạt động trên DB test, gateway/email mock và fixture phù hợp contract.
- N5 bàn giao các route và màn hình đã gen UI ở Tuần 2, gồm Admin tạo nhân viên và Staff check-in camera/nhập mã; xử lý loading/error/409.
- CI/test/build chạy từ clone sạch; mock chưa thay thế kiểm thử API thật.
- AC và minh chứng cập nhật theo PR, không giao sản phẩm báo cáo PDF hoặc video demo.
