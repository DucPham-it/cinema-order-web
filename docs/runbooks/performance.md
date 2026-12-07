# Quy trình đo hiệu năng và so sánh CSR/SSR

**Owner hiện hành Tuần 2–3:** N1 Auth/Users/Security/Core middleware/credential, Notification Service (ba template verify_email/reset_password/ticket_issued), Auth outbox và đo Lighthouse/CSR/SSR/bundle; N2 DB/Catalog/Showtimes/Reporting/Operations/check-in, API performance; N3 Hold/Booking/Ticket/Refund business và immutable Booking/Ticket outbox; N4 Payment/webhook sender/receiver/retry và frontend Checkout/Payment/Lookup/Bookings/Tickets, E2E Customer/Guest; N5 shared frontend/router/API client/Context/reducer, Catalog/Auth/Profile/SeatMap/Admin/Operations UI, Supabase/OpenAPI tooling/CI/Compose/Playwright runner và duy nhất deploy ba Render service + SPA Vercel, quản lý secret/env. N4/N5 cùng gen/sửa frontend theo feature; N1–N3 không sửa frontend. N1 đo web, N4 sửa frontend feature N4, N5 sửa shared/build/feature N5 và bàn giao production build, N1 đo lại. Notification chỉ nhận REST xác thực từ Core, không đọc Core DB hay có TICKET_SECRET/Hold-Booking keyring/Core outbox encryption key. Retry Core outbox vẫn thuộc từng producer. N3 cung cấp ticket payload/fixture, N1 giao Notification env/health/smoke cho N5. Phiếu Tuần 1 giữ nguyên; N4 đã thiết kế Notification contract.

Phạm vi QA-06, DB-07, REP-02/06; mục tiêu đề bài không đổi. T1 chốt giao thức, T2 chuẩn bị fixture/script, đầu T3 đo baseline, cuối T3 đo final sau tối ưu. Kết quả không được suy từ mock. Đo trên production build và backend thật; không dùng dev server hot reload để chấm Lighthouse.

## Fixture và URL cố định

N2 tạo fixture benchmark riêng trong `database/perf-fixture/` ở T2, không sửa dữ liệu demo/chấm hay DB cloud thật. Dùng DB test PostgreSQL 17 theo migration đích. Bộ dữ liệu xác định: 2 rạp, mỗi rạp 1 phòng, 60 vị trí/phòng (có standard/VIP/couple và ít nhất 2 segment), 30 phim, 120 suất mở bán tương lai (60/phòng, xếp không trùng kể cả 15 phút dọn), 7.200 showtime_seats; suất benchmark có 10 sold hợp lệ, 50 available, không hold đang chạy. Tạo dữ liệu sold qua fixture nhất quán booking/ticket theo DB contract, không giả status thiếu FK. Không dùng checkout đang chạy đồng thời. Dùng thời điểm anchor ghi rõ theo VN, giữ các suất tương lai ở cả baseline/final trong Tuần 3 hoặc dựng lại bằng cùng quy tắc relative-to-anchor; ghi anchor từng lần, cùng ID/cấu hình/counts. Manifest `database/perf-fixture/manifest.json` chứa movieId, cinemaId, showtimeId, date (VN), counts và fixture version; N2 xác nhận query trả có dữ liệu. N3 review rule kho/Booking và chịu tối ưu query ghế nếu trượt. N1 đo web với đúng manifest/movieId trên production build N5 cung cấp, không tự đổi phim hoặc sửa frontend.

| Phép đo | URL tương đối / điều kiện | Owner |
|---|---|---|
| PERF-LIST-01 | `GET /api/v1/movies?page=1&pageSize=20` | N2 |
| PERF-LIST-02 | `GET /api/v1/showtimes?movieId=<movieId>&cinemaId=<cinemaId>&date=<date>&page=1&pageSize=20` | N2 |
| PERF-SEAT-01 | `GET /api/v1/showtimes/<showtimeId>/seats` | N2 (N3 tối ưu logic/SQL khi trượt) |
| PERF-HOME-01 | SPA `/` production build (desktop Lighthouse) | N1 (N5 cung cấp build) |
| PERF-CSR-01 | SPA `/movies/<movieId>`, tải trực tiếp URL | N1 |
| PERF-SSR-01 | Core SSR `/share/movies/<movieId>` qua cùng origin reverse proxy | N1 (N5 hỗ trợ build/origin) |
| PERF-BUNDLE-01 | Initial JS/CSS cần cho trang chủ, tổng gzip | N1 (N4 tối ưu chunk N4, N5 tối ưu shared/build/feature N5 nếu trượt) |

Chốt ở T1 tên/format manifest, URL trên; T2 xác nhận fixture, lệnh, path script. N2 triển khai script API dùng chung tại `scripts/perf/api.mjs` đọc manifest, base URL qua biến môi trường, ghi JSON raw; CLI đích `node scripts/perf/api.mjs --base-url http://localhost:3000 --manifest database/perf-fixture/manifest.json --output <file>`. Đây là đầu ra task T2, chưa giả định file đã tồn tại. Web dùng Compose production frontend hoặc local reverse proxy đã build, cùng origin cho CSR/SSR; ghi base URL thực tế. Cloud Tuần 3 kiểm smoke riêng và ghi rõ nếu Vercel/Render/Supabase làm khác điều kiện local.

## Phép đo API

1. Ghi commit SHA, fixture version/anchor/counts, OS/CPU/RAM, Node/PG, pool, base URL, topology, công cụ và thời điểm. Dùng cùng máy/stack local Compose và phiên bản công cụ giữa baseline/final Tuần 3 nếu có thể; nếu khác phải chú thích. Không chạy song song Playwright, seed, build hoặc background load khác.
2. Warm: service/DB healthy, gọi 5 lần warm-up cho mỗi URL; đo 30 request tuần tự bằng Node fetch + performance.now(), tính từ trước request tới đọc hết body; status phải 200, kiểm JSON có dữ liệu đúng manifest. No-store, không cache HTTP; giữ kết nối/pool theo cấu hình thật. Ghi từng latency/status/bytes; báo median và p95 (nearest-rank), min/max, số lỗi. Tiêu chí đo chính của nhóm: p95 warm danh sách <200ms và ghế <100ms, không lỗi; đây là cách vận hành hóa mục tiêu đề bài, không đổi số ngưỡng.
3. Cold service: restart Core (DB giữ nguyên) trước mỗi lượt, sau khi health ready gọi URL đo ngay, 3 lượt độc lập/URL, không warm-up. Ghi latency và thời gian startup riêng; không trộn vào p95 warm, không gọi đây là cold DB. Với Free cloud, ghi cold-start nếu xảy ra tự nhiên, không cố tình ping giữ thức hoặc ép sleep; thời gian cold khác local.
4. **N2** chạy EXPLAIN (ANALYZE, BUFFERS) trên SELECT danh sách/ghế thực tế với cùng bind/filter/fixture ở DB test; lưu plan, execution time, rows, index usage, truy vấn count và kiểm N+1. Không dùng EXPLAIN cho lệnh ghi làm thay đổi fixture. DB execution time khác HTTP end-to-end. N2 lưu raw/plan và thông báo issue ghế cho N3 tối ưu Booking/SQL; N2 chạy final/retest, N3 không đo hiệu năng thay.

## Lighthouse và CSR/SSR

- **N1** dùng Chromium/Lighthouse cùng phiên bản trên production build **do N5 bàn giao**, không sửa frontend; desktop preset/throttling mặc định desktop được ghi lại, viewport/config cố định. Chạy trang chủ 3 lượt cold-browser (context mới, clear HTTP cache/storage trước mỗi lượt), lưu đủ JSON và lấy median Performance score ≥80; ghi LCP, FCP, TTFB, CLS và transferred bytes. Không lấy lượt cao nhất.
- CSR/SSR: cùng movieId, title/poster/synopsis, cùng origin, cùng backend/fixture, cùng viewport/cấu hình mạng/CPU; không mở trailer hoặc tương tác thêm. Xác nhận cả hai trang có tiêu đề/nội dung phim. Nếu SSR là trang chia sẻ HTML tối giản còn CSR là trang có chức năng tương tác/lịch chiếu, ghi rõ chênh lệch nội dung; phép đo so sánh hai route thực của dự án, không kết luận SSR luôn nhanh hơn CSR từ khác biệt đó.
- Mỗi route 3 lượt cold-browser (context mới), 3 lượt warm-browser (truy cập lần đầu warm-up rồi reload cùng context; giữ cache, không clear; ghi trạng thái HTTP cache, React Query trong memory có thể reset khi reload). Backend warm trước mọi lượt. Dùng Playwright/Navigation Timing, PerformanceObserver hoặc Lighthouse thu TTFB, FCP, LCP, DOMContentLoaded, tổng bytes và thời điểm heading phim xuất hiện; cùng phương pháp cho hai route. Báo median từng nhóm cold/warm; lưu raw và công cụ. Không gộp cold browser với cold service.
- Bundle: production Vite build, lấy tập JS/CSS initial của trang chủ kể cả chunk import cần ngay; tính tổng byte gzip từng file, không tính lazy chunks chưa tải hoặc poster; ghi manifest/danh sách file và byte. Giữ mục tiêu ≤250 KB gzip (250.000 byte là quy ước báo cáo).

## Bàn giao và minh chứng

| Mốc | N2 — API list/seats | N1 — Lighthouse/CSR-SSR/bundle | N3/N4/N5 — xử lý nếu không đạt |
|---|---|---|---|
| T1 | Chốt fixture/URL/API manifest | Phương pháp web/cold-warm đã chốt trong Tuần 1 (N4/N5); N1 tiếp nhận từ T2 | N3 review rule seats; N5 chốt production build/route |
| T2 | Tạo seed/manifest DB test, script `scripts/perf/api.mjs`, EXPLAIN; thử cả list + seats | Chuẩn bị và thử công cụ Lighthouse/CSR-SSR/bundle trên production build N5 | N3 review query/invariant; N5 cung cấp build và cấu hình origin |
| Đầu T3 · baseline | `docs/evidence/perf/t3-baseline-api-list.md`, `t3-baseline-api-seats.md` + raw/EXPLAIN | `docs/evidence/perf/t3-baseline-web.md` + Lighthouse JSON/CSR-SSR/bundle raw | N2 tạo issue cho N3 nếu seat p95 trượt; N1 giao issue đúng N4 hoặc N5 theo chunk/feature nếu web trượt |
| Cuối T3 · final | `docs/evidence/perf/t3-final-api-list.md`, `t3-final-api-seats.md` + raw/EXPLAIN, so sánh baseline/final | `docs/evidence/perf/t3-final-web.md` + raw, so sánh baseline/final | N3 sửa Booking/query, N4 sửa feature N4, N5 sửa shared/build/feature N5; **N2/N1** đo lại đúng phương pháp |

**Phân định phép đo và sửa lỗi:** N2 sở hữu fixture/script/số đo API list+seats; N1 sở hữu số đo web, không gen/sửa frontend. Nếu ghế chưa đạt p95 warm <100 ms, N3 chỉ tối ưu Booking logic/truy vấn rồi giao N2 đo lại. Nếu Lighthouse <80 hoặc bundle >250.000 byte hay CSR/SSR cần tối ưu, N4 sửa chunk/component Checkout/Payment/Bookings/Tickets, N5 sửa shared/router/build/feature N5 rồi giao N1 đo lại. N5 chỉ tổng hợp evidence của N2/N1 vào CI/nghiệm thu chung.

Mỗi evidence ghi commit, lệnh, môi trường, fixture, kết quả raw, số lần chạy, median/p95, mục tiêu, đạt/chưa đạt và issue/owner nếu trượt. Đặt raw nhỏ trong thư mục evidence; file lớn dùng link CI artifact còn truy cập được hoặc lưu kèm bài nộp. Không ghi token/secret/PII. Baseline đầu T3 không đạt vẫn bàn giao raw và issue; cuối T3 phải đo final và ghi rõ phần chưa đạt nếu không sửa kịp. Không yêu cầu autocannon hay tính năng mở rộng.

