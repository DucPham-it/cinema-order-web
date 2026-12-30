# Thiết kế đồ án Cinema Ticket Booking System

## 1. Bảng phân công công việc (Task Allocation)

Hệ thống dùng một React SPA và ba dịch vụ Express: `core`, `payment` và `notification`. Core quản lý người dùng, danh mục, lịch chiếu, ghế, đặt vé và soát vé; Payment mô phỏng giao dịch; Notification do **N1 triển khai từ Tuần 2–3** để gửi xác thực Customer, reset mật khẩu và vé điện tử. N4 đã thiết kế Notification contract trong Tuần 1 nhưng từ Tuần 2 chỉ phụ trách Payment/webhook, frontend Checkout/Payment/Lookup/Bookings/Tickets và Customer/Guest E2E. Mỗi service sở hữu dữ liệu schema riêng và trao đổi qua REST. Nhóm sử dụng một Supabase Free với ba schema/role runtime; Vercel cho SPA, Render cho ba Express API. Frontend sử dụng React 19, React Router 8 Data Router, TanStack Query 5, Tailwind CSS 4, shadcn/ui, React Hook Form + Zod 4, Context/useReducer và Recharts. **N4/N5 đều gen/chỉnh sửa frontend theo feature trong một SPA**; N5 độc quyền shared/router/API client/Context/reducer/build dependencies, OpenAPI generator/registry/Redocly/drift, CI/CD, Supabase/Playwright runner và trực tiếp deploy cả ba API Render + SPA Vercel. N1 phụ trách Core HTTP/Auth/credentials/Notification, Auth E2E và đo web; N2 Operations/check-in/API performance; N3 Booking/Ticket issuance/cancel/refund và Core Ticket outbox; N1–N3 không sửa frontend. N1–N4 tự viết schema Zod/route metadata/validation tests, fixture/README/evidence module, N5 không viết schema nghiệp vụ thay. [Yêu cầu và tiêu chí nghiệm thu](yeu-cau-bat-buoc-va-nghiem-thu.md) quy định công nghệ và nghiệm thu.

| Giai đoạn | Module/Tính năng | Chi tiết công việc | Người phụ trách | Đầu ra kỳ vọng (Deliverable) |
|---|---|---|---|---|
| Tuần 1 · 4 giờ/người | Tài khoản và quyền | Chốt 5 vai trò, phạm vi cụm rạp, JWT, refresh và quyền sở hữu đơn | N1 | Ma trận quyền, hợp đồng Auth |
| Tuần 1 · 4 giờ/người | Danh mục và lịch chiếu | Chốt rạp, phòng, ghế, lịch, giá, combo và trường trailer của phim | N2 | ERD module, dữ liệu 1 suất chiếu mở bán |
| Tuần 1 · 4 giờ/người | Đặt vé và soát vé | Chốt vòng đời giữ/đổi/nhả ghế, đặt vé, hủy, QR và invariant tranh chấp ghế | N3 | ERD giao dịch, hợp đồng Booking |
| Tuần 1 · 4 giờ/người | Giao tiếp liên dịch vụ | Chốt payment attempt, event, lặp lại, refund và email | N4 | Hợp đồng API nội bộ, payload mẫu |
| Tuần 1 · 4 giờ/người | Setup repo | Xác nhận starter, Compose DB, CI smoke, OpenAPI baseline và mock; thiết kế stack/generator/credential HMAC | N5 | Repo khởi tạo, mock có thể gọi ngay |
| Tuần 2 | Auth, Notification Service, Core Security và chuẩn bị đo web | Auth/Users/role, credential HMAC khóa cố định, Core middleware; triển khai Notification API/ba template, Zod/route metadata, dedup theo ID Core outbox/metadata không credential, job/delivery/retry/recovery, README, unit/API tests; seed Auth/Users/Notification giao N2; chuẩn bị Lighthouse/CSR-SSR/bundle | N1 | Auth API/E2E prep, Notification service/schema/tests/email fixture, Core middleware, web perf tooling |
| Tuần 2 | Catalog, Operations, DB và API perf | Baseline DDL cả ba schema theo Database Contract ngày 1–2, không theo starter; seed Catalog/Showtimes/Pricing, tích hợp seed N1/N3/N4, schema-role isolation, Catalog/Showtimes/Reporting, API attendees/check-in, script đo list/seats | N2 | API Catalog/Operations, baseline/runner, seed tích hợp, DB fixture, script API perf |
| Tuần 2 | Booking và Ticket issuance | Hold/đổi ghế, booking, checkout, cancel/refund, ticket issuance/QR lookup/outbox; dùng helper N1, seed Hold/Booking/Ticket/kho ghế/outbox giao N2, review DDL, không viết check-in | N3 | Booking/Tickets API, unit/integration tests |
| Tuần 2 | Payment/webhook và frontend Checkout/Tickets | Payment/refund/webhook retry và UI Checkout/Payment/Lookup/Bookings/Tickets mock+RTL do N4, seed Payment/Refund/events/delivery giao N2, review DDL, forward event N3 | N4 | Payment/webhook adapter và frontend N4 mock |
| Tuần 2 | OpenAPI tooling, Supabase, Compose/CI và frontend | N5 triển khai generator/registry/Redocly lint/drift và CI, nhận schema N1–N4; Supabase/env/Compose/Playwright, gen/sửa N5/shared UI, tích hợp exports N4, Admin skeleton nếu kịp | N5 | 3 OpenAPI sinh/lint/drift tái lập, CI/Compose, UI mock/fixture và shared runner |
| Tuần 3 | Auth E2E, Notification integration/delivery, Core regression và đo web | Auth E2E, Core security regression, Notification REST integration/email demo/replay/retry/recovery, xác minh ba template, QR email và bàn giao env/health/smoke cho N5 deploy; đo Lighthouse/CSR-SSR/bundle baseline/final | N1 | Auth E2E/security, Notification API/email/evidence/deploy handoff, web performance evidence |
| Tuần 3 | Operations/check-in và API benchmark | E2E Admin/Staff, API attendees/check-in/concurrency, DB role test, đo list+seats baseline/final; issue query chuyển N3 | N2 | Operations E2E, DB/API performance evidence |
| Tuần 3 | Booking business và tối ưu query | Booking/payment/cancel/refund/QR integration, xử lý event N4 đã xác thực, transaction regression; tối ưu ghế nếu N2 báo chậm | N3 | Booking/refund/QR regression và query fixes |
| Tuần 3 | Payment/webhook cloud-ready và Customer/Guest E2E | N4 bàn giao env/health/smoke Payment cho N5, kiểm Payment webhook HMAC/JWT/retry, tích hợp frontend Checkout/Payment/Lookup/Bookings/Tickets API thật, viết Customer+Guest E2E và tối ưu feature của mình | N4 | Payment/webhook config/tests, frontend N4 thật, E2E Customer/Guest evidence |
| Tuần 3 | Frontend, tooling/CI, deploy và nghiệm thu | N5 gen/sửa/tối ưu N5/shared UI, tích hợp route exports N4, duy trì generator/registry/Redocly/drift và CI, trực tiếp deploy ba API Render Free + SPA Vercel, tổng hợp test/evidence N1–N4, không sửa schema nghiệp vụ | N5 | 3 API/SPA HTTPS, Swagger/spec/drift CI và nghiệm thu |

**Milestone bàn giao:** T2 ngày 1–2 N5 Supabase và khởi tạo generator/registry/Redocly/drift, N2 viết baseline DDL hoàn chỉnh theo Database Contract và kiểm role, N5 chạy baseline cloud/local, N1/N3/N4 giao seed module để N2 tích hợp (gate schema ngày 1–2 trước tích hợp backend), N1 Core middleware/HMAC; ngày 3–5 N1 Auth/credential và **mount route từng module/PR sẵn sàng**, N2 Catalog/Operations/check-in, N3 Booking/QR, N4 webhook transport/Payment và mock frontend feature; N1 Notification; N5 bàn giao SeatMap/shared state, N3 DTO/fixture, N1 web tooling, N1–N4 tự viết schema/path metadata/validation để N5 sinh spec, N5 hoàn thiện tooling/CI cùng frontend/runner, không đợi cuối tuần mới tích hợp; ngày 6–7 hoàn tất merge/smoke route đã mount, N4 forward event cho N3, N2 giao API và N5 xác minh ba spec sinh/lint/drift trong CI. T3 ngày 1–2 N2 đo API list/seats baseline, N1 đo web baseline, **N5 trực tiếp deploy thử Core/Payment/Notification trên Render Free và SPA Vercel**; ngày 3–4 N1 Auth E2E, N2 Admin/Staff E2E, N4 Customer/Guest E2E, N3 Booking regression, N5 frontend; ngày 5 **feature freeze**; ngày 6–7 owner sửa lỗi module, N2/N1 đo final, **N5 trực tiếp deploy/kiểm smoke toàn bộ ba Render API + SPA Vercel** và tổng nghiệm thu.

**Quy ước frontend Tuần 2–3:** N4 và N5 cùng gen/chỉnh sửa/tích hợp/kiểm thử frontend bằng AI theo feature trong **một React SPA**. N4 sở hữu `/checkout`, payment simulation/pending/processing/success/failed, `/lookup`, `/me/bookings`, `/me/bookings/:bookingId`, vé QR & mã chữ 4-4/copy, hủy Guest/Customer, RTL và E2E Customer/Guest; mock Tuần 2, API thật Tuần 3. N5 sở hữu React Router/route registry, API client, Auth Context, Booking Context/reducer, TanStack Query, theme/design system/shared components/hooks, Catalog/Auth/Profile/SeatMap/Admin/Operations, CI/Compose/Supabase/OpenAPI tooling và duy nhất deploy. N1–N3 không sửa frontend. N3 bàn giao contract/fixture và review state/pricing/cancellation/QR của N4. N5 bàn giao holdId/holdVersion/expiresAt, SeatMap/shared interface; N4 chỉ tiêu thụ và xuất route/component exports cho N5 mount; không nhân đôi client/context, không sửa chung file, không tạo logic hold/pricing/cancel/refund/QR. N1 tiếp tục đo web performance, N4 sửa chunk/component N4, N5 sửa shared/build/feature N5 và N1 đo lại. Các thư mục feature mới chỉ là định hướng khi triển khai, không refactor trong commit tài liệu. N5 vẫn duy nhất deploy ba Render API + SPA Vercel, giữ OpenAPI tooling, Supabase/Compose/CI.

Điều kiện nộp gồm năm luồng đề bài, ít nhất hai unit case/module, Vitest + Supertest cho các API chính, ít nhất hai component RTL, Playwright trên Compose và coverage `services/api` ≥60%. Giữ API list <200 ms, seats <100 ms, Lighthouse desktop ≥80, responsive 360/768/1280. Baseline đầu T3 và final cuối T3 theo [runbook hiệu năng](../runbooks/performance.md), có raw CSR/SSR/EXPLAIN/security evidence. [Ma trận truy vết](../notes/requirement-traceability.md) theo dõi task/AC/PR.

## 2. Thiết kế Database & Danh sách API Endpoints (API Contract)

### Mô hình nội dung và nghiệp vụ

| Cụm nội dung | Thành phần và quan hệ | Cách sử dụng |
|---|---|---|
| Danh mục công khai | Phim ↔ thể loại, rạp → phòng → sơ đồ ghế, phim + phòng → suất chiếu | Trang tìm kiếm, chi tiết phim có trailer, danh sách lịch chiếu và hai trang benchmark CSR/SSR |
| Giá và hàng bán kèm | Quy tắc giá theo rạp/định dạng/loại ghế, combo thuộc rạp | Core tính giá, lưu ảnh chụp giá ở đơn và dòng đơn |
| Kho ghế theo suất | Một ghế vật lý sinh một vị trí bán cho mỗi suất | Sơ đồ ghế dùng dữ liệu phòng; trạng thái bán đọc từ Core theo suất và có thể polling |
| Giao dịch | Phiên giữ → đơn → lần thanh toán → vé QR theo từng ghế | Khách đăng nhập dùng JWT; khách vãng lai tra cứu bằng mã đặt chỗ có entropy cao |
| Vận hành | Nhân viên soát vé bằng mã nhập/dán, quản lý mở/đóng suất của rạp mình, admin toàn hệ thống | Soát vé một lần, thống kê doanh thu, số vé và tỷ lệ lấp đầy |
| Tài khoản và liên lạc | Khách xác thực email; khách đăng nhập xem lịch sử; notification phát email | Token xác thực và refresh lưu dạng hash; email ghi vào outbox rồi gửi bất đồng bộ |

### Trailer trên trang chi tiết phim

N2 lưu một URL trailer tùy chọn trong `movies.trailer_url`. Admin nhập link khi tạo hoặc sửa phim. API dùng `trailerUrl`: khi POST bỏ trống thì lưu `null`, khi PUT gửi `null` để xóa, nếu PUT thiếu trường thì giữ link hiện tại. Phản hồi chi tiết phim có `trailerUrl` là URL hợp lệ hoặc `null`. URL mock chỉ là fixture minh họa, thay bằng trailer chính thức hoặc video nhóm được phép dùng khi seed dữ liệu demo.

Starter thống nhất URL YouTube dạng `https://www.youtube.com/watch?v=<videoId>`. Backend chuẩn hóa link hợp lệ về dạng này trước khi lưu; frontend tách ID, tạo URL embed từ hostname cố định của nhà cung cấp, chỉ tải trình phát khi người dùng bấm **Xem trailer**, giữ khung 16:9 và hiển thị liên kết mở trên YouTube nếu video không cho nhúng. Phim có `null` thì ẩn nút. N5 kiểm tra cả hai trường hợp và smartphone trước khi quay video báo cáo.

### Database Contract

[Database Contract chi tiết](database-contract.md) là nguồn chuẩn về bảng/cột/constraint, state machine và transaction. Bảng dưới là tổng quan; không dùng thay đặc tả chi tiết. PostgreSQL 17 và Knex 3. Dùng UUID cho ID, `timestamptz` cho thời gian, số nguyên VND cho tiền. Tên bảng/cột tiếng Anh `snake_case`. API trả thời gian ISO 8601 UTC, UI định dạng `Asia/Ho_Chi_Minh` và VND. PK mặc định là `id` trừ bảng nối và các khóa ghép được ghi rõ.

| CSDL | Bảng | Trường chính và quan hệ |
|---|---|---|
| Core | `users` | id, email UNIQUE, password_hash, full_name, phone, role, cinema_id FK nullable, email_verified_at, disabled_at, auth_version. Staff/manager phải có rạp. |
| Core | `refresh_sessions` | id, user_id FK, family_id, token_hash UNIQUE, expires_at, used_at, revoked_at; giữ phiên cũ để phát hiện dùng lại. |
| Core | `email_tokens` | id, user_id FK, purpose, token_hash UNIQUE, expires_at, used_at; dùng cho xác thực, đặt lại mật khẩu của Customer (không activate_staff). |
| Core | `cinemas`, `auditoriums` | Rạp có name, address, status. Phòng có cinema_id FK, name, status; UNIQUE(cinema_id, name). |
| Core | `seats` | auditorium_id FK, row_label, seat_number, segment_no, kind, x, y, is_active; UNIQUE(auditorium_id, row_label, seat_number). Ghế đôi là một vị trí bán có số người phục vụ xác định. |
| Core | `movies`, `genres`, `movie_genres` | Phim có title, slug UNIQUE, synopsis, poster_url, trailer_url nullable, duration_minutes, age_rating, release_date, status. Khóa ghép movie_id/genre_id ở bảng nối. |
| Core | `showtimes` | movie_id, auditorium_id, format, starts_at, ends_at, occupied_until, status. Ràng buộc khoảng chiếm phòng từ starts_at đến ends_at + 15 phút dọn phòng không chồng lấn, kể cả tạo song song; migration DB-08, ends_at vẫn là giờ phim kết thúc. |
| Core | `price_rules`, `combos` | Giá có cinema_id, format, seat_kind, amount_vnd, active. Quy tắc đang hoạt động duy nhất theo bộ khóa giá. Combo có cinema_id, name, price_vnd, active. |
| Core | `showtime_seats` | PK(showtime_id, seat_id), snapshot row_label/seat_number/segment_no/kind/x/y, status, hold_id nullable, hold_expires_at, booking_id nullable. Tạo hàng tồn ghế lúc mở bán; ghế phải thuộc phòng của suất. |
| Core | `seat_holds` | showtime_id FK, customer_id nullable, guest_secret_hash/guest_session_hash nullable, expires_at, status, version, actor_key, create_key/create_hash ban đầu để khôi phục Hold active; chỉ chủ phiên giữ mới được đổi/nhả ghế và tạo đơn. Đổi ghế cập nhật các hàng showtime_seats thuộc cùng hold trong transaction, không đổi expires_at hoặc hold ID, không cần bảng mới. |
| Core | `bookings` | showtime_id FK, hold_id FK UNIQUE, user_id nullable, booking_code_hash nullable UNIQUE (chỉ Guest), contact_name/email/phone (bắt buộc cho đơn mới), status (pending_payment, confirmed, expired, payment_failed, cancellation_pending, cancelled), total_vnd, expires_at, confirmed_at, cancelled_at. |
| Core | `booking_seats`, `booking_combos` | Khóa ghép theo booking_id và seat_id/combo_id. Lưu nhãn, loại ghế/giá, tên combo/đơn giá và số lượng tại thời điểm đặt. |
| Core | `payment_attempts`, `processed_payment_events`, `outbox_events` | Lần thanh toán gắn booking_id và external_payment_id UNIQUE, amount_vnd, status. Event id UNIQUE chống xử lý lặp; bổ sung amount_vnd/currency/occurred_at và identity payment/refund; UNIQUE booking_id/hold_id và trạng thái cancel chống trùng (DB-02), không snapshot response. Outbox có kind, payload, status, next_attempt_at. |
| Core | `tickets`, `ticket_check_ins` | Vé gắn booking_id/seat_id, `ticket_public_code` char(5) NOT NULL UNIQUE toàn hệ thống (alphabet 27), status; không QR hash/nonce/ticket keyVersion. Check-in có ticket_id UNIQUE, staff_id, checked_in_at; lookup public + timing-safe HMAC signature. |
| Payment | `payments`, `refunds`, `webhook_deliveries` | Payments có attempt_ref và booking_ref UNIQUE, amount_vnd, currency, status. Refund thuộc payment UNIQUE, refund_ref UNIQUE. Delivery có event_id UNIQUE, body và lịch retry. |
| Notification | `notification_jobs` | idempotency_key UNIQUE, template, recipient, data, status, attempts, next_attempt_at, created_at, sent_at, provider_message_id; hạn chế lưu và ghi log dữ liệu cá nhân. |

Khóa ngoại chỉ dùng trong từng schema dịch vụ. Các dịch vụ dùng ID ngoài làm tham chiếu qua hợp đồng API. Index ưu tiên `showtimes(movie_id, starts_at)`, `showtimes(auditorium_id, starts_at)`, `bookings(user_id, created_at)`, `bookings(showtime_id, status)` và trạng thái/expiry ở kho ghế. Index tìm kiếm phim theo truy vấn đo được. Dùng ràng buộc khoảng chiếm phòng gồm 15 phút dọn phòng hoặc serialize theo phòng trong giao dịch để chống lịch trùng; migration kiểm tra dữ liệu cũ. DB-09 quy định Admin tạo trực tiếp Staff/Manager bằng password ban đầu và active ngay; DB-06 worker tuần tự/startup recovery và giới hạn retry.

**Quy tắc nghiệp vụ**

- Guest và Customer đặt vé; Staff/Manager/Admin không mua bằng tài khoản vận hành. Admin tạo Staff/Manager **trực tiếp** bằng email/fullName/role/cinemaId/password ban đầu (bcrypt hash), tài khoản active và login ngay, không email activation; email_verified_at không tự gán verified. Không chuyển Customer thành vận hành, chỉ đổi Staff↔Manager. Customer verify 24h, reset 30m, refresh7d, JWT access15m; Staff/Manager không bị chặn đăng nhập bởi Customer email verification. User active tự đổi mật khẩu qua PUT /me/password; Admin reset Staff/Manager qua PUT /admin/users/{userId}/password; tăng auth_version, revoke mọi phiên target và vô hiệu reset token, self login lại, không email.
- Giữ ghế **5 phút**, không gia hạn khi tạo đơn, không vượt giờ bắt đầu. Tối đa 8 vị trí bán (couple một vị trí); không tạo ghế lẻ mới ở giữa hai ghế không khả dụng trong cùng đoạn hàng; không chặn mép hàng, không tính xuyên lối đi; xét held/sold; khách được mua ghế lẻ đã tồn tại. Polling 3 giây, dừng khi rời màn, server quyết định. Guest dùng X-Guest-Session UUID per tab cho giới hạn một hold/booking pending mỗi suất và rate limit IP, không dùng session làm credential. Tạo hold yêu cầu Idempotency-Key. Khóa các hàng `showtime_seats` theo thứ tự cố định, xét hết hạn bằng đồng hồ server, giữ toàn bộ hoặc 409. Trước khi tạo booking, chủ phiên giữ còn hiệu lực có thể đổi danh sách ghế trong cùng transaction (D06-B). Khóa hold và các vị trí cũ/mới theo thứ tự thống nhất với tạo booking/nhả ghế; kiểm tra lại quyền, expiry, trạng thái suất và ghế lẻ trên trạng thái dự kiến sau đổi. Chỉ nhả ghế không còn chọn và giữ ghế mới nếu toàn bộ hợp lệ; nếu thất bại rollback, giữ nguyên danh sách cũ và thời hạn cũ. Hold ID và expires_at không đổi. Không cho đổi sau khi hold đã chuyển thành booking. Khi phiên đã hết hạn thì không khôi phục ghế cũ. Đồng bộ kiểm tra ghế lẻ với các transaction ảnh hưởng cùng đoạn hàng (khóa showtime trước, sau đó hold/booking/attempt/kho/tickets theo Database Contract).
- Chốt giá khi tạo booking, hiển thị tổng mới nếu giá thay đổi; booking snapshot không đổi. Giá 0 hợp lệ; nếu tổng=0, xác nhận booking/sold/QR/email atomic, paymentRequired=false, không gọi Payment. Combo active đúng rạp, quantity nguyên dương, không quản tồn kho và không cap số lượng nghiệp vụ; vẫn có guard kỹ thuật.
- Core nhận callback đã xác minh. `payment.failed` hợp lệ khi pending kết thúc booking và nhả ghế; khách phải đặt lại bằng hold/booking mới. Không thử payment lại trên đơn thất bại; retry transport/callback cùng key vẫn được. Success chỉ xác nhận khi đơn còn hiệu lực và đủ quyền giữ ghế. Success muộn đúng identity sau hết hạn/thất bại đi refund late_payment; paymentId khác ID đã bind bị từ chối 409, không refund khoản thừa; event trùng/cũ không đảo confirmed hay phát thêm vé. Cập nhật event, vé, outbox trong cùng transaction.
- Đơn pending chưa xác nhận được hủy ngay, nhả ghế; success đến muộn phải hoàn. Đơn confirmed chưa dùng vé chỉ hủy toàn bộ trước giờ chiếu ít nhất **120 phút**, hoàn 100% gồm combo; đơn free hủy/nhả ngay không gọi refund. Admin hỗ trợ hủy theo cùng policy; không override. Hủy đơn confirmed chuyển `cancellation_pending`, void vé, queue refund; refund success mới chuyển cancelled và nhả ghế. Retry job tối đa 3 lần sau lần đầu và phục hồi processing lúc startup giữ attempts/identity (process cũ đã dừng); giữ trạng thái lỗi, không hứa exactly-once email.
- Suất `draft → on_sale → started → completed` do Manager/Admin thao tác và server kiểm thời gian; khoảng chiếm phòng bao gồm 15 phút dọn phòng sau ends_at. Không sửa phim/phòng/giờ sau mở bán, không hủy suất đã mở bán. Không hard-delete dữ liệu đã tham chiếu; chặn sửa layout ảnh hưởng suất chưa kết thúc, giữ lịch sử snapshot.
- Staff được xem suất rạp mình (GET, không ghi); **Staff/Manager/Admin soát vé bằng nhập/dán `qrToken` raw 8–64 ký tự (server uppercase/bỏ dash/whitespace rồi validate canonical 8 ký tự) vào biểu mẫu** gửi `POST /api/v1/ticket-check-ins`. Check-in đúng rạp/suất, `on_sale`/`started`, từ 30 phút trước đến 30 phút sau `starts_at`, không vượt `ends_at`. Khóa vé khi hủy/soát; `valid → checked_in` hoặc `valid → void`; mã chỉ dùng một lần. QR vẫn sinh bằng HMAC, gửi email và hiển thị kèm **văn bản `qrToken` sao chép được** ở màn tra cứu/chi tiết có quyền xem vé `valid` thuộc booking `confirmed`, không cấp mã mới.
- Báo cáo theo ngày chiếu VN; doanh thu ròng tổng và tách vé/combo; số vé từng phát hành, void/hủy, còn hiệu lực valid + checked_in; occupancy = vị trí có vé hiệu lực / kho snapshot, ghế đôi tính một vị trí cả tử/mẫu. Chuẩn hóa `processed_payment_events` để đối soát, không tạo ledger riêng.
- Chống trùng theo ID nghiệp vụ: chỉ Hold giữ create_key/hash ban đầu, booking UNIQUE hold_id, payment UNIQUE booking_id/attemptRef/bookingRef, refund UNIQUE paymentId/refundRef, cancel theo trạng thái. Không snapshot response/retention 7 ngày. Hold/Booking HMAC purpose/UUID, token 43 ký tự SHA-256 hash như cũ. **QR Ticket** canonical 8 ký tự = 5 public code ngẫu nhiên bằng `crypto.randomInt(27)` + 3 HMAC-SHA256(TICKET_SECRET, publicCode) modulo 27³/base27 trên alphabet `ABCDEFGHJKMNPQRTUVWXY346789`; DB chỉ `ticket_public_code` NOT NULL UNIQUE, không hash/nonce/version/full token. Collision tối đa 10 thử tổng (1+9), chỉ retry conflict public-code và rollback toàn transaction nếu hết. Ticket restart/email replay tái tạo mã từ public code/secret cố định; khác secret làm vé cũ vô hiệu, không auto rotate.

Xem [API Contract](api-contract.md) để tra cứu chi tiết 87 endpoint, [Database Contract](database-contract.md) và [tiêu chí nghiệm thu](yeu-cau-bat-buoc-va-nghiem-thu.md). Ba OpenAPI JSON là nguồn chuẩn về DTO/path/status; SQL starter chưa migrate. Cơ chế credential HMAC và bảo vệ email action bằng AES-256-GCM dùng khóa cố định độc lập, không keyring/version, được quy định tại Database Contract mục 3.2. Các quyết định nghiệp vụ trong phạm vi cơ bản đã chốt.

### Quy ước hợp đồng API

Ba file OpenAPI 3.1 là nguồn chuẩn về JSON schema, example, HTTP status, security và mô tả quy tắc từng operation: [Core](../../contracts/openapi.core.json), [Payment](../../contracts/openapi.payment.json), [Notification](../../contracts/openapi.notification.json). Browser chỉ gọi Core. Bảng dưới là danh mục operation (81 Core, 3 Payment, 1 Notification), không thay thế schema. UUID thật, camelCase JSON, ISO UTC, VN timezone, page default1/pageSize20 max100; query sai 422, empty list 200. Error envelope chung, 401 thiếu/sai auth, 403 sai role, 404 sai chủ/tài nguyên ngoài scope, 409 conflict theo `x-error-codes`, 413 body, 429 rate limit, 500 generic. Thành công `{success,statusCode,message,data}`, lỗi `{success,statusCode,message,error:{code,details},requestId}`; X-Request-Id xuyên service. Tất cả request/response có schema và ví dụ, không dùng ID ngắn trong mock. FE/BE dùng cùng Zod và sinh OpenAPI, JSON hiện tại là contract baseline cho việc đó.

#### Xác thực và tài khoản

| Method | Endpoint | Chức năng | Input đầy đủ (Headers / Params / Body) | Output thành công (Status & Response data) | Quyền |
|---|---|---|---|---|---|
| POST | `/api/v1/auth/register` | Đăng ký | body: { `email`*, `password`*, `fullName`* } | 202 `{"accepted":true}` | Public |
| POST | `/api/v1/auth/email-verifications` | Xác thực email | body: { `token`* } | 200 `{"verified":true}` | Public |
| POST | `/api/v1/auth/email-verification-requests` | Yêu cầu gửi lại email xác thực | body: { `email`* } | 202 `{"accepted":true}` | Public |
| POST | `/api/v1/auth/password-reset-requests` | Yêu cầu đặt lại mật khẩu | body: { `email`* } | 202 `{"accepted":true}` | Public |
| POST | `/api/v1/auth/password-resets` | Đổi mật khẩu bằng token một lần | body: { `token`*, `newPassword`* } | 200 `{"updated":true}` | Public |
| POST | `/api/v1/auth/login` | Đăng nhập và set cookie refresh | body: { `email`*, `password`* } | 200 `{"accessToken":"mock_access_token","expiresIn":900,"user":{"id":"00000000-0000-4000-8000-000000000001","fullName":"Nguyễn Linh","email":"linh@example.test","phone":"0900000000","role":"customer","cinemaId":null,"emailVerified":true,"disabled":false}, ...}` | Public |
| POST | `/api/v1/auth/refresh` | Xoay cookie refresh | header `Origin`*; cookie: `refresh_token`* | 200 `{"accessToken":"mock_access_token_2","expiresIn":900}` | Refresh cookie |
| POST | `/api/v1/auth/logout` | Thu hồi phiên và xóa cookie | header `Origin`*; cookie: `refresh_token`* | 200 `{"loggedOut":true}` | Refresh cookie |
| GET | `/api/v1/me` | Đọc hồ sơ | — | 200 `{"id":"00000000-0000-4000-8000-000000000001","fullName":"Nguyễn Linh","email":"linh@example.test","phone":"0900000000", ...}` | User |
| PUT | `/api/v1/me` | Cập nhật hồ sơ | body: { `fullName`*, `phone`* } | 200 `{"id":"00000000-0000-4000-8000-000000000001","fullName":"Nguyễn Linh","email":"linh@example.test","phone":"0900000000", ...}` | User |
| PUT | `/api/v1/me/password` | Tự đổi mật khẩu | body: { `currentPassword`*, `newPassword`* } | 200 `{"updated":true}` | User active |
| GET | `/api/v1/admin/users` | Danh sách tài khoản | query: `role`, `cinemaId`, `page`, `pageSize` | 200 `{ items: [...], pagination }` | Admin |
| POST | `/api/v1/admin/users` | Tạo Staff/Manager | body: { `email`*, `fullName`*, `role`*, `cinemaId`*, `phone`, `password`* } | 201 `{"id":"00000000-0000-4000-8000-000000000002","fullName":"Nhân viên","email":"staff@example.test","phone":null, ...}` | Admin |
| PUT | `/api/v1/admin/users/{userId}/access` | Thay quyền và phạm vi rạp | path: `userId`; body: { `role`*, `cinemaId`*, `disabled`* } | 200 `{"id":"00000000-0000-4000-8000-000000000002","fullName":"Nhân viên","email":"staff@example.test","phone":null, ...}` | Admin |
| PUT | `/api/v1/admin/users/{userId}/password` | Admin reset Staff/Manager | path: `userId`; body: { `newPassword`* } | 200 `{"updated":true}` | Admin |

#### Danh mục và lịch chiếu công khai

| Method | Endpoint | Chức năng | Input đầy đủ (Headers / Params / Body) | Output thành công (Status & Response data) | Quyền |
|---|---|---|---|---|---|
| GET | `/api/v1/movies` | Tìm kiếm, lọc và phân trang phim | query: `q`, `genreId`, `status`, `page`, `pageSize` | 200 `{ items: [...], pagination }` | Public |
| GET | `/api/v1/movies/suggestions` | Autocomplete tên phim | query: `q`*, `pageSize` | 200 `{"items":[{"id":"00000000-0000-4000-8000-000000000005","title":"Mặt Trời"}]}` | Public |
| GET | `/api/v1/movies/{movieId}` | Chi tiết phim | path: `movieId` | 200 `{"id":"00000000-0000-4000-8000-000000000005","title":"Mặt Trời","durationMinutes":100,"genreIds":["00000000-0000-4000-8000-000000000006"], ...}` | Public |
| GET | `/api/v1/genres` | Thể loại để lọc | query: `page`, `pageSize` | 200 `{ items: [...], pagination }` | Public |
| GET | `/api/v1/cinemas` | Danh sách cụm rạp | query: `page`, `pageSize` | 200 `{ items: [...], pagination }` | Public |
| GET | `/api/v1/showtimes` | Lọc suất mở bán theo phim, rạp, ngày, định dạng và giờ | query: `movieId`, `cinemaId`, `date`, `format`, `fromTime`, `toTime`, `page`, `pageSize` | 200 `{ items: [...], pagination }` | Public |
| GET | `/api/v1/showtimes/{showtimeId}` | Thông tin suất | path: `showtimeId` | 200 `{"id":"00000000-0000-4000-8000-000000000009","movieId":"00000000-0000-4000-8000-000000000005","cinemaId":"00000000-0000-4000-8000-000000000003","auditoriumId":"00000000-0000-4000-8000-000000000004", ...}` | Public |
| GET | `/api/v1/showtimes/{showtimeId}/seats` | Sơ đồ và trạng thái ghế để polling | path: `showtimeId` | 200 `{"showtimeId":"00000000-0000-4000-8000-000000000009","seats":[{"id":"00000000-0000-4000-8000-000000000007","label":"A1","rowLabel":"A","seatNumber":1,"segmentNo":1,"kind":"standard","status":"available","x":1,"y":1,"priceVnd":95000}], ...}` | Public |
| GET | `/api/v1/cinemas/{cinemaId}/combos` | Combo được bán tại rạp | path: `cinemaId`; query: `page`, `pageSize` | 200 `{ items: [...], pagination }` | Public |

#### Đặt vé và soát vé

| Method | Endpoint | Chức năng | Input đầy đủ (Headers / Params / Body) | Output thành công (Status & Response data) | Quyền |
|---|---|---|---|---|---|
| POST | `/api/v1/showtimes/{showtimeId}/holds` | Giữ ghế và cấp holdToken cho guest | header `Idempotency-Key`*; header `X-Guest-Session`; path: `showtimeId`; body: { `seatIds`* } | 201 `{"id":"00000000-0000-4000-8000-000000000011","showtimeId":"00000000-0000-4000-8000-000000000009","seatIds":["00000000-0000-4000-8000-000000000007"],"version":1, ...}` | Guest / Customer |
| DELETE | `/api/v1/holds/{holdId}` | Giải phóng phiên giữ chưa tạo đơn | guest: `X-Hold-Token`*; path: `holdId` | 200 `{"id":"00000000-0000-4000-8000-000000000011","status":"released"}` | Customer chủ hold / Guest X-Hold-Token |
| PATCH | `/api/v1/holds/{holdId}` | Đổi ghế atomic | guest: `X-Hold-Token`*; path: `holdId`; body: { `seatIds`*, `expectedVersion`* } | 200 `{"id":"00000000-0000-4000-8000-000000000011","showtimeId":"00000000-0000-4000-8000-000000000009","seatIds":["00000000-0000-4000-8000-000000000008"],"version":2, ...}` | Customer chủ hold / Guest X-Hold-Token |
| POST | `/api/v1/bookings` | Tạo đơn và chốt giá | guest: `X-Hold-Token`*; body: { `holdId`*, `holdVersion`*, `combos`, `contact`* } | 201 `{"id":"00000000-0000-4000-8000-000000000012","bookingCode":"BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBQ","status":"pending_payment","paymentRequired":true, ...}` | Customer chủ hold / Guest X-Hold-Token |
| POST | `/api/v1/bookings/lookup` | Tra cứu guest bằng mã trong body | body: { `bookingCode`* } | 200 `{"id":"00000000-0000-4000-8000-000000000012","showtimeId":"00000000-0000-4000-8000-000000000009","status":"confirmed","totalVnd":160000, ...}` | Public + mã guest |
| GET | `/api/v1/me/bookings` | Lịch sử vé của tài khoản | query: `page`, `pageSize` | 200 `{ items: [...], pagination }` | Customer |
| GET | `/api/v1/bookings/{bookingId}` | Chi tiết đơn của chính chủ | path: `bookingId` | 200 `{"id":"00000000-0000-4000-8000-000000000012","showtimeId":"00000000-0000-4000-8000-000000000009","status":"confirmed","totalVnd":160000, ...}` | Customer chủ đơn |
| POST | `/api/v1/bookings/{bookingId}/payments` | Khởi tạo một lần thanh toán | guest: `X-Booking-Code`*; path: `bookingId` | 201 `{"paymentId":"00000000-0000-4000-8000-000000000013","status":"pending","checkoutPath":"/api/v1/bookings/00000000-0000-4000-8000-000000000012/payments/00000000-0000-4000-8000-000000000013/simulations", ...}` | Customer chủ đơn / Guest X-Booking-Code |
| POST | `/api/v1/bookings/{bookingId}/payments/{paymentId}/simulations` | Mô phỏng thao tác cổng thanh toán | guest: `X-Booking-Code`*; path: `bookingId`, `paymentId`; body: { `outcome`* } | 202 `{"paymentId":"00000000-0000-4000-8000-000000000013","status":"processing"}` | Customer chủ đơn / Guest X-Booking-Code · demo only |
| POST | `/api/v1/bookings/{bookingId}/cancellations` | Hủy đơn theo chính sách | guest: `X-Booking-Code`*; path: `bookingId` | 200 `{"id":"00000000-0000-4000-8000-000000000012","status":"cancelled"}` | Customer chủ đơn / Guest X-Booking-Code |
| POST | `/api/v1/ticket-check-ins` | Soát vé bằng nhập/dán `qrToken` tại rạp | body: { `qrToken`* } | 201 `{"ticketId":"00000000-0000-4000-8000-000000000019","seatLabel":"A1","checkedInAt":"2026-12-20T12:15:00Z", ...}` | Staff@rạp / Manager@rạp / Admin |
| GET | `/api/v1/operations/showtimes/{showtimeId}/attendees` | Danh sách khách và trạng thái soát | path: `showtimeId`; query: `page`, `pageSize` | 200 `{ items: [...], pagination }` | Staff@rạp / Manager@rạp / Admin |
| GET | `/api/v1/operations/bookings` | Danh sách đơn quản lý theo rạp | query: `cinemaId`, `showtimeId`, `status`, `page`, `pageSize` | 200 `{ items: [...], pagination }` | Manager@rạp / Admin |
| GET | `/api/v1/operations/bookings/{bookingId}` | Chi tiết đơn trong phạm vi quản lý | path: `bookingId` | 200 `{"id":"00000000-0000-4000-8000-000000000012","showtimeId":"00000000-0000-4000-8000-000000000009","status":"confirmed","totalVnd":160000, ...}` | Manager@rạp / Admin |
| POST | `/api/v1/operations/bookings/{bookingId}/cancellations` | Admin hủy hỗ trợ | path: `bookingId`; body: { `reason`* } | 200 `{"id":"00000000-0000-4000-8000-000000000012","status":"cancelled"}` | Admin |

#### Quản trị suất chiếu và thống kê

| Method | Endpoint | Chức năng | Input đầy đủ (Headers / Params / Body) | Output thành công (Status & Response data) | Quyền |
|---|---|---|---|---|---|
| GET | `/api/v1/operations/showtimes` | Danh sách suất vận hành | query: `cinemaId`, `date`, `status`, `page`, `pageSize` | 200 `{ items: [...], pagination }` | Staff@rạp / Manager@rạp / Admin |
| POST | `/api/v1/operations/showtimes` | Tạo suất, kiểm tra lịch trùng | body: { `movieId`*, `auditoriumId`*, `startsAt`*, `format`* } | 201 `{"id":"00000000-0000-4000-8000-000000000009","movieId":"00000000-0000-4000-8000-000000000005","cinemaId":"00000000-0000-4000-8000-000000000003","auditoriumId":"00000000-0000-4000-8000-000000000004", ...}` | Manager@rạp / Admin |
| PUT | `/api/v1/operations/showtimes/{showtimeId}` | Cập nhật thông tin suất ở draft | path: `showtimeId`; body: { `movieId`*, `auditoriumId`*, `startsAt`*, `format`* } | 200 `{"id":"00000000-0000-4000-8000-000000000009","movieId":"00000000-0000-4000-8000-000000000005","cinemaId":"00000000-0000-4000-8000-000000000003","auditoriumId":"00000000-0000-4000-8000-000000000004", ...}` | Manager@rạp / Admin |
| DELETE | `/api/v1/operations/showtimes/{showtimeId}` | Xóa suất draft chưa có giao dịch | path: `showtimeId` | 200 `{"id":"00000000-0000-4000-8000-000000000009","deleted":true}` | Manager@rạp / Admin |
| PUT | `/api/v1/operations/showtimes/{showtimeId}/status` | Chuyển trạng thái suất hợp lệ | path: `showtimeId`; body: { `status`* } | 200 `{"id":"00000000-0000-4000-8000-000000000009","movieId":"00000000-0000-4000-8000-000000000005","cinemaId":"00000000-0000-4000-8000-000000000003","auditoriumId":"00000000-0000-4000-8000-000000000004", ...}` | Manager@rạp / Admin |
| GET | `/api/v1/operations/reports/sales` | Báo cáo doanh thu, vé, lấp đầy | query: `fromDate`*, `toDate`*, `cinemaId`, `movieId`, `groupBy`, `page`, `pageSize` | 200 `{ items: [...], pagination }` | Manager@rạp / Admin |

#### Quản trị danh mục

| Method | Endpoint | Chức năng | Input đầy đủ (Headers / Params / Body) | Output thành công (Status & Response data) | Quyền |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/cinemas` | Liệt kê cinemas | query: `page`, `pageSize` | 200 `{ items: [...], pagination }` | Admin |
| POST | `/api/v1/admin/cinemas` | Tạo cinemas | body: { `name`*, `address`*, `status`* } | 201 `{"id":"00000000-0000-4000-8000-000000000003","name":"Cinema Quận 1","address":"Quận 1, TP HCM","status":"active", ...}` | Admin |
| GET | `/api/v1/admin/cinemas/{id}` | Đọc chi tiết cinemas | path: `id` | 200 `{"id":"00000000-0000-4000-8000-000000000003","name":"Cinema Quận 1","address":"Quận 1, TP HCM","status":"active", ...}` | Admin |
| PUT | `/api/v1/admin/cinemas/{id}` | Cập nhật cinemas | path: `id`; body: { `name`*, `address`*, `status`* } | 200 `{"id":"00000000-0000-4000-8000-000000000003","name":"Cinema Quận 1","address":"Quận 1, TP HCM","status":"active", ...}` | Admin |
| DELETE | `/api/v1/admin/cinemas/{id}` | Xóa nếu chưa tham chiếu hoặc trả 409 | path: `id` | 200 `{"id":"00000000-0000-4000-8000-000000000003","deleted":true}` | Admin |
| GET | `/api/v1/admin/auditoriums` | Liệt kê auditoriums | query: `cinemaId`, `page`, `pageSize` | 200 `{ items: [...], pagination }` | Admin |
| POST | `/api/v1/admin/auditoriums` | Tạo auditoriums | body: { `cinemaId`*, `name`*, `status`* } | 201 `{"id":"00000000-0000-4000-8000-000000000004","cinemaId":"00000000-0000-4000-8000-000000000003","name":"Phòng 1","status":"active", ...}` | Admin |
| GET | `/api/v1/admin/auditoriums/{id}` | Đọc chi tiết auditoriums | path: `id` | 200 `{"id":"00000000-0000-4000-8000-000000000004","cinemaId":"00000000-0000-4000-8000-000000000003","name":"Phòng 1","status":"active", ...}` | Admin |
| PUT | `/api/v1/admin/auditoriums/{id}` | Cập nhật auditoriums | path: `id`; body: { `cinemaId`*, `name`*, `status`* } | 200 `{"id":"00000000-0000-4000-8000-000000000004","cinemaId":"00000000-0000-4000-8000-000000000003","name":"Phòng 1","status":"active", ...}` | Admin |
| DELETE | `/api/v1/admin/auditoriums/{id}` | Xóa nếu chưa tham chiếu hoặc trả 409 | path: `id` | 200 `{"id":"00000000-0000-4000-8000-000000000004","deleted":true}` | Admin |
| GET | `/api/v1/admin/seats` | Liệt kê seats | query: `auditoriumId`, `page`, `pageSize` | 200 `{ items: [...], pagination }` | Admin |
| POST | `/api/v1/admin/seats` | Tạo seats | body: { `auditoriumId`*, `rowLabel`*, `seatNumber`*, `kind`*, `x`*, `y`*, `isActive`*, `segmentNo`* } | 201 `{"id":"00000000-0000-4000-8000-000000000007","auditoriumId":"00000000-0000-4000-8000-000000000004","rowLabel":"A","seatNumber":1, ...}` | Admin |
| GET | `/api/v1/admin/seats/{id}` | Đọc chi tiết seats | path: `id` | 200 `{"id":"00000000-0000-4000-8000-000000000007","auditoriumId":"00000000-0000-4000-8000-000000000004","rowLabel":"A","seatNumber":1, ...}` | Admin |
| PUT | `/api/v1/admin/seats/{id}` | Cập nhật seats | path: `id`; body: { `auditoriumId`*, `rowLabel`*, `seatNumber`*, `kind`*, `x`*, `y`*, `isActive`*, `segmentNo`* } | 200 `{"id":"00000000-0000-4000-8000-000000000007","auditoriumId":"00000000-0000-4000-8000-000000000004","rowLabel":"A","seatNumber":1, ...}` | Admin |
| DELETE | `/api/v1/admin/seats/{id}` | Xóa nếu chưa tham chiếu hoặc trả 409 | path: `id` | 200 `{"id":"00000000-0000-4000-8000-000000000007","deleted":true}` | Admin |
| GET | `/api/v1/admin/genres` | Liệt kê genres | query: `page`, `pageSize` | 200 `{ items: [...], pagination }` | Admin |
| POST | `/api/v1/admin/genres` | Tạo genres | body: { `name`* } | 201 `{"id":"00000000-0000-4000-8000-000000000006","name":"Phiêu lưu"}` | Admin |
| GET | `/api/v1/admin/genres/{id}` | Đọc chi tiết genres | path: `id` | 200 `{"id":"00000000-0000-4000-8000-000000000006","name":"Phiêu lưu"}` | Admin |
| PUT | `/api/v1/admin/genres/{id}` | Cập nhật genres | path: `id`; body: { `name`* } | 200 `{"id":"00000000-0000-4000-8000-000000000006","name":"Phiêu lưu"}` | Admin |
| DELETE | `/api/v1/admin/genres/{id}` | Xóa nếu chưa tham chiếu hoặc trả 409 | path: `id` | 200 `{"id":"00000000-0000-4000-8000-000000000006","deleted":true}` | Admin |
| GET | `/api/v1/admin/movies` | Liệt kê movies | query: `page`, `pageSize` | 200 `{ items: [...], pagination }` | Admin |
| POST | `/api/v1/admin/movies` | Tạo movies | body: { `title`*, `slug`*, `synopsis`*, `posterUrl`*, `durationMinutes`*, `ageRating`*, `releaseDate`*, `genreIds`*, `status`*, `trailerUrl` } | 201 `{"id":"00000000-0000-4000-8000-000000000005","title":"Mặt Trời","slug":"mat-troi","synopsis":"Phim mẫu", ...}` | Admin |
| GET | `/api/v1/admin/movies/{id}` | Đọc chi tiết movies | path: `id` | 200 `{"id":"00000000-0000-4000-8000-000000000005","title":"Mặt Trời","slug":"mat-troi","synopsis":"Phim mẫu", ...}` | Admin |
| PUT | `/api/v1/admin/movies/{id}` | Cập nhật movies | path: `id`; body: { `title`*, `slug`*, `synopsis`*, `posterUrl`*, `durationMinutes`*, `ageRating`*, `releaseDate`*, `genreIds`*, `status`*, `trailerUrl` } | 200 `{"id":"00000000-0000-4000-8000-000000000005","title":"Mặt Trời","slug":"mat-troi","synopsis":"Phim mẫu", ...}` | Admin |
| DELETE | `/api/v1/admin/movies/{id}` | Xóa nếu chưa tham chiếu hoặc trả 409 | path: `id` | 200 `{"id":"00000000-0000-4000-8000-000000000005","deleted":true}` | Admin |
| GET | `/api/v1/admin/price-rules` | Liệt kê price-rules | query: `cinemaId`, `page`, `pageSize` | 200 `{ items: [...], pagination }` | Admin |
| POST | `/api/v1/admin/price-rules` | Tạo price-rules | body: { `cinemaId`*, `format`*, `seatKind`*, `amountVnd`*, `active`* } | 201 `{"id":"00000000-0000-4000-8000-000000000020","cinemaId":"00000000-0000-4000-8000-000000000003","format":"2D","seatKind":"standard", ...}` | Admin |
| GET | `/api/v1/admin/price-rules/{id}` | Đọc chi tiết price-rules | path: `id` | 200 `{"id":"00000000-0000-4000-8000-000000000020","cinemaId":"00000000-0000-4000-8000-000000000003","format":"2D","seatKind":"standard", ...}` | Admin |
| PUT | `/api/v1/admin/price-rules/{id}` | Cập nhật price-rules | path: `id`; body: { `cinemaId`*, `format`*, `seatKind`*, `amountVnd`*, `active`* } | 200 `{"id":"00000000-0000-4000-8000-000000000020","cinemaId":"00000000-0000-4000-8000-000000000003","format":"2D","seatKind":"standard", ...}` | Admin |
| DELETE | `/api/v1/admin/price-rules/{id}` | Xóa nếu chưa tham chiếu hoặc trả 409 | path: `id` | 200 `{"id":"00000000-0000-4000-8000-000000000020","deleted":true}` | Admin |
| GET | `/api/v1/admin/combos` | Liệt kê combos | query: `cinemaId`, `page`, `pageSize` | 200 `{ items: [...], pagination }` | Admin |
| POST | `/api/v1/admin/combos` | Tạo combos | body: { `cinemaId`*, `name`*, `priceVnd`*, `active`* } | 201 `{"id":"00000000-0000-4000-8000-000000000010","cinemaId":"00000000-0000-4000-8000-000000000003","name":"Combo Bắp Nước","priceVnd":65000, ...}` | Admin |
| GET | `/api/v1/admin/combos/{id}` | Đọc chi tiết combos | path: `id` | 200 `{"id":"00000000-0000-4000-8000-000000000010","cinemaId":"00000000-0000-4000-8000-000000000003","name":"Combo Bắp Nước","priceVnd":65000, ...}` | Admin |
| PUT | `/api/v1/admin/combos/{id}` | Cập nhật combos | path: `id`; body: { `cinemaId`*, `name`*, `priceVnd`*, `active`* } | 200 `{"id":"00000000-0000-4000-8000-000000000010","cinemaId":"00000000-0000-4000-8000-000000000003","name":"Combo Bắp Nước","priceVnd":65000, ...}` | Admin |
| DELETE | `/api/v1/admin/combos/{id}` | Xóa nếu chưa tham chiếu hoặc trả 409 | path: `id` | 200 `{"id":"00000000-0000-4000-8000-000000000010","deleted":true}` | Admin |

#### REST nội bộ giữa ba dịch vụ

| Method | Endpoint | Chức năng | Input đầy đủ (Headers / Params / Body) | Output thành công (Status & Response data) | Quyền |
|---|---|---|---|---|---|
| POST | `/api/v1/internal/payment-events` · Core | Nhận webhook thanh toán hoặc hoàn tiền | header `X-Webhook-Timestamp`*; header `X-API-Key`*; header `X-Webhook-Signature`*; body JSON | 200 `{"accepted":true}` | Payment service · payment-events:write |
| POST | `/api/v1/internal/payments` · Payment | Core yêu cầu tạo giao dịch | header `X-API-Key`*; body: { `attemptRef`*, `bookingRef`*, `amountVnd`*, `currency`*, `expiresAt`* } | 201 `{"id":"00000000-0000-4000-8000-000000000014","attemptRef":"00000000-0000-4000-8000-000000000013","bookingRef":"00000000-0000-4000-8000-000000000012","amountVnd":160000, ...}` | Core service · payments:create |
| POST | `/api/v1/internal/payments/{paymentId}/simulations` · Payment | Core yêu cầu mô phỏng kết quả | header `X-API-Key`*; path: `paymentId`; body: { `outcome`* } | 202 `{"id":"00000000-0000-4000-8000-000000000014","status":"processing"}` | Core service · payments:simulate · demo only |
| POST | `/api/v1/internal/payments/{paymentId}/refunds` · Payment | Core yêu cầu hoàn tiền giả lập | header `X-API-Key`*; path: `paymentId`; body: { `refundRef`*, `amountVnd`*, `reason`* } | 202 `{"refundId":"00000000-0000-4000-8000-000000000015","refundRef":"00000000-0000-4000-8000-000000000016","status":"pending", ...}` | Core service · payments:refund |
| POST | `/api/v1/internal/notifications` · Notification | Đưa email vào hàng gửi theo mẫu | header `Idempotency-Key`*; header `X-API-Key`*; body JSON | 200 `{"id":"00000000-0000-4000-8000-000000000018","status":"sent","providerMessageId":"demo-provider-message-id", ...}` | Core service · notifications:send |

**Chi tiết tích hợp**

- Public đọc phim/lịch/sơ đồ ghế. Guest dùng X-Guest-Session + Idempotency-Key khi tạo hold, nhận holdToken, gửi X-Hold-Token khi đổi/nhả hoặc tạo đơn. PATCH dùng expectedVersion, tạo booking dùng holdVersion để tránh đặt nhầm ghế. Tạo đơn trả mã tra cứu. Guest gửi mã trong body khi tra cứu và trong `X-Booking-Code` khi thao tác trên đơn. Client giữ mã trong bộ nhớ cho phiên checkout và cho phép người dùng nhập lại từ email. Log loại trừ các mã, token và contact. Lookup trả dữ liệu vé tối thiểu và được giới hạn tần suất.
- Booking tổng 0 xác nhận ngay và bỏ qua Payment; booking pending có thể hủy ngay, đơn free confirmed hủy đúng policy không refund. Sau khi tạo payment, giao diện demo gửi kết quả mô phỏng qua Core, rồi polling `GET /bookings/{bookingId}` với tài khoản hoặc `POST /bookings/lookup` với guest. Core đổi trạng thái sau khi xác minh webhook; failed kết thúc booking và nhả ghế, không retry thanh toán trên cùng booking. Hai kết quả mô phỏng là `succeeded` và `failed`. API mô phỏng chỉ mở khi bật cấu hình demo. Email vé chứa QR của từng ghế; Guest lookup và Customer detail hiển thị lại QR khi valid/confirmed; Staff/Manager/Admin không nhận raw QR từ DTO vận hành. Mẫu email xác thực Customer và đặt lại mật khẩu dùng trường `data.actionUrl`; mẫu vé dùng `bookingId`, `bookingCode` và `tickets`.
- Core cấp JWT 15 phút, xác minh thuật toán/chữ ký, `iss`, `aud`, `exp`; refresh là chuỗi ngẫu nhiên lưu hash, xoay liên tục và phát hiện dùng lại. Dùng cookie `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`. Xác minh Origin ở endpoint dùng cookie. Khi triển khai, đặt SPA và Core cùng site HTTPS, ưu tiên reverse proxy qua cùng origin. Trong phát triển, cấu hình frontend/API nhất quán về hostname. Kiểm tra refresh thật trong môi trường HTTPS. Phân quyền theo vai trò, phạm vi rạp và sở hữu tài nguyên ngay tại server.
- Nội bộ gửi token dịch vụ ký Ed25519, kiểm `aud`, `scope`, thời hạn tối đa 60 giây và API key riêng cho từng kết nối. Webhook dùng HMAC SHA256 hex(timestamp ASCII + '.' + raw body bytes), timestamp epoch seconds, attemptRef Core và paymentId Payment tách biệt, kiểm thời gian tối đa 5 phút, so sánh chữ ký thời gian hằng, chống lặp theo event ID. Khi retry, ký lại bằng timestamp mới và giữ event ID. Kiểm tra account, key, rate limit, bảo mật thông tin và race condition trong CI.
- Dùng Knex parameter binding, Zod và danh sách sort cho phép. Giới hạn request body, rate-limit theo route, giới hạn PostgreSQL statement timeout và timeout gọi dịch vụ. Trả DTO theo danh sách trường cho phép và giữ token khỏi log. Các endpoint thay đổi quyền, tạo đơn và webhook cần test nhánh lỗi theo mục bảo mật của đề.

## 3. Khung cấu hình mẫu & Cấu trúc thư mục (Project Skeleton & Config)

Dùng **monorepo** để một PR có thể sửa hợp đồng API, mock và module phụ trách cùng lúc. Cây dưới mô tả đích tổ chức. Gói starter đã có entry point, cấu hình, OpenAPI, mock, kết nối DB, error middleware và Axios. Các thư mục feature, migration và test được tạo khi nhóm thực hiện module.

```text
cinema-starter/
├── .env.example
├── .gitignore
├── docker-compose.yml
├── package.json
├── README.md
├── .github/workflows/verify.yml            # T1 smoke, T2 mở rộng
├── contracts/
│   ├── openapi.core.json
│   ├── openapi.payment.json
│   └── openapi.notification.json
├── packages/server/
│   ├── db.js
│   └── http.js
├── services/
│   ├── api/                               # Express 5 · Core
│   │   ├── README.md
│   │   ├── src/server.js
│   │   ├── src/modules/                   # auth, users, catalog, showtimes,
│   │   │                                  # booking, tickets, reporting
│   │   ├── db/{migrations,seeds}/
│   │   └── test/
│   ├── payment/                           # Express 5 · Payment simulator
│   │   ├── README.md
│   │   ├── src/server.js
│   │   ├── src/modules/                   # payments, refunds, webhooks
│   │   ├── db/{migrations,seeds}/
│   │   └── test/
│   └── notification/                      # Express 5 · SMTP/templates
│       ├── README.md
│       ├── src/server.js
│       ├── src/modules/                   # jobs, email, qr
│       ├── db/{migrations,seeds}/
│       └── test/
├── apps/web/                              # React 19/Vite SPA do AI tạo
│   ├── .env.example
│   ├── vercel.json.example
│   └── src/
│       ├── api/client.js
│       ├── app/                           # Router, providers, layout
│       ├── features/                      # auth, catalog, checkout, profile, operations
│       └── components/
├── scripts/mock.mjs
└── tests/e2e/                             # Playwright
```

Trong từng feature backend, tách `routes → controller → service → repository`. Route/controller xác thực và xử lý HTTP, service giữ quy tắc nghiệp vụ và biên giao dịch, repository xử lý Knex. Zod schema và ví dụ được dùng để cập nhật OpenAPI 3.1 đồng bộ khi tích hợp. Trang chia sẻ SSR có thể là route Express riêng trả HTML đã escape; React Router chạy SPA theo Data Router.

### Chạy mock và cấu hình local

```bash
npm run mock
# Core: http://localhost:4010/api/v1
# Payment: http://localhost:4011/api/v1
# Notification: http://localhost:4012/api/v1
curl http://localhost:4010/api/v1/movies
curl -X POST 'http://localhost:4010/api/v1/showtimes/st1/holds?__status=409'
```

Đặt `VITE_API_BASE_URL=http://localhost:4010/api/v1` trong môi trường khi dựng SPA từ mock. Mock phục vụ fixture tĩnh từ OpenAPI và chọn mẫu lỗi qua `__status`. API mock bỏ qua kiểm tra quyền, cookie, body và bộ lọc nghiệp vụ. Khi cần mô phỏng đổi ghế, chuyển đơn hoặc phân quyền thật, chạy backend và dữ liệu seed theo từng luồng. Tất cả cổng mock dành cho môi trường phát triển.

```bash
cp .env.example .env
docker compose up -d
npm install
npm run dev:api
# Chạy ở các terminal riêng khi cần
npm run dev:payment
npm run dev:notification
curl http://localhost:3000/health
```

Compose mặc định chạy một PostgreSQL chứa ba schema. Thêm `--profile mail` để chạy Mailpit local. Ba Express chạy qua Node 22+ với health check, logging và chuẩn lỗi. Khi hoàn tất nghiệp vụ, N5 bổ sung Dockerfile, migration/seed lúc khởi tạo và cấu hình chạy cả ba Express cùng SPA bằng một lệnh Compose theo yêu cầu nộp. Mailpit dùng SMTP cổng 1025, giao diện đọc thư tại `http://localhost:8025`.

`.env.example` ở gốc chứa URL DB từng dịch vụ, cổng, Origin, JWT/cookie, thông số giữ/hủy, giới hạn request, URL nội bộ, khóa dịch vụ và SMTP. `apps/web/.env.example` chỉ có `VITE_API_BASE_URL`. Khóa mẫu để trống cho luồng nghiệp vụ. Trên cloud, cấp kho bí mật riêng và kiểm tra cấu hình bắt buộc khi khởi động từng dịch vụ sau khi module auth và liên dịch vụ được kết nối.

### Triển khai Vercel → Render → Supabase

| Thành phần | Cấu hình dự kiến | Kiểm tra sau triển khai |
|---|---|---|
| **Vercel · React/Vite** | Root Directory `apps/web`, framework Vite, đầu ra `dist`. Đặt `VITE_API_BASE_URL=/api/v1`. Chép `vercel.json.example` thành `vercel.json` và thay hostname Core. Giữ rewrite API và trang chia sẻ trước fallback SPA. | Mở trực tiếp URL chi tiết phim, thử trang chia sẻ, lưu cookie khi đăng nhập, tải lại và kiểm tra refresh, logout. |
| **Render · Core** | Tạo Node Web Service, dùng gốc monorepo, Build `npm install` ở bản khung hoặc `npm ci` sau khi có lockfile, Start `npm start`. Đặt `NODE_ENV=production`, `WEB_ORIGIN` đúng origin Vercel, `CORE_DATABASE_URL`, URL Payment/Notification và khóa Core. Health check `/health`. | Core kết nối đúng Supabase, Swagger UI công khai sau khi lắp module docs, các route API qua Vercel trả JSON. |
| **Render · Payment / Notification** | Tạo hai Web Service từ cùng repo. Dùng `npm run start:payment` và `npm run start:notification`. Cấp URL DB, API key và token dịch vụ theo đúng thành phần. Payment gọi webhook trực tiếp tới Core Render. Notification nhận cấu hình gửi email. | Thanh toán giả lập tạo vé đúng một lần. Email xác thực và vé QR đến địa chỉ demo. Kiểm tra `/health` từng dịch vụ. |
| **Supabase · PostgreSQL** | Một project Free, ba schema với ba role runtime giới hạn quyền. Lấy URL **Session pooler** từ mục Connect khi cần IPv4. Dùng role giới hạn quyền, TLS xác minh chứng thư và Knex pool nhỏ, khởi điểm 3 kết nối/instance. Chạy migration cho từng DB, sau đó seed dữ liệu demo. | Cả ba health check truy vấn được DB. Role của mỗi dịch vụ chỉ có quyền với dữ liệu của dịch vụ đó. Không có URL DB hoặc mật khẩu trong bundle Vercel. |

Mẫu này để browser gọi `/api/v1` trên chính miền Vercel qua rewrite sang Core Render. Cookie refresh dùng `Secure; HttpOnly; SameSite=Strict`, không đặt thuộc tính `Domain`; Core kiểm tra `Origin` cho các yêu cầu dùng cookie. Đặt `WEB_ORIGIN` theo đúng URL bản demo, dùng một hostname nhất quán khi thử đăng nhập và refresh. Payment và Notification gọi qua URL Render với xác thực dịch vụ; browser chỉ gọi Core.

**Các bước đưa lên cloud**

1. Tạo một project Supabase Free, N5 chạy baseline đích cả ba schema/role và runner do N2 bàn giao, không dùng starter cũ làm schema đích. Lấy URL Session Pooler và cấu hình TLS. Dùng username riêng theo role ở từng dịch vụ. Trong Render đặt URL tương ứng cho mỗi dịch vụ, `DB_SSL_MODE=verify-full` và `DB_POOL_MAX=3`. Nếu CA của endpoint không nằm trong trust store của Node, đặt `DB_SSL_CA_FILE` tới CA đúng cho endpoint.
2. Tạo ba dịch vụ Render. Mỗi dịch vụ lắng nghe `PORT` do Render cấp, dùng `0.0.0.0`. Điền toàn bộ biến cho các module đã tích hợp theo `.env.example`, chạy migration/seed và kiểm tra health. Dùng các URL HTTPS thật để điền `CORE_BASE_URL`, `PAYMENT_BASE_URL` và `NOTIFICATION_BASE_URL` tùy phía gọi. Các URL nội bộ có hậu tố `/api/v1`.
3. Deploy SPA lên Vercel từ `apps/web`, thay hostname Core trong rewrite và chạy thử refresh cookie, liên kết vào thẳng trang phim, phát trailer, thanh toán giả lập và email QR. N5 ghi URL SPA/Swagger vào README, dùng đúng môi trường này để quay video báo cáo.

**Phương án Free đã chốt.** Notification gửi qua Resend HTTPS đến inbox demo; Mailpit phục vụ local. Xem [runbook](../runbooks/deploy-free-and-email.md) để thiết lập role, biến môi trường và chạy email thử.

Tài liệu triển khai: [Vercel Rewrites](https://vercel.com/docs/routing/rewrites), [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite), [Render Express](https://render.com/docs/deploy-node-express-app), [Render Free](https://render.com/docs/free), [Render SMTP](https://render.com/articles/can-i-send-email-over-smtp-from-render), [Supabase Connect](https://supabase.com/docs/guides/database/connecting-to-postgres), [Supabase Billing FAQ](https://supabase.com/docs/guides/platform/billing-faq).

### API response và Global Error Handling

`send(res, 201, payload)` trả HTTP 201 và JSON:

```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": { "id": "h1", "expiresAt": "2026-12-20T11:05:00Z" }
}
```

`throw new AppError(409, "SEAT_UNAVAILABLE", "Ghế đã được giữ")` trả HTTP 409:

```json
{
  "success": false,
  "statusCode": 409,
  "message": "Ghế đã được giữ",
  "error": { "code": "SEAT_UNAVAILABLE", "details": [] },
  "requestId": "req_demo"
}
```

`packages/server/http.js` đăng ký middleware lỗi cuối pipeline. Zod lỗi → 422, JSON sai → 400, body quá lớn → 413, tài nguyên không có/không thuộc người dùng khi cần che sự tồn tại → 404, lỗi bất ngờ → 500. Lỗi nghiệp vụ khác dùng 401, 403, 409 hoặc 429. Mọi response có header `X-Request-Id`. Trong bản tích hợp, truyền mã tương quan đã xác minh sang các dịch vụ nội bộ.

`packages/server/db.js` tạo Knex pool riêng theo biến môi trường của dịch vụ. `apps/web/src/api/client.js` giữ access token trong bộ nhớ, dùng Axios client riêng cho cookie, ghép các lần refresh đồng thời trong cùng tab và chỉ thử lại request một lần. Gọi `restoreSession()` khi khởi tạo app. Các form dùng trực tiếp `error.code` và `error.details`; khi refresh thất bại, router xử lý trạng thái phiên hết hạn. POST có thể được thử lại cần giữ nguyên `Idempotency-Key`.

## 4. Quy tắc làm việc nhóm trên Git (Git Workflow)

| Nội dung | Quy tắc |
|---|---|
| Nhánh chính | Bảo vệ `main`. Chỉ đưa thay đổi vào qua PR, có ít nhất một người review và CI xanh. Dùng nhánh ngắn theo task. |
| Đặt tên nhánh | `feat/booking-seat-hold`, `fix/payment-event-retry`, `test/booking-race`, `docs/openapi-contract`, `chore/compose-local`. |
| Commit | Conventional Commits theo `type(scope): mô tả ngắn`. Ví dụ `feat(booking): reserve seats atomically`, `fix(auth): rotate refresh sessions`, `test(payment): cover duplicate webhook events`. |
| PR | Gắn issue, mô tả thay đổi, cách chạy test, ảnh hưởng đến API/migration và biến cấu hình. PR sửa hợp đồng cập nhật OpenAPI, ví dụ và mock cùng lúc. |
| Review theo phụ thuộc | Trong Tuần 2–3, mỗi task ghi **Được review bởi** và **Chịu trách nhiệm review** cùng Task ID/link và phạm vi cụ thể ở [phiếu Tuần 2](../notes/task-briefs/tuan-2.md) và [Tuần 3](../notes/task-briefs/tuan-3.md); N2/N3 review chéo check-in/cancellation/locking. GitHub PR review/comment phải có nhận xét đúng phạm vi và SHA; không yêu cầu rà toàn bộ task owner. Phải có người khác duyệt PR và CI xanh, file shared do owner sửa. |
| Migration và môi trường | Migration có tên và thứ tự rõ ràng. Migration đã merge được sửa bằng migration tiếp theo. Commit lockfile sau khi cài dependency. Commit `.env.example`; cấu hình thật đi qua biến môi trường/secret. |
| CI trên mỗi PR | Lint/format, Vitest/Supertest với DB test, React Testing Library, Playwright trên Compose và kiểm tra OpenAPI 3.1. Xuất coverage `services/api`, chạy `npm audit` và kiểm tra dữ liệu bí mật trong repo/bundle. |
| Merge và chứng minh đóng góp | Squash merge từng PR và giữ Conventional Commit cho tiêu đề squash. Mỗi thành viên mở PR bằng tài khoản mình, có lịch sử commit và ghi nhận co-author nếu cùng làm. Sau merge, xóa nhánh task. |
| Phát hành | Tạo tag `v0.1.0` khi 5 luồng chạy trên cloud, có seed, Swagger UI, kết quả CI và checklist nộp. |

Ví dụ thực hiện một task:

```bash
git switch main
git pull --ff-only
git switch -c feat/booking-seat-hold
git add services/api contracts
git commit -m "feat(booking): reserve seats atomically"
git push -u origin feat/booking-seat-hold
```

---

## Phụ lục A — Phạm vi mở rộng Cộng đồng (Bài viết, Cảm xúc & Bình luận)

> **Trạng thái:** Chờ các thành viên duyệt trước khi triển khai code. Chi tiết đầy đủ và danh sách hạng mục cần chốt (`R1`–`R6`) xem tại [Phụ lục Cộng đồng](phu-luc-cong-dong-bai-viet.md).

### A.1. Tóm tắt tích hợp vào hệ thống

- **CSDL (`cinema_core`):** Bổ sung 3 bảng `posts`, `post_reactions`, `post_comments` qua migration mới `database/006_community_posts.sql` (chi tiết ở [Database Contract — Phụ lục A](database-contract.md#phụ-lục-a--csdl-cộng-đồng-mở-rộng)). Không thay đổi 26 bảng cũ.
- **Core API (`/api/v1`):** Bổ sung 11 endpoint cho bài viết, cảm xúc (6 loại), bình luận và trả lời 1 cấp (chi tiết ở [API Contract — Phụ lục A](api-contract.md#phụ-lục-a--api-cộng-đồng-mở-rộng)). Không ảnh hưởng Payment và Notification service.
- **Front-end SPA:** Bổ sung route `/community` (và tùy chọn `/community/:postId`) theo mô hình TanStack Query + `SessionContext` hiện có (chi tiết ở [Kiến trúc N5 — Phụ lục A](kien-truc-nen-tang-n5.md#phụ-lục-a--front-end-cho-tính-năng-cộng-đồng)).
- **Tiêu chí nghiệm thu & CI:** Quy định tại [Yêu cầu & Nghiệm thu — Phụ lục A](yeu-cau-bat-buoc-va-nghiem-thu.md#phụ-lục-a--tiêu-chí-nghiệm-thu-tính-năng-cộng-đồng).

### A.2. Quy trình phối hợp trước khi code

1. Nhóm rà soát và xác nhận 6 quyết định (`R1`–`R6`) trong [Phụ lục Cộng đồng](phu-luc-cong-dong-bai-viet.md#2-các-điểm-cần-thành-viên-duyệt-trước-khi-code-review-checklist) — đặc biệt là **R4** (URL ảnh vs upload) và **R5** (Phương án OpenAPI/CI).
2. Sau khi chốt, mới tiến hành viết migration `006_community_posts.sql`, module backend `services/api/src/modules/community/`, UI `apps/web/src/features/community/` và test kèm theo.

