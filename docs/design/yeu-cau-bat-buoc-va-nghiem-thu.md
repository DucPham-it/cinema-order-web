# Yêu cầu bắt buộc và tiêu chí nghiệm thu

Trạng thái: **phương án nghiệp vụ đã được người yêu cầu lựa chọn; nhóm review thiết kế kỹ thuật trước khi khóa contract**. Đây là tài liệu kế hoạch, không phải minh chứng đã triển khai. Đối chiếu đề Cinema Ticket Booking System, mục 1, 2–2.3, 3.1–3.5, 4.1–4.2; baseline main `6e877e5`. Phạm vi chỉ tính cơ bản: Payment giả lập, đồng bộ ghế bằng polling, đăng nhập email/mật khẩu. Không yêu cầu Google Login, WebSocket, cổng thanh toán ngoài, LLM hay autocannon (mở rộng). Giữ React SPA + 3 Express REST service, một PostgreSQL với 3 schema nghiệp vụ và role runtime riêng, Vercel/Render/Supabase. Không thay SQL, JSON contract hoặc code trong nhánh tài liệu này.

Đọc cùng [thiết kế](thiet-ke-cinema-ticket-booking.md), [audit](../notes/audit/khoang-trong-thiet-ke-va-free.md) và phiếu [T1](../notes/task-briefs/tuan-1.md), [T2](../notes/task-briefs/tuan-2.md), [T3](../notes/task-briefs/tuan-3.md), [T4](../notes/task-briefs/tuan-4.md). Các phiếu giao việc quy định AC trực tiếp theo từng module; các mã dưới đây dùng để truy vết. Mã DB/API/TECH/SEC/QA/REP dùng để truy vết.

## 1. Công nghệ và đầu ra bắt buộc

| Mã | Yêu cầu đề | Kế hoạch và nghiệm thu | Chủ trì / mốc |
|---|---|---|---|
| TECH-01 | React 19, Vite, JavaScript ES2023/JSX | Build sạch bằng lockfile, không đổi TS nếu chưa đồng thuận; giữ SPA. | N5 T1–2 |
| TECH-02 | React Router 8 Data Router | Nâng starter v7 lên React Router 8.x ổn định trong T2, giữ Data Router (SPA); npm lockfile phải resolve major 8. Kiểm tra Node >=22.22 và React/React DOM >=19.2.7 (hoặc mức tối thiểu cao hơn do bản 8.x đã chọn yêu cầu); đồng bộ local/CI/cloud. Theo [hướng dẫn nâng v7→v8](https://reactrouter.com/upgrading/v7), dùng react-router và react-router/dom, rà breaking changes; route objects, loader/action, nested routes, error/loading, reload URL và lazy route. AC: npm ci, build, smoke navigation/loader/action, URL trực tiếp và protected routes khi Auth sẵn sàng. Chưa đổi dependency trên nhánh tài liệu. | N5 T1–3 |
| TECH-03 | TanStack Query 5 | QueryClientProvider; keys chứa filter/page; cache/invalidate sau mutation, polling ghế khi chọn, dừng khi rời trang; không nhân đôi server state trong Context. | N5 T2, N2/N3 T3 review |
| TECH-04 | HTML5/CSS3 Flexbox/Grid, Tailwind 4, shadcn/ui, Recharts | Bộ component shadcn được sao chép/tùy biến, theme/spacing thống nhất; SeatMap grid, dashboard Recharts thực dùng dữ liệu report. | N5 T2–3, N2/N3 review |
| TECH-05 | react-hook-form + @hookform/resolvers + Zod 4 | Form có label, validate client và hiển thị lỗi server; chọn RHF theo đề, không dùng Formik song song. | N5 T2–3, N1/N3 review |
| TECH-06 | Context + useReducer theo Flux, component/hooks | Booking reducer thuần, action chọn/đổi/nhả/reset ghế và combo; Auth Context quản lý session UI; server state Query, filter URL, state cục bộ UI; custom hook quản lý lifecycle, cleanup polling. | N5 T1–3, N3 review |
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
| DB-02 | Core thiếu idempotency ở các bảng nghiệp vụ (D02-B, D02.1-A) | Không tạo bảng idempotency chung. Thiết kế key/hash/actor scope và kết quả hoặc reference ở `bookings` (tạo đơn và hủy tách operation) và `payment_attempts` (tạo payment); nếu cần bản ghi hủy riêng thì review lý do. Unique theo actor/operation/key trong từng thao tác; xác minh guest credential trước replay; bảo vệ booking code và dữ liệu kết quả. Giữ khả năng replay tối thiểu 7 ngày sau khi kết thúc thao tác; dọn metadata không xóa dữ liệu giao dịch hay bỏ invariant. AC: cùng key/payload trả kết quả cũ, khác payload 409, đồng thời không tạo thêm đơn/payment/refund. Không giữ transaction qua REST; retry vận chuyển/reconcile bằng cùng key, không phải thử thanh toán lại đơn failed. | N3, N4 review |
| DB-03 | Core chưa có projection thu/hoàn rõ (P02-A, D17) | Chuẩn hóa `processed_payment_events`: amount_vnd, currency, occurred_at, identity payment/refund từ event đã xác minh; unique eventId và identity kinh tế, không thêm ledger riêng. Tách phần vé/combo theo snapshot booking; toàn bộ refund phân bổ đúng các khoản đã thu; tổng phần vé + combo bằng tổng thu/hoàn đã phân loại; số tiền không khớp cần reconcile riêng, không tự phân bổ. AC: thu 2 đơn, hoàn 1 đơn, callback trùng, thu thừa/hoàn muộn; số liệu không nhân dòng, báo cáo theo ngày chiếu VN. | N2/N3/N4 |
| DB-04 | Kho ghế đã có FK ghép, cần snapshot và bảo vệ layout (D18) | Tạo `showtime_seats` khi mở bán, giữ tập vị trí bán và dữ liệu hiển thị lịch sử; chặn sửa layout ảnh hưởng suất chưa kết thúc; giữ snapshot nhãn/loại cần thiết cho lịch sử. Không xóa hàng làm đổi mẫu số; ghế đôi một vị trí bán. AC: sửa layout ảnh hưởng suất chưa kết thúc bị chặn, sức chứa/nhãn suất cũ ổn định. | N2/N3 |
| DB-05 | Constraint, transaction và trạng thái nghiệp vụ | Combo active đúng rạp, quantity nguyên dương, không giới hạn nghiệp vụ 10/loại; giới hạn kỹ thuật chống overflow/body abuse. Contact phone bắt buộc cho đơn mới; hold 5 phút, tối đa 8 vị trí, không tạo ghế lẻ mới, giá snapshot khi tạo booking. Đề xuất trạng thái `payment_failed` hoặc terminal reason tương đương cho booking thất bại; nhả đúng ghế trong transaction, không retry thanh toán trên đơn đó. Hủy toàn đơn trước >=120 phút, refund đủ cả combo rồi trả ghế. QR/check-in unique, khóa theo thứ tự, chỉ một success xác nhận. Đổi ghế trước booking (D06-B): khóa hold và hợp các vị trí cũ/mới, kiểm tra trạng thái dự kiến sau đổi và quyền/expiry; cập nhật atomic, rollback giữ nguyên ghế cũ nếu hold còn hiệu lực, giữ nguyên hold ID/TTL; serialize kiểm tra ghế lẻ theo đoạn hàng hoặc suất bằng chiến lược khóa chung. Không cần bảng mới. AC: đổi thành công, ghế mới bị tranh, rollback, đổi đồng thời với tạo booking/nhả/expiry, sai chủ, combo sai rạp, ghế lẻ, fail/late success, hủy/check-in đua nhau không phá invariant. | N3, N2/N4 review |
| DB-06 | Outbox/webhook delivery cần phục hồi (D20-A, D20.1-A) | Lease/claimed_until đề xuất 60 giây và phải lớn hơn timeout xử lý; tái sử dụng cơ chế notification hiện có. Tối đa 3 retry sau lần đầu, backoff; failed có trạng thái và quy trình retry vận hành cùng key/eventId. Không hứa exactly-once email. AC: tiến trình chết sau claim, job lấy lại sau lease; hết số lần retry ghi failed, lỗi gửi không mất booking; event lặp không tạo vé/job. Retention payload và lịch backoff cụ thể là chi tiết kỹ thuật cần N4 review. | N4/N3 |
| DB-07 | Index/fixture và hiệu năng | Kiểm tra index filter/sort/join, expiry, report, pagination, pool và statement_timeout; fixture 2 rạp, role, 3 loại ghế, các trạng thái, refund/check-in. AC: EXPLAIN ANALYZE có dữ liệu/kích thước/điều kiện đo, không N+1, list <200ms, seat <100ms mục tiêu dữ liệu mẫu; fixture test độc lập cloud. | N2/N3/N5 |
| DB-08 | Lịch chiếu chưa có khoảng dọn phòng (D15.1-B) | Giữ ends_at là giờ phim kết thúc; migration bảo vệ khoảng chiếm phòng [starts_at, ends_at + 15 phút), ví dụ stored occupied_until và exclusion constraint trên range đó, kiểm tra tính bất biến/đồng bộ trong DB. AC: suất kế tiếp đúng sau 15 phút hợp lệ, sớm hơn 1 giây 409; tạo/sửa đồng thời không vượt constraint; migration kiểm tra dữ liệu cũ trước áp dụng. | N2 |
| DB-09 | Admin tạo tài khoản Staff/Manager trực tiếp (D19-B) | Tái dùng users, email_tokens nếu đủ; thiết kế pending activation, hash mật khẩu ngẫu nhiên không tiết lộ, token kích hoạt một lần/hết hạn, rạp bắt buộc và email unique; không cấp quyền trước khi hoàn tất kích hoạt. Chốt triển khai token purpose/template hoặc tái dùng reset/verify an toàn tại T1. AC: Admin tạo đúng role/rạp, email trùng 409, người không phải Admin 403, chưa kích hoạt không login, token hết hạn/dùng lại bị từ chối. | N1/N4 |

## 3. Khoảng trống API và quy tắc cần thống nhất

Dùng path tương đối /api/v1 của contract hiện tại. Không thay endpoint đang đủ; đề xuất thay đổi phải được duyệt cùng DB và sửa cả Zod, OpenAPI, mock, test. Chỉ bổ sung endpoint khi quyền/luồng thực sự cần; không coi các đề xuất mới là yêu cầu cứng của đề.

| Mã | Contract / quyết định | AC cần thêm | Chủ trì |
|---|---|---|---|
| API-01 | GET /movies, /movies/suggestions, /showtimes và /showtimes/{showtimeId}/seats | Chốt search/filter, format, ngày/giờ VN, pagination tối đa 100, 422 tham số sai, 200 danh sách rỗng, 404 tài nguyên không tồn tại. FE autocomplete chọn được phim và lọc kết hợp; không trả suất đã đóng/quá giờ cho đặt vé. | N2/N5 |
| API-02 | POST /showtimes/{showtimeId}/holds; PATCH /holds/{holdId}; DELETE /holds/{holdId} | Hold 5 phút không vượt giờ chiếu; tối đa 8 vị trí, ghế đôi 1 vị trí; không tạo ghế lẻ mới theo đoạn hàng, không xuyên lối đi, ghế lẻ đã có được mua. Kiểm tra transaction/rate limit, polling 3 giây. PATCH nhận seatIds đầy đủ, chỉ chủ hold active chưa tạo booking; kiểm quyền bằng JWT hoặc X-Hold-Token, giữ nguyên holdId/expiresAt, 200 trả seatIds mới và hạn cũ; 422 input sai, 404 không phải chủ/không tồn tại, 409 xung đột, ghế lẻ, hết hạn hoặc đã tạo booking. AC: đổi A→B thành công, chỉ nhả ghế bỏ chọn, gửi lại cùng danh sách không đổi TTL; nếu một ghế mới không khả dụng rollback toàn bộ, giữ ghế cũ còn hiệu lực; không đổi sau booking, không hồi sinh hold hết hạn. Test đồng thời đổi/đặt/nhả và race ghế lẻ. | N3/N2 |
| API-03 | POST /bookings, /bookings/{bookingId}/payments, /cancellations | DB-02 theo bảng nghiệp vụ; chốt giá khi tạo booking, contact tên/email/phone bắt buộc, combo không cap nghiệp vụ. Deadline bằng hạn hold, guest headers như contract. Event payment.failed đã xác minh kết thúc đơn, nhả ghế, không mở payment mới; đặt lại bằng hold/booking mới. Retry request cùng key không phải retry thanh toán. Hủy toàn đơn chưa sử dụng trước >=120 phút, hoàn 100% gồm combo, trả ghế sau refund success; 409 sai điều kiện, 404 sai chủ. | N3/N4 |
| API-04 | POST /internal/payments, /internal/payments/{paymentId}/simulations, /refunds; POST /internal/payment-events | 4 loại event, payment/refund identity, amount/currency/occurredAt, HMAC raw body; 202 chỉ nhận xử lý. Fail đã xác minh kết thúc booking; success muộn sau fail/expiry hoặc thừa hoàn tiền không phát vé; không đảo confirmed khi event fail cũ/trùng đến; refund fail retry tối đa theo DB-06, không nhả ghế sớm. | N4/N3 |
| API-05 | POST /bookings/lookup, GET /me/bookings, GET /bookings/{bookingId}, GET/PUT /me | Lookup mã sai 404 nhất quán, DTO tối thiểu/masked, rate limit; Customer chỉ đơn mình, autofill hồ sơ nhưng không tự liên kết đơn guest qua email. Bổ sung lỗi 401/403/404/422 theo endpoint; sửa các ví dụ đang thiếu. | N1/N3 |
| API-06 | GET /operations/showtimes; /operations/showtimes/{showtimeId}/attendees; POST /ticket-check-ins | Staff được đọc danh sách suất đúng rạp, không ghi; QR hợp lệ, đúng rạp/suất, on_sale hoặc started trong cửa sổ 30 phút trước đến 30 phút sau startsAt, không vượt endsAt; một lần. Camera HTTPS (xin quyền, đọc QR), nhập mã dự phòng; chỉ server xác nhận. | N2/N3/N1 |
| API-07 | GET /operations/bookings và /operations/bookings/{bookingId}; hủy hỗ trợ bởi Admin | D11-A: Admin được hủy toàn đơn theo cùng policy, không override, không sửa giá/ghế. Đề xuất POST /operations/bookings/{bookingId}/cancellations với reason và Idempotency-Key, ghi actor/lý do, dùng chung service hủy; chốt path/DTO trong T1. Manager chỉ xem đơn đúng rạp. AC: Admin hủy hợp lệ, hủy muộn/đã check-in 409, Manager/Staff 403, replay không tạo refund thứ hai. | N3/N1 |
| API-08 | /operations/showtimes và /status; admin CRUD | Draft-only sửa/xóa, khoảng dọn phòng 15 phút (DB-08); Manager/Admin thao tác trạng thái, server kiểm thời gian; không sửa phim/phòng/giờ sau mở bán, không hủy suất đã mở bán. Không hard-delete dữ liệu đã tham chiếu; ngừng hoạt động/lưu trữ, chặn layout ảnh hưởng suất chưa kết thúc. Khi mở bán snapshot kho, started/completed hoặc đã đến giờ bắt đầu không tạo hold. | N2 |
| API-09 | GET /operations/reports/sales | groupBy movie/cinema/day, ngày chiếu VN; doanh thu ròng tổng và tách vé/combo, số vé từng phát hành, hủy (void), còn hiệu lực (valid + checked_in); soldSeatCount là vị trí có vé hiệu lực, occupancy= soldSeatCount/capacity snapshot, capacity=0 trả 0; ghế đôi 1 vị trí. Đề xuất DTO ticketRevenueVnd/comboRevenueVnd, issuedTicketCount/cancelledTicketCount/activeTicketCount; giữ netRevenueVnd và định nghĩa ticketCount cũ rõ hoặc version contract. AC: thu/hoàn phân loại, callback trùng, đối chiếu tổng và mẫu số. | N2/N3 |
| API-10 | Auth và /admin/users | D12-A: password >=8 ký tự (giới hạn byte tương thích bcrypt), verify 24h, reset 30 phút, refresh 7 ngày; chưa verify không login, login sai 401; reset/lock revoke và scope hiện hành. D19-B: Admin tạo Staff/Manager trực tiếp, đề xuất POST /admin/users với email/fullName/role/cinemaId (phone tùy hồ sơ), không trả mật khẩu; kích hoạt qua email một lần, xác minh email và đặt mật khẩu trước login; bảo vệ Admin cuối cùng. N1/N4 chốt payload, token/template và lỗi, tái dùng verify/reset an toàn nếu đủ. | N1/N4 |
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
| Guest | Duyệt/tìm phim autocomplete, lọc lịch rạp/ngày/format/giờ, SeatMap thường/VIP/đôi trạng thái cập nhật, giữ/đổi ghế trước booking, đếm hạn không reset khi đổi, combo, contact, mock payment success/fail, email QR, tra cứu/hủy bằng code. | E2E guest; test hết hạn/tranh ghế/đổi ghế rollback/lookup sai/hủy; ảnh desktop/mobile. |
| Customer | Đăng ký, verify email, login/logout/reset, hồ sơ, checkout autofill, lịch sử/chi tiết/hủy đơn của mình; kế thừa đặt vé. | E2E register + customer checkout; test autofill và ownership. |
| Staff | Chọn suất thuộc rạp, danh sách khán giả, quét QR bằng camera HTTPS hoặc nhập mã dự phòng, kết quả hợp lệ/đã dùng/sai rạp. | E2E vận hành + ca QR lần hai/sai rạp. |
| Manager | Staff + tạo/sửa draft, mở bán, started/completed, xem đơn rạp, dashboard theo chiều phim/rạp/thời gian. | E2E vận hành + report đối soát, sai scope. |
| Admin | Quản trị rạp/phòng/ghế/phim/thể loại/giá/combo/suất/user/đặt chỗ/báo cáo toàn hệ thống. | E2E thiết lập dữ liệu + kiểm quyền, tạo Staff/Manager và hủy hỗ trợ theo API-07/10. |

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

## 8. Quản lý thời lượng và thiết kế kỹ thuật

Giữ mốc gốc 4 + 12 + 9 + 7 giờ mỗi người = 160 giờ-người, không mặc định cộng thêm giờ hay hứa hoàn thành toàn bộ trong ngân sách cũ. N5 dễ quá tải; cả nhóm review lại estimate/điều chuyển trách nhiệm trong tuần 1, giữ tổng 160 và ưu tiên bắt buộc. Decision log ghi các phương án nghiệp vụ đã chọn; tên cột/path, cơ chế kích hoạt, timeout/retention và chiến lược khóa kỹ thuật vẫn cần review chi tiết. Chỉ sửa schema/API contract trong task triển khai sau khi nhóm xác nhận. Không dùng phụ lục như minh chứng code đã chạy.

## 9. Decision log – lựa chọn đã ghi nhận

Nguồn: lựa chọn của người yêu cầu qua các lượt duyệt A/B và giải thích tiếp theo. **SELECTED** = đã chọn bởi người yêu cầu, cần nhóm xác nhận để dùng làm baseline triển khai; không suy ra giảng viên/nhóm đã ký duyệt. **OPEN** = chưa chọn. Mã giữ tương ứng Business Rules v1.1 và các tiểu mục lựa chọn. Những chi tiết không có trong lựa chọn (tên field/path, giới hạn kỹ thuật cụ thể, token kích hoạt, retry backoff, retention payload job) là đề xuất triển khai, không phải quyết định đã duyệt.

| Mã | Lựa chọn | Quy tắc đã chọn / điểm còn mở | Tác động |
|---|---|---|---|
| D01 | SELECTED A | Staff/Manager/Admin không mua bằng tài khoản vận hành; dùng Guest hoặc Customer. | N1/N3 |
| D02 / D02.1 | SELECTED B/A | Lưu idempotency tại bảng nghiệp vụ tương ứng, không tạo bảng chung; replay 7 ngày sau kết thúc thao tác. Giữ invariant sau dọn metadata. | DB-02/API-03 |
| D03 | SELECTED A | Polling 3 giây khi chọn ghế; cleanup khi rời, backoff lỗi, server là nguồn sự thật. | TECH-03/API-01 |
| D04 / D04.1 | SELECTED A/A | Tối đa 8 vị trí, couple 1 vị trí; không tạo thêm ghế trống cô lập, vẫn mua được ghế lẻ đã tồn tại; xét từng đoạn hàng, ghế held/sold và lối đi. Cần đặc tả mép hàng và concurrency trong T1. | API-02 |
| D05 | SELECTED A | Hold 5 phút, không gia hạn khi tạo booking; hết hạn theo server, không vượt giờ chiếu. Giới hạn hold đồng thời/rate-limit cần chốt cách nhận diện actor guest, không khẳng định đã duyệt ngưỡng mới. | DB-05/API-02 |
| D06 | SELECTED B | Đổi ghế atomic trong cùng hold còn hạn và trước khi tạo booking; nếu thất bại giữ nguyên ghế cũ còn hiệu lực, không gia hạn 5 phút; kiểm tối đa 8 vị trí và ghế lẻ. API thiết kế đích: PATCH /holds/{holdId}. Không đổi ghế sau khi tạo đơn. | DB-05/API-02; N3/N5 |
| D07 / D07.1 / D07.2 | SELECTED A/A/custom | Chốt giá khi tạo booking; nếu giá đổi, hiển thị và xác nhận tổng mới trước thanh toán. Không quản lý tồn kho combo; không giới hạn số lượng theo nghiệp vụ, quantity nguyên dương và guard kỹ thuật. | DB-05/API-03 |
| D08 | SELECTED A | Tên/email/SĐT bắt buộc; không tự gộp đơn Guest vào Customer. | API-05 |
| D09 | SELECTED B | Payment failed được xác minh thì kết thúc đơn, nhả ghế, không thử payment lại trên đơn; đặt lại bằng hold/booking mới. Success muộn/thừa hoàn tiền; duplicate không phát vé lần hai. | DB-05/API-03/04 |
| D10.1–D10.5 | SELECTED A/A/A/A/A | Hủy trước giờ chiếu ít nhất 120 phút; toàn đơn, chưa sử dụng vé nào; hoàn 100% gồm combo; chỉ trả ghế sau refund success. | API-03/04 |
| D11 | SELECTED A | Admin hỗ trợ hủy theo cùng policy, không override; lưu actor/lý do là đề xuất kỹ thuật. | API-07 |
| D12 | SELECTED A | Password >=8 ký tự, verify 24h, reset 30 phút, refresh 7 ngày; verify trước login. Access 15 phút theo đề; hash, cookie và rotation vẫn bắt buộc. | API-10/SEC-01/02 |
| D13 | SELECTED A | Staff đọc danh sách suất đúng rạp, không quyền ghi. | API-06 |
| D14.1–D14.3 | SELECTED A/A/A | Check-in 30 phút trước tới 30 phút sau startsAt, không vượt endsAt; on_sale/started; camera + nhập mã dự phòng. | API-06 |
| D15.1–D15.3 | SELECTED B/A/A | Dọn phòng 15 phút; Manager/Admin chuyển trạng thái thủ công theo thời gian server; không sửa phim/phòng/giờ sau mở bán. | DB-08/API-08 |
| D16 | SELECTED A | Không hủy suất đã mở bán trong scope cơ bản; draft chưa giao dịch có thể xóa/hủy theo vòng đời. | API-08 |
| D17.1–D17.5 | SELECTED A/A/B/B/A | Theo ngày chiếu VN, doanh thu ròng, tách vé/combo, số vé từng phát hành/hủy/hiệu lực; couple 1 vị trí. | DB-03/API-09 |
| D18.1–D18.2 | SELECTED A/A | Dữ liệu đã dùng chuyển inactive/archive, không hard-delete; chặn sửa layout ảnh hưởng suất chưa kết thúc. | DB-04/API-08 |
| D19 | SELECTED B | Admin trực tiếp tạo Staff/Manager đúng rạp và cấp thông tin kích hoạt an toàn; không gửi mật khẩu thật. | DB-09/API-10 |
| D20 / D20.1 | SELECTED A/A | Tối đa 3 retry sau lần đầu, backoff; lease phục hồi job; đề xuất 60 giây và lớn hơn timeout, không heartbeat bắt buộc. | DB-06/API-11 |
| P01 | SELECTED A | Knex migration theo service/schema, runner chung, role DDL tách runtime. | DB-01 |
| P02 | SELECTED A | Chuẩn hóa processed_payment_events, không ledger riêng. | DB-03 |
| P03 | SELECTED A | N5 tích hợp UI AI; N1–N4 review/nghiệm thu module mình. Estimate lại trong tổng 160 giờ, không mặc định tăng. | FR/plan |
| P04 | SELECTED A | packages/contracts cho shared Zod, generator và Redocly; owner module phụ trách schema. | TECH-09 |

**AC ranh giới quan trọng:** payment.failed hợp lệ khi booking pending → terminal failed và nhả các ghế thuộc đúng booking/hold trong cùng transaction; event trùng/đến sau confirmed không đảo trạng thái; success sau terminal fail/expiry chỉ ghi thu và enqueue refund, không lấy ghế của đơn khác. Retry API cùng key và retry webhook vẫn bắt buộc. Tên trạng thái `payment_failed` là đề xuất migration, chưa sửa SQL/OpenAPI.

Mọi quyết định nghiệp vụ trong bảng đã được người yêu cầu lựa chọn. Nhóm cần xác nhận các chi tiết kỹ thuật và nghiệm thu theo từng phiếu giao việc; không coi quyết định đã chọn là minh chứng code đã chạy.

Không cần xin quyết định lại về React Router 8.x và công nghệ bắt buộc. Nhánh này chỉ chỉnh Markdown; Business Rules ngoài repo cần được đồng bộ riêng nếu dùng làm tài liệu chính thức.
