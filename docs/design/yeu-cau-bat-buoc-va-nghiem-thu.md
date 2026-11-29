# Phụ lục kế hoạch: đối chiếu yêu cầu bắt buộc và tiêu chí nghiệm thu

Trạng thái: **draft để nhóm review**, không phải minh chứng đã triển khai. Đối chiếu đề Cinema Ticket Booking System, mục 1, 2–2.3, 3.1–3.5, 4.1–4.2; baseline main `6e877e5`. Phạm vi chỉ tính cơ bản: Payment giả lập, đồng bộ ghế bằng polling, đăng nhập email/mật khẩu. Không yêu cầu Google Login, WebSocket, cổng thanh toán ngoài, LLM hay autocannon (mở rộng). Giữ React SPA + 3 Express REST service, một PostgreSQL với 3 schema nghiệp vụ và role runtime riêng, Vercel/Render/Supabase. Không thay SQL, JSON contract hoặc code trong nhánh tài liệu này.

Đọc cùng [thiết kế](thiet-ke-cinema-ticket-booking.md), [audit](../notes/audit/khoang-trong-thiet-ke-va-free.md) và phiếu [T1](../notes/task-briefs/tuan-1.md), [T2](../notes/task-briefs/tuan-2.md), [T3](../notes/task-briefs/tuan-3.md), [T4](../notes/task-briefs/tuan-4.md). Các AC bổ sung ở từng phiếu là phần tăng độ rõ của task hiện hữu, không thay thế AC cũ. Mã DB/API/TECH/SEC/QA/REP dùng để truy vết.

## 1. Công nghệ và đầu ra bắt buộc

| Mã | Yêu cầu đề | Kế hoạch và nghiệm thu | Chủ trì / mốc |
|---|---|---|---|
| TECH-01 | React 19, Vite, JavaScript ES2023/JSX | Build sạch bằng lockfile, không đổi TS nếu chưa đồng thuận; giữ SPA. | N5 T1–2 |
| TECH-02 | React Router 8 Data Router | Nâng starter v7 lên React Router 8.x ổn định trong T2, giữ Data Router (SPA); npm lockfile phải resolve major 8. Kiểm tra Node >=22.22 và React/React DOM >=19.2.7 (hoặc mức tối thiểu cao hơn do bản 8.x đã chọn yêu cầu); đồng bộ local/CI/cloud. Theo [hướng dẫn nâng v7→v8](https://reactrouter.com/upgrading/v7), dùng react-router và react-router/dom, rà breaking changes; route objects, loader/action, nested routes, error/loading, reload URL và lazy route. AC: npm ci, build, smoke navigation/loader/action, URL trực tiếp và protected routes khi Auth sẵn sàng. Chưa đổi dependency trên nhánh tài liệu. | N5 T1–3 |
| TECH-03 | TanStack Query 5 | QueryClientProvider; keys chứa filter/page; cache/invalidate sau mutation, polling ghế khi chọn, dừng khi rời trang; không nhân đôi server state trong Context. | N5 T2, N2/N3 T3 review |
| TECH-04 | HTML5/CSS3 Flexbox/Grid, Tailwind 4, shadcn/ui, Recharts | Bộ component shadcn được sao chép/tùy biến, theme/spacing thống nhất; SeatMap grid, dashboard Recharts thực dùng dữ liệu report. | N5 T2–3, N2/N3 review |
| TECH-05 | react-hook-form + @hookform/resolvers + Zod 4 | Form có label, validate client và hiển thị lỗi server; chọn RHF theo đề, không dùng Formik song song. | N5 T2–3, N1/N3 review |
| TECH-06 | Context + useReducer theo Flux, component/hooks | Booking reducer thuần, action chọn/nhả/reset ghế và combo; Auth Context quản lý session UI; server state Query, filter URL, state cục bộ UI; custom hook quản lý lifecycle, cleanup polling. | N5 T1–3, N3 review |
| TECH-07 | Node 22 LTS trở lên, Express 5, ES modules, MVC, 3 services REST | Giữ starter; route/controller → service → repository; domain rule trong service, không truy vấn chéo schema runtime; health từng service. | N1–N4 T2, N5 T2 |
| TECH-08 | PostgreSQL 17, Knex 3 query builder/migration/seed | Quy trình DB-01; không đổi ORM nếu chưa được giảng viên đồng ý. PostgreSQL local 17, xác minh phiên bản cloud. | N2/N5 T1–2 |
| TECH-09 | Zod 4 dùng chung FE/BE, zod-to-openapi, swagger-ui-express, Redocly CLI, OpenAPI 3.1 | Package schema dùng chung, đăng ký path/request/response; sinh 3 spec từ schema và metadata route; CI lint và phát hiện drift; mock đọc spec sinh ra; không chỉ viết JSON tay. | N5 T1–2, N1–N4 sở hữu schema/path |
| TECH-10 | bcrypt, jose, cookie-parser, helmet, cors, express-rate-limit | N1 dùng bcrypt/jose/cookie-parser; N5/N1 chuẩn middleware helmet/cors/rate-limit; kiểm thử SEC bên dưới. | N1/N5 T2 |
| TECH-11 | Docker, env, health, logging, cloud | Dockerfile + compose chạy SPA/3 Express/PG, tự migrate/seed, Mailpit tùy chọn; request ID xuyên REST, env validation, không secret trong repo, public SPA/Swagger HTTPS. | N5 T2–4, N4 review |

## 2. Khoảng trống database cần chốt trước khi sửa contract

26 bảng hiện tại đã bao phủ thực thể chính; không thêm bảng thống kê, Redis hoặc schema mới. Những phương án dưới đây cần review theo transaction và Business Rules, không phải toàn bộ đều là bảng còn thiếu.

| Mã | Khoảng trống / hiện trạng | Thay đổi đề xuất và AC | Chủ trì |
|---|---|---|---|
| DB-01 | SQL init/seed có sẵn, chưa có runner Knex | T2 dùng migration versioned theo schema, migration role có DDL riêng runtime role; import baseline an toàn (DB mới và DB đã có baseline, không chạy lại CREATE TABLE); seed demo xác định, không seed vào DB thật ngoài chủ ý. AC: migrate DB trống, migrate lại không lỗi, test rollback migration mới trên DB test; compose tự khởi tạo; role A không đọc/ghi schema B. Tránh trùng tiền tố 002 đã dùng cho notification. | N2/N5 |
| DB-02 | Core thiếu cơ chế lưu idempotency tổng quát, dù hold UNIQUE và Payment có key | Đề xuất bảng Core actor_key, operation, idempotency_key, request_hash, trạng thái/kết quả hoặc reference, created_at; UNIQUE(actor_key,operation,key). Guest xác thực hold/booking trước rồi định danh actor; không lưu/log raw credential tùy tiện; nếu replay cần mã guest phải có phương án trả lại an toàn (ví dụ bảo vệ response). AC: cùng key+payload trả kết quả cũ, khác payload 409, đồng thời không tạo 2 booking/payment/refund; kết quả tạo payment qua REST có thể retry/reconcile, không giữ DB transaction qua network call. | N3, N4 review |
| DB-03 | Tiền thu/hoàn trong Core chưa có projection dễ truy vấn | Chuẩn hóa amount_vnd, currency, occurred_at, external_payment_id/refund identity từ event đã xác minh hoặc ledger tương đương; lưu event duy nhất theo eventId và giao dịch kinh tế duy nhất; không suy doanh thu chỉ từ status cuối; không join nhân dòng ghế/combo. AC: thu 2 đơn, hoàn 1 đơn, callback trùng, thanh toán thừa được hoàn đều đối soát đúng. Báo cáo theo ngày chiếu VN như thiết kế. | N2/N3/N4 |
| DB-04 | Kho ghế đã có FK ghép, cần snapshot rõ | Tạo showtime_seats khi mở bán, giữ tập vị trí bán và dữ liệu hiển thị lịch sử ổn định (snapshot trường cần thiết hoặc hạn chế sửa layout); không xóa hàng làm đổi mẫu số. AC: sửa sơ đồ phòng sau mở bán không đổi sức chứa suất cũ; ghế đôi tính một vị trí bán theo thiết kế. | N2/N3 |
| DB-05 | Constraint không thay thế rule nghiệp vụ | Combo đúng rạp và active, hold cùng chủ đơn, cùng suất, giá server snapshot; chỉ một payment được dùng xác nhận booking; QR unique/check-in unique; khóa thứ tự nhất quán, rollback toàn bộ. AC: combo rạp khác, giữ ghế sai chủ, hai payment success, hủy/check-in đồng thời đều xử lý đúng; không phát vé trùng. | N3, N2/N4 review |
| DB-06 | Outbox/webhook delivery có processing nhưng cần phục hồi | Định nghĩa lease/claimed_until hoặc cơ chế tương đương (notification đã có cơ chế xử lý cần tái sử dụng), retry có giới hạn; không hứa exactly-once email nếu nhà cung cấp không bảo đảm; chống trùng enqueue và event, dùng provider idempotency nếu hỗ trợ. AC: tiến trình chết sau claim, retry lấy lại job; lỗi gửi không mất booking; event lặp không tạo thêm vé/job. | N4/N3 |
| DB-07 | Index/fixture và hiệu năng | Kiểm tra index filter/sort/join, expiry, report, pagination, pool và statement_timeout; fixture 2 rạp, role, 3 loại ghế, các trạng thái, refund/check-in. AC: EXPLAIN ANALYZE có dữ liệu/kích thước/điều kiện đo, không N+1, list <200ms, seat <100ms mục tiêu dữ liệu mẫu; fixture test độc lập cloud. | N2/N3/N5 |

## 3. Khoảng trống API và quy tắc cần thống nhất

Dùng path tương đối /api/v1 của contract hiện tại. Không thay endpoint đang đủ; đề xuất thay đổi phải được duyệt cùng DB và sửa cả Zod, OpenAPI, mock, test. Chỉ bổ sung endpoint khi quyền/luồng thực sự cần; không coi các đề xuất mới là yêu cầu cứng của đề.

| Mã | Contract / quyết định | AC cần thêm | Chủ trì |
|---|---|---|---|
| API-01 | GET /movies, /movies/suggestions, /showtimes và /showtimes/{showtimeId}/seats | Chốt search/filter, format, ngày/giờ VN, pagination tối đa 100, 422 tham số sai, 200 danh sách rỗng, 404 tài nguyên không tồn tại. FE autocomplete chọn được phim và lọc kết hợp; không trả suất đã đóng/quá giờ cho đặt vé. | N2/N5 |
| API-02 | POST /showtimes/{showtimeId}/holds; DELETE /holds/{holdId} | Chốt ghế lẻ, lối đi, ghế đôi, giới hạn ghế và chống giữ ảo; 5 phút là thông số demo đã đề xuất, không vượt giờ chiếu. Đề xuất giữ cách nhả phiên cũ rồi giữ mới để không thêm endpoint, UI nói rõ mất ghế nếu tranh chấp. Test ghế lẻ, toàn bộ hoặc rollback, hết hạn, sai chủ, sold/held 409. | N3/N2 |
| API-03 | POST /bookings, /bookings/{bookingId}/payments, /cancellations | Chốt DB-02, deadline hold/booking/payment nhất quán; guest dùng X-Hold-Token / X-Booking-Code như contract. Số tiền server tính, không tin client. Chốt retry khi failed, một lần pending tại một thời điểm (đề xuất), hủy toàn đơn chưa sử dụng trước ít nhất 120 phút (mốc demo đề xuất); sai điều kiện 409, sai chủ 404. | N3/N4 |
| API-04 | POST /internal/payments, /internal/payments/{paymentId}/simulations, /refunds; POST /internal/payment-events | Chốt 4 loại event, event identity và payment/refund refs, amount/currency/occurredAt, HMAC raw body; 202 chỉ nhận xử lý, FE đọc booking sau callback. Callback muộn/thừa hoàn tiền, callback trùng không phát thêm vé; refund fail retry, không giải phóng ghế sớm. | N4/N3 |
| API-05 | POST /bookings/lookup, GET /me/bookings, GET /bookings/{bookingId}, GET/PUT /me | Lookup mã sai 404 nhất quán, DTO tối thiểu/masked, rate limit; Customer chỉ đơn mình, autofill hồ sơ nhưng không tự liên kết đơn guest qua email. Bổ sung lỗi 401/403/404/422 theo endpoint; sửa các ví dụ đang thiếu. | N1/N3 |
| API-06 | GET /operations/showtimes; /operations/showtimes/{showtimeId}/attendees; POST /ticket-check-ins | Làm rõ Staff có thể đọc danh sách suất của rạp mình để chọn suất (đề xuất quyền GET, không quyền ghi); QR đúng rạp, đúng thời điểm, một lần. Chốt cửa sổ check-in; thiết kế hiện đề xuất on_sale/started, không tự thêm mốc giờ như yêu cầu cứng. | N2/N3/N1 |
| API-07 | GET /operations/bookings và /operations/bookings/{bookingId}; Admin toàn quyền đặt chỗ | Hiện chỉ có read operations. Nhóm cần duyệt Admin hỗ trợ hủy theo cùng chính sách (đề xuất endpoint operations riêng hoặc mở rộng authorize hiện có, giữ audit actor); Manager chỉ xem đơn rạp mình theo đề, không tự cấp quyền hủy. Không sửa giá/ghế trực tiếp trên đơn đã thanh toán. | N3/N1 |
| API-08 | /operations/showtimes và /status; admin CRUD | Chốt state machine, draft-only sửa/xóa, non-overlap; chưa hỗ trợ hủy suất đã bán vé nếu nhóm chọn scope đơn giản, không giả lập refund hàng loạt. Khi mở bán snapshot kho, khi started/completed không tạo hold. DELETE dữ liệu tham chiếu 409. | N2 |
| API-09 | GET /operations/reports/sales | groupBy movie/cinema/day đáp ứng chiều phim/rạp/thời gian, fromDate/toDate VN, lọc rạp/phim, pagination; định nghĩa netRevenueVnd, ticketCount/soldSeatCount, capacity, occupancyRate và đơn vị (tỉ lệ 0..1), mẫu số 0 xử lý rõ. So khớp DB-03/04, biểu đồ dùng đúng dữ liệu. | N2/N3 |
| API-10 | Auth và /admin/users/{userId}/access | Login sai 401; email verify/reset token một lần và hết hạn; reset/khóa thu hồi refresh toàn bộ, đổi quyền/rạp không cho dùng quyền cũ trên endpoint bảo vệ; chốt xử lý access còn hạn theo SEC-02. Nêu cách cấp quyền staff/manager bằng contract hiện tại. | N1 |
| API-11 | POST /internal/notifications | 3 template, recipient/data validation, idempotency, 200 sent/202 processing, lỗi/retry/lease theo DB-06; email xác thực, reset và QR thật gửi inbox demo; không lộ token trong log. | N4 |
| API-12 | Toàn bộ spec | Chuẩn envelope, HTTP status, input/output/header, 429/413 phù hợp, examples success/error, security scopes; generator và Redocly theo TECH-09, Swagger live khớp route thực thi, mock không thay thế test thật. | N5 + N1–N4 |

## 4. Definition of Done và kiểm thử bắt buộc (áp dụng mỗi PR)

- T1: AC ở mức thiết kế/mock, chốt BR và đánh dấu quyết định còn mở; mock example không chứng minh logic thật. T2–T4: mỗi module PR có implementation (nếu task triển khai), migration/seed khi cần, spec sinh ra, README, test chạy và minh chứng. Không đánh dấu done nếu chỉ test mock cho hành vi nghiệp vụ thật.
- Mỗi PR chạy CI cài lockfile, build FE, Vitest/Supertest/RTL/Playwright trên Compose, lint OpenAPI, npm audit và rà secret. Framework smoke test thiết lập sớm, sau đó mở rộng các luồng theo tiến độ; T4 bắt buộc đủ 5 luồng. Không công bố coverage hay hiệu năng trước khi đo.
- QA-01: >=2 unit case mỗi module; có reducer, ghế lẻ, pricing, verify signature, Zod schema. QA-02: mỗi endpoint chính >=1 thành công và >=1 lỗi (400/401/403/404/409/422 phù hợp) bằng Vitest + Supertest, DB test riêng. QA-03: RTL >=2 component (form hiển thị validation/lỗi server và SeatMap; DataTable nếu làm thêm). QA-04: 5 luồng mục 2.2 trên Docker Compose, API thật. QA-05: coverage services/api >=60%, lưu report.
- QA-06: lazy route, initial bundle <=250 KB gzip, poster lazy + kích thước cố định, cache Query, compression, pool/index/no N+1; đo API danh sách <200ms và ghế <100ms trên dữ liệu mẫu; Lighthouse Performance desktop trang chủ >=80. Ghi số đo, dữ liệu, cách chạy, blocker nếu trượt; autocannon không bắt buộc.
- QA-07: UI mobile-first 360/768/1280, admin từ tablet; label/lỗi cạnh input, keyboard, alt, WCAG AA, loading/success/error/empty, xác nhận thao tác không hoàn tác; Intl VND và Asia/Ho_Chi_Minh. Không chỉ kiểm tra ảnh đẹp.

## 5. Ma trận nghiệm thu bảo mật (đề 3.1)

| Mã | Điều kiện nghiệm thu có minh chứng | Chủ trì |
|---|---|---|
| SEC-01 | JWT 15 phút, chỉ memory, secret env >=32 byte, verify signature/iss/aud/exp/alg whitelist; tamper, expired, alg none →401. | N1 |
| SEC-02 | Refresh random hash; HttpOnly Secure SameSite=Strict Path giới hạn; rotate, reuse 401 và revoke family; logout/reset/lock revoke phù hợp; token quyền cũ không được truy cập trái scope (kiểm trạng thái/quyền hiện hành ở server). | N1 |
| SEC-03 | authorize, scopeToCinema, ownership trên server; customer gọi admin 403, manager rạp A không sửa rạp B, tài nguyên người khác 404, guest code sai 404. | N1/N2/N3 |
| SEC-04 | Knex binding, sort whitelist, Zod mọi input; thử injection q/sort, script ở tên phim/contact; React escape, SSR/email escape. | N2/N3/N4/N5 |
| SEC-05 | Origin check refresh/logout →403 origin lạ; CORS configured origin, không wildcard credentials; test HTTPS same-origin cookie. | N1/N5 |
| SEC-06 | Rate limit global + login/forgot/lookup/hold/check-in →429; body limit →413; pageSize<=100; statement_timeout và timeout REST; chống giữ ảo. | N1/N3/N4/N5 |
| SEC-07 | API key timing-safe; webhook HMAC timestamp/raw body/eventId, sai sig hoặc quá 5 phút →401, replay không xử lý lại; Ed25519 service JWT aud/scope TTL<=60s, aud sai →401, secret tách env. | N4/N3 |
| SEC-08 | DTO whitelist, lookup mask, 500 không lộ stack/DB, không hash/token; helmet CSP/HSTS/nosniff, HTTPS, no-store dữ liệu cá nhân. | N1–N5 |
| SEC-09 | env validation, .env không commit, rà lịch sử Git/log/dist không secret, npm audit CI; không công khai dữ liệu demo nhạy cảm. | N5, cả nhóm |

## 6. FR và bằng chứng nghiệm thu giao diện

N5 vẫn phụ trách tích hợp UI sinh bởi AI như kế hoạch gốc. N1–N4 sở hữu contract và review/acceptance theo module, sửa lỗi module của mình; không mặc định chuyển toàn bộ FE sang họ. AI không phải tiêu chí nghiệm thu.

| Vai trò | Màn hình/chức năng bắt buộc | Bằng chứng |
|---|---|---|
| Guest | Duyệt/tìm phim autocomplete, lọc lịch rạp/ngày/format/giờ, SeatMap thường/VIP/đôi trạng thái cập nhật, giữ ghế/đếm hạn, combo, contact, mock payment success/fail, email QR, tra cứu/hủy bằng code. | E2E guest; test hết hạn/tranh ghế/lookup sai/hủy; ảnh desktop/mobile. |
| Customer | Đăng ký, verify email, login/logout/reset, hồ sơ, checkout autofill, lịch sử/chi tiết/hủy đơn của mình; kế thừa đặt vé. | E2E register + customer checkout; test autofill và ownership. |
| Staff | Chọn suất thuộc rạp, danh sách khán giả, nhập/quét mã QR, kết quả hợp lệ/đã dùng/sai rạp. | E2E vận hành + ca QR lần hai/sai rạp. |
| Manager | Staff + tạo/sửa draft, mở bán, started/completed, xem đơn rạp, dashboard theo chiều phim/rạp/thời gian. | E2E vận hành + report đối soát, sai scope. |
| Admin | Quản trị rạp/phòng/ghế/phim/thể loại/giá/combo/suất/user/đặt chỗ/báo cáo toàn hệ thống. | E2E thiết lập dữ liệu + kiểm quyền, thao tác quản lý booking theo API-07 sau duyệt. |

## 7. Nội dung báo cáo và mốc bàn giao

| Mã | Nội dung PDF theo 4.1 | Chủ trì / AC |
|---|---|---|
| REP-01 | Giới thiệu, user story, use case chính, BR/FR | Cả nhóm T1, N5 tổng hợp; mapping 5 vai trò/5 luồng với task/test. |
| REP-02 | Kiến trúc SOA, sơ đồ và lựa chọn CSR/SSR có số liệu | N4/N5 T4; nêu cách đo/điều kiện, không chỉ định nghĩa. |
| REP-03 | API conventions/OpenAPI, ERD, bảng/constraint/index | N1–N4 T1–4; đồng bộ bản final. |
| REP-04 | Route tree, component diagram, Flux booking, nơi lưu từng state | N5 + N3 T1–3; sơ đồ phản ánh code. |
| REP-05 | Chức năng chính, ảnh desktop/mobile | N5 + owner module T3–4. |
| REP-06 | SEC-01..09, so sánh API key/HMAC/service JWT; QA và coverage; EXPLAIN/Lighthouse | N1–N4/N5 T4; có kết quả thật, lệnh và minh chứng. |
| REP-07 | Phân công, commit/PR từng người, khó khăn/bài học; README demo accounts, URL SPA/Swagger, quyền chấm; video <=15 phút đủ 5 luồng | N5 tổng hợp, cả nhóm cung cấp T4. |

## 8. Quản lý thời lượng và quyết định chưa chốt

Giữ mốc gốc 4 + 12 + 9 + 7 giờ mỗi người = 160 giờ-người, không mặc định cộng thêm giờ hay hứa hoàn thành toàn bộ trong ngân sách cũ. N5 dễ quá tải; cả nhóm review lại estimate/điều chuyển trách nhiệm trong tuần 1, giữ tổng 160 và ưu tiên bắt buộc. Business Rules là đầu vào; các AC chưa được duyệt là đề xuất. Chỉ sau duyệt mới sửa schema/API contract, không dùng phụ lục như đặc tả đã phê duyệt.

## 9. Decision log – các điểm cần nhóm duyệt

Mã D01–D20 tương ứng bản Business Rules v1.1 đang được review. Tất cả dòng dưới đây ở trạng thái **OPEN**, trừ yêu cầu bắt buộc React Router 8 đã được xác định theo đề (TECH-02). Cột phương án là đề xuất, không phải quyết định đã duyệt. Nhóm có thể ghi lựa chọn khác và ngày/người duyệt trong biên bản; cập nhật đồng bộ BR, AC, schema và contract sau duyệt. Ưu tiên D02, D04–D11, D13–D18 trước khi khóa contract T1; các thông số khác vẫn phải chốt trước implementation liên quan.

| Mã | Cần quyết định | Phương án đề xuất | Tác động / người review |
|---|---|---|---|
| D01 | Nhân viên/quản lý/admin có đặt vé như Customer bằng tài khoản vận hành? | Tách quyền vận hành; mua với guest hoặc tài khoản customer. | Ma trận quyền; N1/N3 |
| D02 | Idempotency Core lưu gì, replay code guest và thời hạn lưu? | Bảng riêng với actor/operation/key/hash/reference; bảo vệ dữ liệu kết quả, không log code; cùng key khác payload 409; chốt retention sau khi xác định cửa sổ retry. | DB-02/API-03; N3/N4 |
| D03 | Nhịp đồng bộ ghế? | Poll 3 giây khi chọn ghế, backoff khi lỗi, dừng khi rời trang, kiểm tra lại server khi giữ. | TECH-03/API-01; N5/N3 |
| D04 | Giới hạn ghế, ghế đôi và ghế lẻ? | 1–8 vị trí; ghế đôi một vị trí cho hai người; không tạo ghế lẻ mới trong đoạn hàng liên tục, không xuyên lối đi; xác định đoạn hàng qua layout. | DB-04/API-02; N2/N3 |
| D05 | Hạn giữ và thanh toán, chống giữ ảo? | 5 phút, không gia hạn khi tạo booking, không vượt giờ chiếu; now >= expiry là hết hạn; một hold active theo actor/suất nhận diện được, rate limit. | DB-05/API-02/03; N3 |
| D06 | Đổi ghế đang giữ? | Nhả hold cũ rồi giữ mới; cảnh báo có thể mất ghế; hold mới có hạn mới nhưng chống lạm dụng; không thêm API đổi atomic trừ khi nhóm chọn. | API-02; N3/N5 |
| D07 | Giá và combo chốt khi nào, giới hạn số lượng? | Chốt giá tại booking, xác nhận tổng cuối, combo 1–10 mỗi loại, không quản kho; cập nhật bảng giá nguyên tử. | DB-05/API-03; N2/N3 |
| D08 | Contact và lịch sử đơn guest? | Tên/email/phone bắt buộc; customer sửa contact riêng; không gộp guest tự động theo email. | API-05; N1/N3 |
| D09 | Thử lại payment và thu thừa? | Một attempt pending; fail được thử lại khi còn hạn; chỉ một success xác nhận; mismatch cần đối soát; muộn/thừa hoàn tiền. | DB-03/05, API-04; N3/N4 |
| D10 | Hủy vé và hoàn tiền? | Hủy toàn đơn chưa check-in vé nào, trước giờ chiếu ít nhất 120 phút; hoàn toàn bộ gồm combo; trả ghế sau refund success. | API-03/04; N3/N4 |
| D11 | Admin có hỗ trợ hủy booking? | Có, cùng policy, ghi lý do/actor, không override; nếu không duyệt thì giữ read-only operations hiện tại và xác nhận đáp ứng đề. | API-07; N1/N3 |
| D12 | Mật khẩu, verify/reset/refresh expiry? | Mật khẩu >=8 ký tự, giới hạn tương thích bcrypt; verify 24h, reset 30 phút, refresh 7 ngày; token mới vô hiệu token cũ cùng purpose; email trùng phản hồi chung; chưa verify trả 403 sau kiểm đúng mật khẩu. | API-10; N1 |
| D13 | Staff tìm suất chiếu để soát vé? | Mở GET operations/showtimes theo rạp được gán, không cấp quyền ghi. | API-06; N1/N2/N3 |
| D14 | Cửa sổ check-in? | 30 phút trước đến 30 phút sau giờ bắt đầu, không vượt ends_at; on_sale/started; cho nhập token khi camera không dùng được. | API-06; N3 |
| D15 | Lịch và vòng đời suất? | Không thêm khoảng dọn phòng trong scope cơ bản; ends_at = starts_at + duration; rạp/phòng active, phim không archived; Manager chuyển trạng thái đúng mốc; không hồi tố duration. | API-08; N2 |
| D16 | Hủy suất đã mở bán? | Không hỗ trợ trong bản cơ bản; chỉ hủy/xóa draft chưa có giao dịch nếu cần; nếu nhóm muốn hủy suất đã bán phải thiết kế refund hàng loạt. | API-08; N2/N3/N4 |
| D17 | Báo cáo theo ngày nào, định nghĩa số vé/lấp đầy? | Ngày chiếu theo VN; net = thu − hoàn thành công (gồm combo); valid + checked_in; ghế đôi 1 vị trí; capacity snapshot; capacity=0 trả 0; groupBy movie/cinema/day. | DB-03/04/API-09; N2/N3/N4 |
| D18 | Xóa/vô hiệu hóa và sửa dữ liệu nền? | Không hard-delete dữ liệu đã tham chiếu; chặn thay đổi layout/rạp/phòng ảnh hưởng suất chưa kết thúc hoặc snapshot đủ dữ liệu lịch sử. | DB-04/API-08; N2 |
| D19 | Cách cấp tài khoản vận hành? | Seed Admin đầu tiên, Admin gán quyền cho tài khoản đã tạo; bảo vệ Admin active cuối cùng. | API-10; N1 |
| D20 | Retry, lease, khôi phục job? | 3 lần thử tự động theo backoff, lease đề xuất 60 giây; failed có quy trình retry vận hành cùng key/eventId; chốt retention payload credential; không bảo đảm exactly-once email. | DB-06/API-11; N4/N3 |

### Quyết định kỹ thuật và phân công cần review (không phải lựa chọn bỏ yêu cầu đề)

| Mã | Cần quyết định | Phương án đề xuất |
|---|---|---|
| P01 | Cách chạy Knex migration trên DB đã init và phân quyền migration | Dùng migration theo schema, baseline có bước kiểm tra DB cũ trước khi đánh dấu đã áp dụng; role DDL tách runtime; N2/N5 sở hữu runner. |
| P02 | Dữ liệu đối soát tiền | Chuẩn hóa event Core (amount/currency/occurred_at và identity payment/refund) thay vì tạo thêm bảng nếu đáp ứng query; N2/N3/N4 review. |
| P03 | Phân bổ 160 giờ và trách nhiệm UI | Giữ 5 nhóm trách nhiệm và 4 tuần, N5 tích hợp UI do AI sinh; N1–N4 review và nghiệm thu UI module mình, sửa lỗi module; cả nhóm estimate lại và chia tải N3/N5, không cộng thêm giờ mặc định. |
| P04 | Shared schema và OpenAPI | Package Zod dùng chung, generator + Redocly; N5 dựng nền, mỗi owner chịu trách nhiệm schema/route của mình. |

Không cần xin quyết định lại về các công nghệ bắt buộc, phạm vi cơ bản, 3 service REST, hoặc 3 schema/role runtime hiện tại nếu không có lý do thay đổi kiến trúc. React Router 8.x là target bắt buộc, không còn mục xin ngoại lệ v7 trong kế hoạch này.
