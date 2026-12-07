# Yêu cầu bắt buộc và tiêu chí nghiệm thu

Trạng thái: **contract triển khai đã chốt phạm vi nghiệp vụ cơ bản**. Phạm vi cơ bản: React SPA + 3 Express REST service, PostgreSQL 17 một DB ba schema/role, Payment giả lập, polling ghế, Vercel/Render/Supabase. Ba OpenAPI JSON là contract đích; SQL/code starter chưa được triển khai theo contract này.

Đọc cùng [thiết kế](thiet-ke-cinema-ticket-booking.md), [audit](../notes/audit/khoang-trong-thiet-ke-va-free.md) và phiếu [T1](../notes/task-briefs/tuan-1.md), [T2](../notes/task-briefs/tuan-2.md), [T3](../notes/task-briefs/tuan-3.md). Các phiếu giao việc quy định AC trực tiếp theo từng module; các mã dưới đây dùng để truy vết. Mã DB/API/TECH/SEC/QA/REP dùng để truy vết. [Ma trận thực thi](../notes/requirement-traceability.md) nối mỗi mã và FR với task W1-N1…W3-N5, người chịu trách nhiệm, PR, test/minh chứng và trạng thái. Owner cập nhật ngay trong PR; không đánh dấu đạt khi thiếu minh chứng. [Bảng kết quả theo AC](../notes/ac-evidence.md) quy định AC ID cố định và mẫu PR: AC ID → mã yêu cầu → test/minh chứng → kết quả.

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
| TECH-09 | Zod 4 dùng chung FE/BE, zod-to-openapi, swagger-ui-express, Redocly CLI, OpenAPI 3.1 | Package schema dùng chung, đăng ký path/request/response; sinh 3 spec từ schema và metadata route; CI lint và phát hiện drift; mock đọc spec sinh ra; không chỉ viết JSON tay. | **N5 thiết kế T1, triển khai/duy trì generator, registry, Redocly lint, drift check và CI T2–3; N1–N4 tự sở hữu Zod/route metadata/validation tests và tự sửa bug schema module** |
| TECH-10 | bcrypt, jose, cookie-parser, helmet, cors, express-rate-limit | N1 dùng bcrypt/jose/cookie-parser, sở hữu Core HTTP request ID/helmet/CORS/compression/body limit/rate limit và test 413/429; N5 chỉ ghép Compose/CI. | N1 Core HTTP/middleware; N5 CI |
| TECH-11 | Docker, env, health, logging, cloud | Dockerfile + compose chạy SPA/3 Express/PG, tự migrate/seed, Mailpit tùy chọn; request ID xuyên REST, env validation, không secret trong repo, public SPA/Swagger HTTPS. | **N5 trực tiếp deploy Core/Payment/Notification Render Free + SPA Vercel**, quản lý env/CI; N1–N4 bàn giao cấu hình/test và tự sửa module |

## 2. Database Contract và tiêu chí nghiệm thu

[Database Contract](database-contract.md) quy định schema đích, constraint và transaction cho 26 bảng. Không thêm ledger hay bảng idempotency chung. Bảng dưới là AC theo module.

| Mã | Hạng mục | Contract và AC | Chủ trì |
|---|---|---|---|
| DB-01 | Migration/seed | Knex migration theo service/schema; baseline kiểm tra trước đánh dấu DB đã init, seed idempotent, role DDL tách runtime; migrate DB trống, chạy lại no-op, rollback migration mới trên test, role không đọc/ghi schema khác. | N2 migration/seed/DB role; N5 Supabase; N1 helper |
| DB-02 | Idempotency theo bảng nghiệp vụ | seat_holds tạo hold, bookings tạo/hủy, payment_attempts tạo payment: actor/key/hash/result/replay_until, partial UNIQUE, 7 ngày sau terminal; auth trước replay, cùng key/hash trả kết quả cũ, khác 409, không tạo trùng. Replay tái tạo holdToken/bookingCode/qrToken bằng HMAC theo purpose/UUID/key version, không lưu raw token; test rotate key và cùng mã sau restart. | N1 HMAC/keyring, N3 Booking, N4 event |
| DB-03 | Payment projection | processed_payment_events lưu eventId/payloadHash/payment/refund identity/amount/currency/occurredAt, unique economic success; báo cáo net tổng/tách vé-combo theo snapshot; free=0 vẫn đếm vé, mismatch 409 không ghi revenue; test duplicate/late/refund. | N4 webhook transport, N3 booking business, N2 report |
| DB-04 | Snapshot kho ghế | showtime_seats snapshot row/seat/segment/kind/x/y khi mở bán, không sửa ảnh hưởng suất chưa kết thúc; capacity cố định, couple 1 vị trí; layout mới không đổi lịch sử. | N2/N3 |
| DB-05 | Transaction | Khóa showtime→hold→booking→attempt→kho→tickets; hold5m/max8, ghế lẻ chỉ giữa hàng, PATCH atomic/version/TTL cũ; booking contact và giá snapshot, combo không cap nghiệp vụ; tổng0 confirm không Payment, fail terminal nhả ghế, pending cancel nhả ngay, paid cancel refund success mới trả ghế; test race và rollback. | N3 Booking/cancel/refund/tickets, N2 check-in |
| DB-06 | Retry/lease | Outbox, webhook delivery, refund và notification claim lease60s, lần đầu+3 retry, backoff 5/30/120s, fence; hết retry ghi failed, operator retry cùng identity; provider window 23h; test restart/duplicate, không mất booking. | N4 webhook transport/retry, N3 callback business |
| DB-07 | Index/fixture | Index filter/join/expiry/report, timeout/pool, fixture 2 rạp, 3 loại ghế, nhiều trạng thái paid/free/fail/refund/check-in. N2 đo EXPLAIN ANALYZE list <200ms và seats <100ms, N3 tối ưu Booking query khi chậm, không N+1. | N2 đo API list+seats; N3 tối ưu Booking |
| DB-08 | Lịch phòng | occupied_until=ends_at+15m, exclusion [start,occupied_until) cùng phòng; migration backfill/check lịch cũ; đúng biên thành công, sớm1s 409, concurrent chỉ một hợp lệ. | N2 |
| DB-09 | Kích hoạt tài khoản | users.auth_version, email_tokens purpose activate_staff, Notification staff_activation, link 24h một lần; Admin tạo Staff/Manager đúng rạp, không chuyển Customer, resend/replay/expired/duplicate/role/rạp test; reset/lock revoke refresh. | N1/N4 |

## 3. API Contract và tiêu chí nghiệm thu

Dùng path tương đối /api/v1. [Core](../../contracts/openapi.core.json), [Payment](../../contracts/openapi.payment.json), [Notification](../../contracts/openapi.notification.json) quy định request/response/status/security từng operation. Bảng dưới là AC và ownership, không phải danh sách quyết định cần chốt.

| Mã | Contract / quyết định | AC cần thêm | Chủ trì |
|---|---|---|---|
| API-01 | Catalog | Public list/filter/suggestions theo schema; q trim, status/format enum, max pageSize100, suggestions max20 default5, giờ VN [from,to), UUID; 422/404, empty 200, autocomplete/filter FE. | N2/N5 |
| API-02 | Hold | POST hold yêu cầu Idempotency-Key và X-Guest-Session nếu guest, PATCH expectedVersion, DELETE; 1–8 unique, 5m, ghế lẻ chỉ giữa, atomic giữ TTL, same list no-op; 409 stale/conflict/expiry, 404 sai chủ, 422 sai input; race với booking. | N3/N2 |
| API-03 | Booking/payment/cancel | POST bookings holdVersion/contact/combos, total=0 confirmed paymentRequired=false, >0 pending; POST payments chỉ paid pending, Core attempt ID, 201/202; fail terminal; cancel pending/free hợp lệ 200, paid confirmed >=120m 202 rồi refund success; retry transport không tạo giao dịch mới. | N3/N4 |
| API-04 | Payment event | attemptRef, paymentId, bookingRef, amountVnd, currency, occurredAt, refundId/refundRef/reason; HMAC raw body/epoch; duplicate200, mismatch409; fail/late/refund theo DB contract; 202 simulation không xác nhận. W2-N4 sender test Core mock 200/409/timeout + identity; W3-N4 Core receiver xác minh HMAC/service JWT rồi forward event hợp lệ cho handler N3; N3 kiểm amount/reference mismatch →409 và booking/ghế/attempt/vé/email/processed events không đổi; W3-N2 report trước/sau. | N4 HMAC/JWT receiver, N3 booking business, N2 report |
| API-05 | Lookup và hồ sơ | Guest lookup code/hash sai404, mask contact; Customer history/detail own, autofill /me; QR raw chỉ `valid` + `confirmed`, `void`/`checked_in` null; **UI ở nơi được phép xem vé hợp lệ hiển thị QR và văn bản `qrToken` sao chép được**, không phát credential mới; không gộp Guest; no-store/rate limit. | N1 credential/rate limit, N3 lookup, N5 UI |
| API-06 | Staff/check-in | GET operations/showtimes/attendees scope, không ghi; **Staff/Manager/Admin nhập hoặc dán `qrToken` vào biểu mẫu** gọi POST ticket-check-ins với request schema hiện có, đúng rạp/confirmed/valid/on_sale/started, start±30m và now<end; QR dùng một lần, sai mã/rạp 404, xung đột 409. | N2 attendees/check-in, N1 scope, N3 QR, N5 UI |
| API-07 | Admin booking | POST /operations/bookings/{bookingId}/cancellations reason+key, cùng policy pending/free/paid, audit actor; Manager/Staff 403, replay không refund lần hai. | N3/N1 |
| API-08 | Showtime/admin | Draft-only update/delete, occupied_until15m, manual lifecycle, snapshot mở bán đủ giá kể cả0, không bán sau start/không hủy on_sale; chặn hard-delete referenced và layout/disable ảnh hưởng suất. | N2 |
| API-09 | Report | Một groupBy movie/cinema/day, default day, range VN <=366 ngày; items+totals+pagination; net tổng/tách vé-combo, issued/void/active, occupancy weighted snapshot, free count, duplicate/mismatch test. | N2/N3 |
| API-10 | Auth/Admin | POST admin/users, auth/staff-activations, admin/users/{userId}/activation-requests; staff/manager link24h, password8/72byte, verify24h/reset30m/refresh7d/access15m, role không chuyển Customer, revoke refresh/auth_version, 401 login sai. | N1/N4 |
| API-11 | Notification | 4 template verify_email/reset_password/staff_activation/ticket_issued; actionUrl origin, recipient allowlist demo, key/hash, 200 sent/202 processing/503 retry; 1+3 retries và lease, no raw credential log. | N4 |
| API-12 | Schema/CI | 3 OpenAPI JSON là baseline schema, shared Zod generator/Redocly, consistent DTO/headers/errors/examples, mock đọc example và hỗ trợ PATCH CORS; Swagger live đúng route thực thi, không dùng mock thay test thật. | **N5 generator/registry/Redocly lint/drift/CI và ba OpenAPI file sinh; N1–N4 schema/route metadata/unit validation và fix bug nghiệp vụ theo module** |

## 4. Definition of Done và kiểm thử bắt buộc (áp dụng mỗi PR)

- T1: AC ở mức contract/mock và smoke starter hiện có. Bàn giao OpenAPI JSON baseline, ví dụ, README thiết kế và kế hoạch test; không yêu cầu shared Zod/generator/Redocly, credential helper, migration đích, seed HMAC, E2E nghiệp vụ hoặc gửi email thật. T2: cài đặt nền tảng và triển khai module, kiểm thử với DB test/gateway mock. T3: đầu tuần tích hợp API thật/cloud thử nghiệm và đo baseline; ngày 5 feature freeze; cuối tuần hồi quy, đo final và nghiệm thu triển khai. Mỗi PR implementation cập nhật schema sinh tự động, README, migration/seed khi cần, test và minh chứng; mock không chứng minh nghiệp vụ thật.
- Workflow duy nhất `.github/workflows/verify.yml`. T1 chạy CI smoke lockfile, test starter hiện có, build FE và kiểm JSON/mock; không yêu cầu tool chưa được cài. T2 **N5 trực tiếp triển khai/duy trì generator/registry/Redocly lint + drift check**, N2 script API, N1–N4 tự viết shared Zod/route metadata/validation tests; N5 ghép các command cùng Vitest/Supertest/RTL và Playwright smoke trên Compose, npm audit và rà secret. CI phát hiện lỗi schema nghiệp vụ thì owner N1–N4 tự sửa, N5 không viết thay. T3 N1 viết E2E Auth/security, N2 Admin/Operations/check-in, N4 viết cả Customer và Guest; N5 cung cấp frontend/Playwright framework và tổng hợp CI/E2E QA-01..07, không viết lại test owner. Không công bố coverage hay hiệu năng trước khi đo.
- README cấp service và module: chức năng, endpoint, bảng dữ liệu, cách kiểm thử/lệnh test. T1 tạo README thiết kế (lệnh thực thi chưa có phải ghi rõ kế hoạch), T2 cập nhật lệnh test chạy được, T3 rà khớp code. N1 viết README Core HTTP/Auth/Credentials; N2 Catalog/Showtimes/Reporting/Operations/DB fixtures; N3 Booking/Tickets issuance; N4 Payment/Notification/Core webhook transport. N5 tổng hợp link README và lệnh chạy release.
- QA-01: >=2 unit case mỗi module; có reducer, ghế lẻ, pricing, verify signature, Zod schema. QA-02: mỗi endpoint chính >=1 thành công và >=1 lỗi (400/401/403/404/409/422 phù hợp) bằng Vitest + Supertest, DB test riêng. QA-03: RTL >=2 component (form hiển thị validation/lỗi server và SeatMap; DataTable nếu làm thêm); W2-N5 form kích hoạt và **form Staff/Manager/Admin nhập/dán `qrToken`** chạy với OpenAPI mock/fixture; kiểm DTO/validation/loading/success/error 404/409. QA-04: W2 N5 dựng Playwright framework/mock smoke; W3 năm luồng API thật trên Compose do N1 Auth, N2 Admin/Operations (N3 bàn giao Booking fixture), N4 Customer+Guest; N5 chỉ tích hợp runner/CI và tổng hợp evidence; activation tạo→email→login, check-in bằng mã đúng/sai rạp/gửi lại mã đã dùng và logout theo AC W3. Không tính mock T2 là E2E thật. QA-05: coverage services/api >=60%, lưu report.
- Mỗi task Tuần 2–3 có trách nhiệm **review chéo theo scope**: GitHub PR review/nhận xét và SHA, link PR cùng kết luận/issue là minh chứng; không kiểm lại toàn bộ AC ngoài phạm vi. N5 là người duy nhất thao tác deploy trên Render Free, N2 cung cấp SQL/lệnh kiểm DB role/schema cloud cho N5 chạy và bàn giao output đã che secret.
- QA-06: lazy route, initial bundle <=250 KB gzip, poster lazy + kích thước cố định, cache Query, compression, pool/index/no N+1; đo API danh sách <200ms và ghế <100ms trên dữ liệu mẫu; Lighthouse Performance desktop trang chủ >=80. Đo theo [quy trình hiệu năng](../runbooks/performance.md): T1 khóa URL/fixture/phương pháp, T2 chuẩn bị fixture và script, đầu T3 đo baseline trên stack tích hợp, cuối T3 đo final cùng điều kiện và ghi blocker nếu trượt; autocannon không bắt buộc.
- QA-07: UI mobile-first 360/768/1280, admin từ tablet; label/lỗi cạnh input, keyboard, alt, WCAG AA, loading/success/error/empty, xác nhận thao tác không hoàn tác; Intl VND và Asia/Ho_Chi_Minh. Không chỉ kiểm tra ảnh đẹp.

## 5. Ma trận nghiệm thu bảo mật (đề 3.1)

| Mã | Điều kiện nghiệm thu có minh chứng | Chủ trì |
|---|---|---|
| SEC-01 | JWT 15 phút, chỉ memory, secret env >=32 byte, verify signature/iss/aud/exp/alg whitelist; tamper, expired, alg none →401. | N1 |
| SEC-02 | Refresh random hash; HttpOnly Secure SameSite=Strict Path giới hạn; rotate, reuse 401 và revoke family; logout 200 xóa cookie, revoke refresh family, refresh cũ 401, client xóa access memory/chuyển chưa đăng nhập; JWT access cũ có thể còn hạn tối đa 15 phút, vẫn kiểm auth_version/quyền/trạng thái hiện hành. Reset/lock revoke theo contract. W3-N1 test server, W3-N5 test client. | N1/N5 |
| SEC-03 | authorize, scopeToCinema, ownership trên server; customer gọi admin 403, manager rạp A không sửa rạp B, tài nguyên người khác 404, guest code sai 404. | N1/N2/N3 |
| SEC-04 | Knex binding, sort whitelist, Zod mọi input; thử injection q/sort, script ở tên phim/contact; React escape, SSR/email escape. | N2/N3/N4/N5 |
| SEC-05 | Origin check refresh/logout →403 origin lạ; CORS configured origin, không wildcard credentials; test HTTPS same-origin cookie. | N1 Core middleware |
| SEC-06 | Rate limit global + login/forgot/lookup/hold/check-in →429; body limit →413; pageSize<=100; statement_timeout và timeout REST; chống giữ ảo. | N1 413/429, N4 REST timeout, N3 chống giữ ảo |
| SEC-07 | API key timing-safe; webhook HMAC timestamp/raw body/eventId, sai sig hoặc quá 5 phút →401, replay không xử lý lại; Ed25519 service JWT aud/scope TTL<=60s, aud sai →401, secret tách env. | N4 webhook HMAC/JWT, N3 business handler |
| SEC-08 | DTO whitelist, lookup mask, 500 không lộ stack/DB; chỉ trả credential đúng API và quyền, không hash/key version; helmet CSP/HSTS/nosniff, HTTPS, no-store dữ liệu cá nhân. | N1 HTTP/DTO, N2 DB role, N3 Booking, N4 transport, N5 UI/env |
| SEC-09 | env validation, .env không commit, rà lịch sử Git/log/dist không secret, npm audit CI; không công khai dữ liệu demo nhạy cảm. Core keyring HMAC và outbox AES-GCM độc lập, rotation giữ key cũ cần dùng, không ghi mã plaintext. Test replay, purpose separation, sai mã, key rotation, email retry. | N1 HMAC/keyring/rotation; N2 seed; N3 dùng helper; N4 delivery; N5 env/CI |

## 6. FR và bằng chứng nghiệm thu giao diện

N5 độc quyền gen/chỉnh sửa/tối ưu frontend; N1–N4 chỉ review UI, cung cấp API/fixture/test case/evidence và sửa lỗi module; N4 viết Customer+Guest E2E và đo web nhưng không sửa frontend. Nếu không đạt performance web, N5 tối ưu; AI không phải tiêu chí nghiệm thu.

| Vai trò | Màn hình/chức năng bắt buộc | Bằng chứng |
|---|---|---|
| Guest | Duyệt/tìm phim autocomplete, lọc lịch rạp/ngày/format/giờ, SeatMap thường/VIP/đôi trạng thái cập nhật, giữ/đổi ghế trước booking, đếm hạn không reset khi đổi, combo (giá 0 hợp lệ), đơn free bỏ payment, contact, mock payment success/fail (chỉ tổng>0), email QR, xem lại QR **kèm văn bản `qrToken` sao chép được khi vé valid/booking confirmed** qua tra cứu có mã, hủy pending/confirmed bằng code. | E2E guest; test hết hạn/tranh ghế/đổi ghế rollback/lookup sai/hủy; ảnh desktop/mobile. |
| Customer | Đăng ký, verify email, login/logout/reset, hồ sơ, checkout autofill, lịch sử/chi tiết/hủy đơn của mình; kế thừa đặt vé, xem QR và **văn bản `qrToken` sao chép được** khi có quyền xem vé `valid`/booking `confirmed`. | E2E register + customer checkout; test autofill và ownership. |
| Staff | Chọn suất thuộc rạp, danh sách khán giả, **nhập/dán `qrToken` vào biểu mẫu soát vé**, xem kết quả hợp lệ/đã dùng/sai rạp theo quyền. Manager/Admin cũng dùng biểu mẫu với scope theo vai trò. | E2E vận hành + ca QR lần hai/sai rạp. |
| Manager | Staff + tạo/sửa draft, mở bán, started/completed, xem đơn rạp, dashboard theo chiều phim/rạp/thời gian. | E2E vận hành + report đối soát, sai scope. |
| Admin | Quản trị rạp/phòng/ghế/phim/thể loại/giá/combo/suất/user/đặt chỗ/báo cáo toàn hệ thống. | E2E thiết lập dữ liệu + kiểm quyền, tạo Staff/Manager và hủy hỗ trợ theo API-07/10. |

## 7. Nội dung báo cáo và mốc bàn giao

| Mã | Nội dung PDF theo 4.1 | Chủ trì / AC |
|---|---|---|
| REP-01 | Giới thiệu, user story, use case chính, BR/FR | Cả nhóm T1, N5 tổng hợp; mapping 5 vai trò/5 luồng với task/test. |
| REP-02 | Kiến trúc SOA, sơ đồ và lựa chọn CSR/SSR có số liệu | N4 đo baseline/final CSR/SSR/Lighthouse/bundle và SOA; N5 tối ưu frontend, tổng hợp số liệu thực |
| REP-03 | API conventions/OpenAPI, ERD, bảng/constraint/index | N1–N4 T1–3, đồng bộ bản final |
| REP-04 | Route tree, component diagram, Flux booking, nơi lưu từng state | N5 + N3 T1–3; sơ đồ phản ánh code. |
| REP-05 | Chức năng chính, ảnh desktop/mobile | N5 + owner module T3. |
| REP-06 | SEC-01..09, so sánh API key/HMAC/service JWT; QA và coverage; EXPLAIN/Lighthouse | N2 EXPLAIN/API list+seats; N4 Lighthouse/CSR-SSR/SOA; N1/N3 security; N5 tổng hợp kết quả thật |
| REP-07 | Phân công, commit/PR từng người, khó khăn/bài học; README demo accounts, URL SPA/Swagger, quyền chấm; video <=15 phút đủ 5 luồng | N1–N5 cung cấp GitHub PR review chéo có link/SHA/scope theo task, N1–N4 tự ghi evidence module/README, N5 tổng hợp T3; PDF/video/thuyết trình ngoài plan |



## Cập nhật nghiệm thu mã vé và biểu mẫu soát vé


**Quy ước mã vé/soát vé (áp dụng Tuần 2–3):** `holdToken` và `bookingCode` giữ nguyên. Chỉ `qrToken` vé dùng mã canonical 8 ký tự alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (2^40 mã), regex `^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$`; response trả `K7M29QXA`, UI/email hiển thị `K7M2-9QXA` và ảnh QR mã canonical. Server giới hạn kích thước input, uppercase, bỏ dấu gạch/khoảng trắng rồi validate (422 nếu sai). Core phát mã bằng HMAC-SHA256 purpose ticket/ticket UUID/keyVersion/nonce, 40 bit -> 8 ký tự; lưu `credential_key_version`, `qr_nonce` (integer >=0, mặc định 0) và `qr_token_hash = HMAC-SHA256(CORE_QR_LOOKUP_KEY, canonical)` UNIQUE/index, không lưu raw mã. Retry collision `INSERT ... ON CONFLICT (qr_token_hash) DO NOTHING RETURNING id` hoặc SAVEPOINT, giữ UUID/version, tăng nonce, tối đa 10 lần; hết retry rollback. Lookup key độc lập, bền qua restart, rotate chỉ kèm backfill nhất quán. Core `ticket_issued` outbox chứa recipient/bookingId/ticketIds/seatLabels và tham chiếu bất biến, không chứa raw mã; tái tạo với version/nonce khi gửi, replay/retry không đổi mã. Notification tính `requestHash` bằng HMAC-SHA256 trên toàn payload (kể cả tickets[].qrToken) với `NOTIFICATION_REQUEST_HASH_KEY` độc lập; validate startup; không lưu raw payload/QR trong DB. Chỉ nhập/dán mã tại `POST /api/v1/ticket-check-ins`, rate-limit theo tài khoản + IP, 429 không mutation; 422 sai format, 404 sai mã/rạp, 409 đã dùng/không hợp lệ; locking/phân quyền/thời gian hiện tại không đổi. Không triển khai camera/permission/stream/scanner/fake camera/fixture camera.

Bằng chứng bắt buộc: unit credential/collision, migration và DB isolation, check-in 422/404/409/429/concurrency, Notification requestHash/idempotency và email retry, mock form Tuần 2 và API thật/hồi quy Tuần 3. Không tạo AC cho camera.
