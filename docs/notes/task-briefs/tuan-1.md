# Phiếu giao việc Tuần 1 · Cinema Ticket Booking System

**Thời lượng 4 giờ/người, tổng 20 giờ-người.**

### Phạm vi và quy ước

- Mốc Tuần 1 chỉ là chốt contract/mock, thiết kế README, fixture mẫu và smoke starter để Tuần 2 triển khai song song.
- Không yêu cầu implementation module mới, migration đích, shared Zod/generator/Redocly, HMAC/outbox helper hay seed credential thật.
- Trong các bảng dưới đây, “hoàn thành endpoint” nghĩa là có định nghĩa OpenAPI, ví dụ thành công/lỗi và gọi được qua mock.
- Các API đọc danh mục đã có trong starter cần được kiểm tra trên Core với seed.
- Frontend do AI sinh.
- N5 nghiệm thu màn hình mẫu và đường gọi API.

- Các đường dẫn tính từ gốc repo, dùng `cinema-deploy-ready.zip` làm mốc.
- Baseline ban đầu chưa có `.github/workflows/verify.yml`; PR #2 đã bổ sung workflow.
- N5 tạo CI smoke starter, T2 mới mở rộng generator/Redocly và test framework.
- Có SQL tại `database/` và hai trang React.
- Các README mới nằm trong cây module của Phần 3.
- SQL hiện tại chỉ là starter dùng cho smoke T1; Database Contract là nguồn chuẩn schema đích. Baseline DDL/entrypoint seed do N2 thực hiện T2, mỗi owner cung cấp seed module, N5 chạy môi trường.
- Các endpoint bên dưới viết tương đối với `/api/v1`.

Theo dõi [ma trận truy vết](../requirement-traceability.md) và [bảng kết quả theo AC](../ac-evidence.md). Mỗi checkbox có AC ID cố định; PR ghi AC ID → mã yêu cầu → test/minh chứng → kết quả. Chỉ tick khi chính AC đạt. Không đánh số lại khi sửa câu hoặc di chuyển; AC mới dùng số chưa cấp, không tái sử dụng mã đã bỏ.

### Nguồn contract

- [Database Contract](../../design/database-contract.md)
- [Core OpenAPI](../../../contracts/openapi.core.json)
- [Payment OpenAPI](../../../contracts/openapi.payment.json)
- [Notification OpenAPI](../../../contracts/openapi.notification.json)
- [tiêu chí nghiệm thu chung](../../design/yeu-cau-bat-buoc-va-nghiem-thu.md)

Cơ chế credential HMAC khóa cố định và email action outbox được quy định tại Database Contract mục 3.2.

<a name="w1-n1"></a>

## N1 · Tài khoản và phân quyền

- **Task ID:** `W1-N1`
- **Nhánh:** `docs/auth-contract`
- **Review:** N3 cho quyền sở hữu đơn, N4 cho payload email.

### File giao việc

- `services/api/README.md` — N1 tổng hợp, N2/N3 review
  - Bốn mục chức năng Core, endpoint (link OpenAPI), bảng dữ liệu sở hữu, cách kiểm thử.
  - T1 ghi lệnh smoke/mock đã có và lệnh test đích là kế hoạch;
  - T2 cập nhật lệnh chạy thật.

- `services/api/src/modules/auth/README.md` — tạo
  - Ma trận Guest, Customer, Staff, Manager, Admin theo hành động và phạm vi.
  - Ghi rõ Guest là ngữ cảnh truy cập, bốn vai trò còn lại là tài khoản.
  - Mô tả vòng đời access token, refresh cookie và đăng xuất.

- `services/api/src/modules/users/README.md` — tạo
  - Bảng trường được đọc/sửa trên hồ sơ và trường dành cho quản trị, như vai trò, rạp và trạng thái tài khoản.

- `contracts/openapi.core.json` — review Auth/Users theo OpenAPI
  - Chốt input, output, quyền, mã lỗi và ví dụ cho các path bên dưới.
  - Bổ sung mẫu `401` cho login sai nếu còn thiếu và mô tả header `Set-Cookie` cho login, refresh, logout.

- `database/seed.sql` — đối chiếu khối `users`
  - Xác nhận có tài khoản admin/customer và staff/manager theo rạp.
  - Chỉ sửa phần này nếu phát hiện thiếu dữ liệu cần cho ma trận.

### API cần xong ở mức hợp đồng/mock

- `POST /auth/register`, `POST /auth/email-verifications`, `POST /auth/email-verification-requests`.
- `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`.
- `POST /auth/password-reset-requests`, `POST /auth/password-resets`.
- `GET /me`, `PUT /me`, `POST /admin/users`, `GET /admin/users`, `PUT /admin/users/{userId}/access`, `PUT /me/password`, `PUT /admin/users/{userId}/password`.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W1-N1](../ac-evidence.md#w1-n1-evidence)

#### README và bàn giao

<a name="w1-n1-ac01"></a>

- [ ] **W1-N1-AC01** — Core README đủ bốn mục và module Auth/Users có README.

<a name="w1-n1-ac02"></a>

- [ ] **W1-N1-AC02** — Thống nhất các mục của N2/N3, phân biệt lệnh chạy hiện có và test dự kiến.

#### Tạo tài khoản vận hành trực tiếp

> Phạm vi / lưu ý: Chỉ contract/mock, test thật T2.

<a name="w1-n1-ac03"></a>

- [ ] **W1-N1-AC03** — POST /admin/users tạo Staff/Manager active trực tiếp với password ban đầu; PUT /me/password và PUT /admin/users/{userId}/password có request/response và mẫu lỗi theo OpenAPI.

<a name="w1-n1-ac04"></a>

- [ ] **W1-N1-AC04** — Customer verify token 24h, dùng một lần; Staff/Manager không cần token/email kích hoạt, không tự gán verified.

<a name="w1-n1-ac05"></a>

- [ ] **W1-N1-AC05** — Mô tả cấm chuyển Customer thành vận hành.

#### Ma trận quyền và lỗi

<a name="w1-n1-ac06"></a>

- [ ] **W1-N1-AC06** — Ma trận có ca Guest xem danh mục, Customer đọc đơn của mình, Staff soát vé đúng rạp, Manager bị từ chối ở rạp khác, Admin quản lý tài khoản.

<a name="w1-n1-ac07"></a>

- [ ] **W1-N1-AC07** — Ghi rõ ranh giới giữa thiếu/sai xác thực `401`, thiếu quyền `403` và trường hợp trả `404` để che sự tồn tại của đơn, thống nhất với N3.

#### Phiên đăng nhập

<a name="w1-n1-ac08"></a>

- [ ] **W1-N1-AC08** — Contract nêu access token 15 phút, refresh được xoay vòng và thu hồi khi logout, cách xử lý token dùng lại, thuộc tính của cookie trên cloud và kiểm tra Origin ở route dùng cookie.

<a name="w1-n1-ac09"></a>

- [ ] **W1-N1-AC09** — Ví dụ response loại bỏ mật khẩu, hash và refresh token khỏi JSON.

#### Smoke mock Auth

<a name="w1-n1-ac10"></a>

- [ ] **W1-N1-AC10** — Chạy `npm run mock`, gọi `POST /api/v1/auth/login` và cùng URL với `?__status=401`.

<a name="w1-n1-ac11"></a>

- [ ] **W1-N1-AC11** — Kiểm tra mã HTTP, envelope và header cookie ở mẫu thành công.

<a name="w1-n1-ac12"></a>

- [ ] **W1-N1-AC12** — Có mẫu payload xác thực email/đặt lại mật khẩu đã đối chiếu với N4.

#### Phân quyền và use case

<a name="w1-n1-ac13"></a>

- [ ] **W1-N1-AC13** — Ma trận quyền phân biệt Guest/Customer với tài khoản vận hành.

<a name="w1-n1-ac14"></a>

- [ ] **W1-N1-AC14** — Staff chỉ GET suất đúng rạp.

<a name="w1-n1-ac15"></a>

- [ ] **W1-N1-AC15** — Admin hỗ trợ hủy theo cùng policy.

<a name="w1-n1-ac16"></a>

- [ ] **W1-N1-AC16** — Có user story/use case, 401 login, 403/404, DTO an toàn và SEC-01..03/05.

#### Chính sách mật khẩu và token

> Phạm vi / lưu ý: API-05/10, DB-09.

<a name="w1-n1-ac17"></a>

- [ ] **W1-N1-AC17** — Contract Auth mô tả password tối thiểu 8 ký tự, verify 24h, reset 30 phút, refresh 7 ngày, revoke khi reset/lock.

<a name="w1-n1-ac18"></a>

- [ ] **W1-N1-AC18** — Admin trực tiếp tạo Staff/Manager active đúng rạp với password ban đầu bcrypt; login/refresh được khi emailVerified=false; disabled/locked từ chối. Không activation token/link/email; không gửi password. Tự đổi mật khẩu hoặc Admin reset Staff/Manager thu hồi phiên theo contract.

<a name="w1-n1-ac19"></a>

- [ ] **W1-N1-AC19** — Thống nhất với N4 ba template verify_email/reset_password/ticket_issued; không staff_activation.

<a name="w1-n2"></a>

## N2 · Phim, cụm rạp, lịch chiếu và giá

- **Task ID:** `W1-N2`
- **Nhánh:** `feat/catalog-fixture` (PR #4)
- **Review:** N3 cho sơ đồ ghế và giá, N5 cho màn hình duyệt phim.

### File giao việc

- `services/api/src/modules/catalog/README.md` — tạo
  - ERD và bảng bàn giao ID phim/rạp/phòng/ghế/giá/combo.
  - Ghi quy ước URL trailer, giá VND và cách lọc suất theo ngày/giờ Việt Nam.

- `services/api/src/modules/reporting/README.md` — tạo
  - Chức năng, API báo cáo, bảng dữ liệu và ca đối soát/test dự kiến.

- `services/api/src/modules/showtimes/README.md` — tạo
  - Vòng đời `draft → on_sale → started → completed`, quy tắc trùng phòng, cách sinh kho ghế khi mở bán và quan hệ với giá.

- `contracts/openapi.core.json` — review Catalog và Operations Showtimes theo OpenAPI
  - Đối chiếu 9 API đọc đang chạy với dữ liệu thật.
  - Chốt ví dụ ở các API quản trị liên quan đến phim, rạp, phòng, ghế, giá và combo.
  - Chia sẻ hợp đồng `GET /showtimes/{showtimeId}/seats` với N3.

- `database/seed.sql` — đối chiếu hoặc sửa khối danh mục/lịch chiếu
  - Xác nhận có một suất `on_sale` trong tương lai, ghế còn chọn được, bảng giá đúng định dạng/loại ghế và ít nhất một combo cùng rạp.
  - Giữ ID đã được các khối booking/payment tham chiếu.

- `services/api/src/modules/catalog/routes.js`, `services/api/src/modules/catalog/repository.js` — đối chiếu starter
  - Smoke 9 API đọc hiện có;
  - ghi sai lệch contract vào task T2, chỉ sửa lỗi nhỏ cản trở smoke nếu cần.
  - Không đòi hoàn thiện API mới.

### API cần xong

- Chạy với seed local: `GET /movies`, `GET /movies/suggestions`, `GET /movies/{movieId}`, `GET /genres`, `GET /cinemas`, `GET /cinemas/{cinemaId}/combos`, `GET /showtimes`, `GET /showtimes/{showtimeId}`, `GET /showtimes/{showtimeId}/seats`.
- Chốt đặc tả/mock vận hành: `GET|POST /operations/showtimes`, `PUT|DELETE /operations/showtimes/{showtimeId}`, `PUT /operations/showtimes/{showtimeId}/status`.
- Xác nhận mẫu CRUD trong OpenAPI cho `/admin/cinemas`, `/admin/auditoriums`, `/admin/seats`, `/admin/genres`, `/admin/movies`, `/admin/price-rules`, `/admin/combos` và các path `/{id}` tương ứng. Ưu tiên cập nhật ví dụ tạo/sửa phim có `trailerUrl` nếu cần.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W1-N2](../ac-evidence.md#w1-n2-evidence)

#### Kế hoạch đo hiệu năng

> Phạm vi / lưu ý: Chưa đo nghiệm thu hoặc viết benchmark ở T1.

<a name="w1-n2-ac01"></a>

- [ ] **W1-N2-AC01** — Chốt manifest/URL/fixture đo danh sách và kế hoạch EXPLAIN theo runbook hiệu năng.

#### Database và DTO báo cáo

<a name="w1-n2-ac02"></a>

- [ ] **W1-N2-AC02** — Database Contract xác định segment_no, occupied_until, snapshot.

<a name="w1-n2-ac03"></a>

- [ ] **W1-N2-AC03** — Contract giá cho phép giá 0 VND; ví dụ request/response không loại giá 0.

<a name="w1-n2-ac04"></a>

- [ ] **W1-N2-AC04** — Report DTO groupKey/label/movieId/cinemaId/date, totals toàn bộ bộ lọc.

#### Fixture và bàn giao dữ liệu

<a name="w1-n2-ac05"></a>

- [ ] **W1-N2-AC05** — Với DB seed, từ một phim lấy được suất `on_sale`, đúng phòng/rạp, danh sách ghế có giá và combo cùng rạp.

<a name="w1-n2-ac06"></a>

- [ ] **W1-N2-AC06** — Ghi lại ID tìm được và các lệnh gọi trong PR để N3 chạy lại.

#### Trailer

<a name="w1-n2-ac07"></a>

- [ ] **W1-N2-AC07** — Ví dụ phim có URL trailer hợp lệ về định dạng, và phim không có trailer trả `trailerUrl: null`.

<a name="w1-n2-ac08"></a>

- [ ] **W1-N2-AC08** — Mẫu POST/PUT và cách xóa trailer khớp hợp đồng hiện tại.

#### README và response mẫu

<a name="w1-n2-ac09"></a>

- [ ] **W1-N2-AC09** — README nêu rõ giờ lọc suất theo `Asia/Ho_Chi_Minh`, mã lỗi khi lịch chồng lấn và cách phản ánh trạng thái ghế.

<a name="w1-n2-ac10"></a>

- [ ] **W1-N2-AC10** — Kèm một response suất mở bán và một response ghế làm bằng chứng.

#### ERD và lịch chiếu

<a name="w1-n2-ac11"></a>

- [ ] **W1-N2-AC11** — ERD/contract DB-01/03/04/07/08 thể hiện snapshot kho, khoảng dọn phòng 15 phút (đúng biên hợp lệ, sớm hơn xung đột), draft-only sửa/xóa, không hủy suất đã mở bán và chặn layout ảnh hưởng suất chưa kết thúc.

#### Báo cáo và bàn giao FE

> Phạm vi / lưu ý: API-01/08/09.

<a name="w1-n2-ac12"></a>

- [ ] **W1-N2-AC12** — Report theo ngày chiếu VN, ròng tổng/tách vé-combo, issued/void/active và occupancy snapshot, một groupBy movie/cinema/day (default day), totals trước pagination.

<a name="w1-n2-ac13"></a>

- [ ] **W1-N2-AC13** — Filter/timezone/error examples.

<a name="w1-n2-ac14"></a>

- [ ] **W1-N2-AC14** — N5 nhận hợp đồng autocomplete, filter và biểu đồ.

<a name="w1-n3"></a>

## N3 · Giữ ghế, đơn đặt vé và soát vé

- **Task ID:** `W1-N3`
- **Nhánh:** `docs/booking-contract`
- **Review:** N2 cho tồn ghế, N4 cho trạng thái thanh toán, N1 cho quyền.

### File giao việc

- `services/api/src/modules/booking/README.md` — tạo
  - Sơ đồ quan hệ giữa kho ghế, phiên giữ và đơn.
  - Bảng trạng thái, quyền khách đăng nhập/khách vãng lai, quy tắc giữ/đổi/nhả ghế, hết hạn và hủy theo thiết kế.
  - Nêu trường dữ liệu chốt giá và nhóm thao tác cùng transaction.

- `services/api/src/modules/tickets/README.md` — tạo
  - Điều kiện phát hành vé, quan hệ đơn–ghế–vé, ca QR hợp lệ, đã dùng, vô hiệu hoặc sai rạp.

- `contracts/openapi.core.json` — review Booking/Tickets theo OpenAPI
  - Hoàn thiện request/response và status cho các path bên dưới.
  - Ghi cách dùng `Idempotency-Key`, `X-Hold-Token`, `X-Booking-Code` theo route và quyền.
  - Đối chiếu đầu vào chọn ghế với N2.

- `database/001_init_schema.sql`, `database/seed.sql` — đối chiếu
  - Kiểm tra ràng buộc khóa ghép suất/ghế và mẫu đơn/vé.
  - Nếu cần chỉnh schema hoặc seed để chốt hợp đồng, phối hợp N2 và N5 trước khi sửa phần liên quan.

### API cần xong ở mức hợp đồng/mock

- `POST /showtimes/{showtimeId}/holds`, `PATCH /holds/{holdId}`, `DELETE /holds/{holdId}`.
- `POST /bookings`, `POST /bookings/lookup`, `GET /me/bookings`, `GET /bookings/{bookingId}`.
- `POST /bookings/{bookingId}/payments`, `POST /bookings/{bookingId}/payments/{paymentId}/simulations`, `POST /bookings/{bookingId}/cancellations`.
- `POST /ticket-check-ins`, `GET /operations/showtimes/{showtimeId}/attendees`, `GET /operations/bookings`, `GET /operations/bookings/{bookingId}`, `POST /operations/bookings/{bookingId}/cancellations`.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W1-N3](../ac-evidence.md#w1-n3-evidence)

#### Fixture ghế và README

<a name="w1-n3-ac01"></a>

- [ ] **W1-N3-AC01** — Chốt fixture ghế và URL đo với N2, trường manifest showtimeId, cách đo warm/cold.

<a name="w1-n3-ac02"></a>

- [ ] **W1-N3-AC02** — Module Booking/Tickets có README bốn mục, chưa yêu cầu số đo.

#### Contract và credential

> Phạm vi / lưu ý: Chưa yêu cầu cài helper, migration, seed credential hay chạy ca nghiệp vụ thật.

<a name="w1-n3-ac03"></a>

- [ ] **W1-N3-AC03** — OpenAPI mô tả X-Guest-Session, Idempotency-Key, expectedVersion/holdVersion, paymentRequired, DTO QR.

<a name="w1-n3-ac04"></a>

- [ ] **W1-N3-AC04** — README mô tả interface helper HMAC theo Database Contract 3.2, dữ liệu hash và các ca test dự kiến (purpose separation, restart/replay, sai mã, ghế lẻ, miễn phí, cancel pending, QR).

#### Chuỗi ví dụ nghiệp vụ

<a name="w1-n3-ac05"></a>

- [ ] **W1-N3-AC05** — Có bộ ví dụ nối từ ghế của suất mẫu qua hold, booking, payment và ticket.

<a name="w1-n3-ac06"></a>

- [ ] **W1-N3-AC06** — Ví dụ giá là giá chốt phía Core.

<a name="w1-n3-ac07"></a>

- [ ] **W1-N3-AC07** — Đối chiếu cả khách đăng nhập và guest, gồm cách chứng minh quyền trên hold/booking.

#### Tình huống bắt buộc

<a name="w1-n3-ac08"></a>

- [ ] **W1-N3-AC08** — Mô tả bốn tình huống bắt buộc: hai yêu cầu tranh một ghế thì chỉ một thành công và yêu cầu còn lại `409`.

<a name="w1-n3-ac09"></a>

- [ ] **W1-N3-AC09** — Hold hết hạn thì giải phóng.

<a name="w1-n3-ac10"></a>

- [ ] **W1-N3-AC10** — Thanh toán đến muộn sau khi mất ghế thì đưa vào xử lý hoàn tiền và không phát vé.

<a name="w1-n3-ac11"></a>

- [ ] **W1-N3-AC11** — QR hợp lệ chỉ được soát một lần.

#### Smoke mock

<a name="w1-n3-ac12"></a>

- [ ] **W1-N3-AC12** — Mock giữ ghế trả `201` và với `?__status=409` trả lỗi đặc tả.

<a name="w1-n3-ac13"></a>

- [ ] **W1-N3-AC13** — PR kèm thêm ví dụ lỗi tra cứu hoặc soát vé.

<a name="w1-n3-ac14"></a>

- [ ] **W1-N3-AC14** — Ghi rõ các ca đồng thời và vòng đời thật cần test tích hợp khi module được triển khai.

#### Giữ và đổi ghế

<a name="w1-n3-ac15"></a>

- [ ] **W1-N3-AC15** — ERD/contract DB-02/05 và API-02/03/05/06/07 mô tả chống trùng theo ID nghiệp vụ, chỉ hold và Notification có Idempotency-Key, không snapshot/retention 7 ngày.

<a name="w1-n3-ac16"></a>

- [ ] **W1-N3-AC16** — Contract hold quy định tối đa 8 vị trí ghế; ví dụ vượt giới hạn bị từ chối.

<a name="w1-n3-ac17"></a>

- [ ] **W1-N3-AC17** — Mô tả không tạo ghế lẻ mới ở giữa hai ghế không khả dụng cùng segment, không chặn mép.

<a name="w1-n3-ac18"></a>

- [ ] **W1-N3-AC18** — Contract quy định TTL hold 5 phút, không gia hạn khi đổi.

<a name="w1-n3-ac19"></a>

- [ ] **W1-N3-AC19** — PATCH expectedVersion, booking holdVersion, đổi ghế atomic chỉ trước booking, giữ TTL, rollback giữ ghế cũ còn hiệu lực.

<a name="w1-n3-ac20"></a>

- [ ] **W1-N3-AC20** — Mock PATCH có 200, 409, 404 và 422.

<a name="w1-n3-ac21"></a>

- [ ] **W1-N3-AC21** — Mô tả ca đua đổi/giữ/tạo đơn/nhả ghế.

#### Giá, thanh toán, hủy và soát vé

<a name="w1-n3-ac22"></a>

- [ ] **W1-N3-AC22** — Chốt giá tại booking, giá 0 hợp lệ.

<a name="w1-n3-ac23"></a>

- [ ] **W1-N3-AC23** — Mô tả booking tổng0 confirm/QR/outbox không Payment.

<a name="w1-n3-ac24"></a>

- [ ] **W1-N3-AC24** — Mô tả contact bắt buộc.

<a name="w1-n3-ac25"></a>

- [ ] **W1-N3-AC25** — Mô tả combo không quản tồn kho/không cap nghiệp vụ.

<a name="w1-n3-ac26"></a>

- [ ] **W1-N3-AC26** — Contract mô tả payment.failed hợp lệ làm booking chuyển payment_failed và nhả ghế.

<a name="w1-n3-ac27"></a>

- [ ] **W1-N3-AC27** — Contract mô tả hủy booking pending thành công và nhả ghế ngay.

<a name="w1-n3-ac28"></a>

- [ ] **W1-N3-AC28** — Mô tả hủy confirmed toàn đơn >=120 phút.

<a name="w1-n3-ac29"></a>

- [ ] **W1-N3-AC29** — Mô tả hủy free hợp lệ nhả ngay.

<a name="w1-n3-ac30"></a>

- [ ] **W1-N3-AC30** — Mô tả paid refund đủ combo.

<a name="w1-n3-ac31"></a>

- [ ] **W1-N3-AC31** — Mô tả Admin hỗ trợ hủy cùng policy.

<a name="w1-n3-ac32"></a>

- [ ] **W1-N3-AC32** — Contract mô tả cửa sổ check-in ±30 phút, trước endsAt; nhập/dán qrToken qua biểu mẫu gọi API soát vé, không camera.

<a name="w1-n3-ac33"></a>

- [ ] **W1-N3-AC33** — Mapping FR/BR→test, ví dụ success/error và quyền.

<a name="w1-n4"></a>

## N4 · Hợp đồng Payment, webhook và Notification

- **Task ID:** `W1-N4`
- **Nhánh:** `feat/payment-notification` (PR #12)
- **Review:** N3 cho payment/refund, N1 cho email xác thực.

### File giao việc

- `contracts/openapi.payment.json` — sửa
  - Chốt tạo giao dịch, kết quả giả lập, hoàn tiền;
  - dedup theo attemptRef/bookingRef và refundRef/paymentId, không yêu cầu Idempotency-Key; mã trạng thái và ví dụ.

- `contracts/openapi.notification.json` — sửa
  - Chốt enqueue và payload cho `verify_email`, `reset_password` và `ticket_issued` dùng email/QR fixture.

- `contracts/openapi.core.json` — sửa riêng `POST /internal/payment-events`
  - Đặc tả event và header chữ ký/timestamp, phạm vi xác thực máy với máy và phản hồi khi đã xử lý event.

- `services/payment/README.md`, `services/notification/README.md` — tạo
  - Mỗi service đủ chức năng, endpoint, bảng dữ liệu, cách kiểm thử;
  - phân biệt smoke hiện có với test dự kiến T2.

- `services/payment/src/modules/payments/README.md`, `services/payment/src/modules/refunds/README.md` — tạo
  - Mô tả chức năng, endpoint, bảng, cách test theo contract/mock.

- `services/payment/src/modules/webhooks/README.md` — tạo
  - Bảng `bookingId/bookingRef → paymentId → eventId`, trạng thái, cách gửi lại và quy tắc xử lý event trùng.

- `services/notification/src/modules/jobs/README.md` — tạo
  - Mapping template với dữ liệu bắt buộc, khóa chống enqueue trùng và mẫu email để N1/N3 review.

### API cần xong ở mức hợp đồng/mock

- **Payment** — `POST /internal/payments`, `POST /internal/payments/{paymentId}/simulations`, `POST /internal/payments/{paymentId}/refunds`.
- **Core** — `POST /internal/payment-events`.
- **Notification** — `POST /internal/notifications`.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W1-N4](../ac-evidence.md#w1-n4-evidence)

#### README dịch vụ

<a name="w1-n4-ac01"></a>

- [ ] **W1-N4-AC01** — Hai README service và README Payments/Refunds/Webhooks/Jobs đủ bốn mục, test dự kiến gắn mã API/SEC/QA.

<a name="w1-n4-ac02"></a>

- [ ] **W1-N4-AC02** — N4 review ranh giới SOA với N5.

#### Schema event và template

> Phạm vi / lưu ý: T1 chỉ mock response tĩnh, không đòi worker/refund/email thật.

<a name="w1-n4-ac03"></a>

- [ ] **W1-N4-AC03** — Payload attemptRef/paymentId/refundRef/refundId/occurredAt/reason và 3 template có schema/example.

<a name="w1-n4-ac04"></a>

- [ ] **W1-N4-AC04** — Mô tả refund tự động, mẫu lỗi/mismatch409 và retry cùng refundRef.

#### Ví dụ liên dịch vụ

<a name="w1-n4-ac05"></a>

- [ ] **W1-N4-AC05** — Ví dụ dùng cùng mã đơn và mã payment qua các dịch vụ, thống nhất `amountVnd` và `currency: "VND"`.

<a name="w1-n4-ac06"></a>

- [ ] **W1-N4-AC06** — Có cả `payment.succeeded`, `payment.failed`, `refund.succeeded`, `refund.failed`, kèm điều kiện mỗi event làm thay đổi trạng thái.

#### Idempotency và xác thực

<a name="w1-n4-ac07"></a>

- [ ] **W1-N4-AC07** — Phân biệt ý nghĩa của attemptRef khi tạo giao dịch, refundRef khi hoàn tiền, `Idempotency-Key` khi enqueue Notification và `eventId` khi nhận webhook.

<a name="w1-n4-ac08"></a>

- [ ] **W1-N4-AC08** — Payment/Refund retry cùng identity và dữ liệu bất biến trả DTO hiện tại; Notification cùng UUID outbox và metadata trả 200/202, payload bất biến do Core bảo đảm; webhook dedup eventId/body.

<a name="w1-n4-ac09"></a>

- [ ] **W1-N4-AC09** — Phát lại webhook không tạo thêm vé hay thông báo.

<a name="w1-n4-ac10"></a>

- [ ] **W1-N4-AC10** — Có mô tả header nội bộ, chữ ký trên raw body và thời hạn request theo thiết kế.

#### Smoke ba mock

> Phạm vi / lưu ý: Gửi email thật và xác minh webhook bằng code thuộc mốc triển khai tiếp theo.

<a name="w1-n4-ac11"></a>

- [ ] **W1-N4-AC11** — Gọi mock tạo payment tại cổng `4011`, webhook tại `4010` và enqueue email tại `4012`.

<a name="w1-n4-ac12"></a>

- [ ] **W1-N4-AC12** — Phản hồi mẫu lần lượt `201`, `200`, `200`.

<a name="w1-n4-ac13"></a>

- [ ] **W1-N4-AC13** — Notification trả `202` khi cùng khóa đang xử lý.

<a name="w1-n4-ac14"></a>

- [ ] **W1-N4-AC14** — Bằng chứng PR đính kèm payload thử bằng dữ liệu giả.

#### Projection và retry

<a name="w1-n4-ac15"></a>

- [ ] **W1-N4-AC15** — Chốt DB-03/06, API-04/11 và SEC-07: 4 loại event đủ amount/identity/time.

<a name="w1-n4-ac16"></a>

- [ ] **W1-N4-AC16** — Fail kết thúc đơn; duplicate hợp lệ no-op; late payment full refund; mismatch hoặc paymentId khác đã bind trả 409 không tự refund khoản thừa. Refund failed terminal.

<a name="w1-n4-ac17"></a>

- [ ] **W1-N4-AC17** — Chuẩn hóa processed_payment_events, retry tối đa 3 lần sau lần đầu và worker tuần tự và startup reset processing → pending giữ attempts/identity, không deploy chồng process.

#### Contract Notification

<a name="w1-n4-ac18"></a>

- [ ] **W1-N4-AC18** — Contract Notification gồm verify_email, reset_password, ticket_issued; dedup metadata không credential, không requestHash; polling 202 cùng ID không tính lượt gửi provider.

<a name="w1-n4-ac19"></a>

- [ ] **W1-N4-AC19** — ActionUrl và payload theo OpenAPI, ví dụ và lỗi cho từng operation.

<a name="w1-n5"></a>

## N5 · Nền tảng repo, mock, CI và nghiệm thu UI sinh bởi AI

- **Task ID:** `W1-N5`
- **Nhánh:** `chore/week-1-integration`
- **Review:** một thành viên khác kiểm tra quy trình chạy từ bản clone sạch.

### File giao việc

- `README.md`, `.env.example`, `apps/web/.env.example` — cập nhật khi cần
  - Hướng dẫn hai chế độ mock và DB local.
  - Gắn tài liệu nền, URL/cổng mẫu và lệnh chuyển frontend sang mock.
  - Tách cấu hình trình duyệt khỏi cấu hình backend.

- `docker-compose.yml`, `database/001_init_schema.sql`, `database/seed.sql` — xác nhận lắp ghép
  - Giữ Compose local chỉ chạy PostgreSQL.
  - Kiểm tra thứ tự nạp hai SQL trên volume mới và chỉ điều chỉnh phần cấu hình lắp ghép.

- `scripts/mock.mjs`, `.github/workflows/verify.yml` — cập nhật khi cần
  - Dùng lại mock đọc ba OpenAPI;
  - tạo workflow CI nếu chưa có.
  - Đảm bảo các lệnh ở README thực hiện được.
  - N5 kiểm tra JSON, mẫu phản hồi và smoke qua mock sau khi ghép PR của N1–N4.

- `apps/web/src/app/router.jsx`, `apps/web/src/features/catalog/pages.jsx`, `apps/web/src/api/client.js` — kiểm tra, sửa khi tích hợp cần
  - Dùng hai trang đã có và Axios.
  - N5 chỉ kết nối, kiểm tra và sửa lỗi lắp ghép ở mã do AI tạo.

- `apps/web/vercel.json`, `render.yaml` — đối chiếu
  - Xác nhận đặt đúng chỗ, hướng dẫn biến placeholder phù hợp với README.
  - Mốc này kiểm tra cấu hình và build, việc phát hành cloud ở mốc sau.

### Màn hình và API cần xong

- **Danh sách/tìm phim** `/` gọi `GET /movies`, hiển thị kết quả, trạng thái trống và lỗi. **Chi tiết phim** `/movies/:movieId` gọi `GET /movies/{movieId}` và `GET /showtimes?movieId=…`; thử mở URL trực tiếp và hiển thị nút trailer khi có URL. Mock hiện trả fixture tĩnh. Dùng Core + seed để kiểm tra thật việc tìm/lọc.
- **Khung gọi API** — Mock Core `4010`, Payment `4011`, Notification `4012`; chạy thử `GET /health` từ các dịch vụ local khi Postgres đã sẵn sàng. Đăng nhập, checkout, quản trị và soát vé có contract cho AI ở tuần này.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W1-N5](../ac-evidence.md#w1-n5-evidence)

#### Kế hoạch đo và truy vết

<a name="w1-n5-ac01"></a>

- [ ] **W1-N5-AC01** — Chốt runbook đo API/CSR/SSR với N2/N3/N4 và ma trận truy vết đủ mã.

<a name="w1-n5-ac02"></a>

- [ ] **W1-N5-AC02** — PR/link smoke ghi thực tế, không đánh dấu Done các yêu cầu T2–3.

#### Mock và thiết kế nền tảng

> Phạm vi / lưu ý: Không yêu cầu sinh spec, validate khóa credential hoặc chạy seed helper trong T1.

<a name="w1-n5-ac03"></a>

- [ ] **W1-N5-AC03** — Mock phục vụ ba JSON OpenAPI baseline.

<a name="w1-n5-ac04"></a>

- [ ] **W1-N5-AC04** — PATCH được CORS cho phép, UUID fixture nhất quán, `__status=202` cho paid cancellation.

<a name="w1-n5-ac05"></a>

- [ ] **W1-N5-AC05** — Smoke mẫu success/error.

<a name="w1-n5-ac06"></a>

- [ ] **W1-N5-AC06** — Chốt thiết kế packages/contracts/generator/Redocly, interface HMAC khóa cố định/AES-256-GCM outbox khóa cố định và cách seed đích.

<a name="w1-n5-ac07"></a>

- [ ] **W1-N5-AC07** — Kiểm `.env.example` không chứa bí mật thật.

#### Clone sạch và health

<a name="w1-n5-ac08"></a>

- [ ] **W1-N5-AC08** — Từ clone sạch, hướng dẫn chạy được `npm run mock` và `docker compose up -d --wait` ở hai chế độ.

<a name="w1-n5-ac09"></a>

- [ ] **W1-N5-AC09** — Chế độ Compose dùng URL PostgreSQL localhost, tạo đủ ba schema và nạp được suất mẫu.

<a name="w1-n5-ac10"></a>

- [ ] **W1-N5-AC10** — Kiểm tra ba `/health` trả `200` khi chạy ba tiến trình Express local.

#### CI smoke

<a name="w1-n5-ac11"></a>

- [ ] **W1-N5-AC11** — CI chạy cài từ lockfile, `npm test` và build Vite.

<a name="w1-n5-ac12"></a>

- [ ] **W1-N5-AC12** — PR có link job.

<a name="w1-n5-ac13"></a>

- [ ] **W1-N5-AC13** — Có bản ghi smoke cho API phim, giữ ghế lỗi `409`, tạo payment và enqueue notification.

<a name="w1-n5-ac14"></a>

- [ ] **W1-N5-AC14** — Xác nhận mock đang phục vụ example của OpenAPI.

#### Màn hình mẫu

<a name="w1-n5-ac15"></a>

- [ ] **W1-N5-AC15** — Có ảnh hoặc clip ngắn của hai màn hình và bước reload URL chi tiết.

<a name="w1-n5-ac16"></a>

- [ ] **W1-N5-AC16** — Kiểm tra trạng thái lỗi và trống bằng mock/fixture hoặc dữ liệu local.

<a name="w1-n5-ac17"></a>

- [ ] **W1-N5-AC17** — Rà biến môi trường, giữ bí mật DB và khóa nội bộ ở backend.

#### Stack và kiến trúc FE

> Phạm vi / lưu ý: Các dependency/tool mới thực hiện ở T2.

<a name="w1-n5-ac18"></a>

- [ ] **W1-N5-AC18** — Bàn giao sơ đồ stack TECH-01..11, route/component/Flux/state, polling 3 giây, đổi hold không reset TTL.

<a name="w1-n5-ac19"></a>

- [ ] **W1-N5-AC19** — Kế hoạch React Router 8.x và Node/React tương thích, packages/contracts, generator/Redocly, migration theo service, CI/test.

#### Bàn giao thiết kế

<a name="w1-n5-ac20"></a>

- [ ] **W1-N5-AC20** — N5 tích hợp hai màn hình starter/UI AI T1, N1–N4 review module tương ứng; T2–3 N4/N5 chia feature theo kiến trúc hiện hành.

<a name="w1-n5-ac21"></a>

- [ ] **W1-N5-AC21** — Kiểm lại README/workflow và phạm vi 160 giờ, phân bổ lại nội bộ nếu cần.

<a name="w1-n5-ac22"></a>

- [ ] **W1-N5-AC22** — Đầu ra có FR/BR, user story/use case và sơ đồ kiến trúc ban đầu.

## Ghép PR trong Tuần 1

1. **Giờ đầu** — N5 xác nhận repo nền, vị trí file và lệnh chạy. N2 chốt suất/ghế mẫu, N1 và N3 thống nhất quyền sở hữu. N3 và N4 thống nhất ID, số tiền, mã trạng thái và header.
2. **Làm song song** — Mỗi người làm trên nhánh riêng. Khi sửa chung `contracts/openapi.core.json`, chỉ thay operation thuộc mình theo phiếu; N3 sở hữu path booking bên browser, N4 sở hữu webhook nội bộ, N2 sở hữu `GET /showtimes/{showtimeId}/seats` với N3 review. Giữ format JSON để diff dễ đọc.
3. **Duyệt và bàn giao** — PR ghi file, endpoint, ví dụ và kết quả nghiệm thu. Sau khi merge từng PR, cập nhật nhánh tiếp theo theo `main` nếu chạm cùng file. N5 smoke lại ba mock và hai màn hình trên bản đã ghép trước khi chốt Tuần 1.

## Điều kiện chốt tuần

- Tất cả W1-N1…W1-N5 có contract/schema/example, README thiết kế, fixture và smoke starter/mock tương ứng;
- có PR và minh chứng T1 trong ma trận.
- Các ca nghiệp vụ thật, generator/Redocly, helper HMAC, migration đích và seed HMAC chuyển T2.
- CI smoke dùng test/build hiện có.
- Không dùng kết quả mock để đánh dấu yêu cầu triển khai đã hoàn thành.
