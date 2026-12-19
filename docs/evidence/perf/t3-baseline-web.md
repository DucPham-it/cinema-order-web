W3-N1 — Web performance baseline (AC20–AC23)
1. Phạm vi và môi trường
- Thời điểm đo: 19/12/2026, 11:29:14 (UTC+7; 2026-12-19T04:29:14.206Z). Baseline đo muộn trong tuần 3, không đại diện cho build đầu tuần.
- SHA tại thời điểm chạy công cụ: 6c6936aac17371cfe50ed3f8834b7647b22f3b2d. Đây là HEAD do script ghi nhận, chưa phải xác nhận SHA nguồn của Docker image Web/Core.
- Origin: http://localhost:4180 — SPA production qua Nginx, Core API và Core SSR thật trên Docker Compose test; PostgreSQL cinema_w2_test.
- Dist: perf-results/web-compose-dist sao chép từ /usr/share/nginx/html của container Web đang phục vụ, không dùng Vite dev/HMR.
- Máy đo: Windows x64, Intel Core i5-1155G7, 8 logical CPUs, RAM 16.867.409.920 byte; Node.js v22.22.0.
- Tooling: Playwright 1.57.0, Lighthouse 12.8.2, Chromium 143.0.7499.4; cùng Chrome binary qua --chrome-path. Viewport Playwright 1365×768; timezone Asia/Ho_Chi_Minh.
- Công cụ scripts/perf/web.mjs: unit test 18/18; smoke 1 lượt thành công sau khi đồng nhất Chrome. Báo cáo baseline completed: true, mode: all, runs: 3.
Fixture
Manifest: [database/perf-fixture/manifest.json](../../../database/perf-fixture/manifest.json), version 2, anchor date 2099-12-10. Nạp seed SQL trên DB Compose test; kiểm tra SQL xác nhận 2 rạp, 30 phim, 120 suất chiếu, 7.200 showtime seats. Seed đã thêm 2 phòng và 120 ghế (manifest 60 ghế/phòng).
- Movie ID: 33333333-3333-3333-3333-333333333333.
- Tiêu đề: Phim perf benchmark; mô tả: Synopsis perf benchmark.
- Cinema ID: 11111111-1111-1111-1111-111111111111.
- Showtime ID: 44444444-4444-4444-4444-444444444444.
- Core Movie API và SSR trả HTTP 200; SSR source heading khớp tiêu đề. Các sample CSR/SSR có cùng title/synopsis; comparability warnings rỗng.
Lệnh chạy
$chrome = "$env:LOCALAPPDATA\\ms-playwright\\chromium-1200\\chrome-win64\\chrome.exe"
node scripts/perf/web.mjs --mode all --base-url http://localhost:4180 --manifest database/perf-fixture/manifest.json --dist perf-results/web-compose-dist --output-dir docs/evidence/perf/t3-baseline-web-raw --runs 3 --chrome-path "$chrome"
Không dùng --strict để bảo toàn kết quả baseline dù trượt ngưỡng. Cold browser = context/profile mới; warm browser = reload trong cùng context. Backend được làm nóng trước mỗi cặp theo runbook; đây không phải phép đo service/DB cold start.
2. PERF-HOME-01 — Lighthouse desktop
Preset desktop, simulated throttling, 3 lượt cold browser độc lập; lấy median từng chỉ số.
Lượt	Performance (/100)	FCP (ms)	LCP (ms)	TTFB (ms)	CLS	Transferred bytes
1	99	680.84	749.54	1.707	0	487305
2	99	681.67	751.07	1.716	0	487305
3	99	690.15	764.25	1.764	0	487305
Median	99	681.67	751.07	1.716	0	487305
Ngưỡng median Performance ≥ 80: Pass tại baseline local, cao hơn ngưỡng 19 điểm. Không thay thế lần đo final.

Raw: [home-1](t3-baseline-web-raw/lighthouse/home-1.json), [home-2](t3-baseline-web-raw/lighthouse/home-2.json), [home-3](t3-baseline-web-raw/lighthouse/home-3.json), [Lighthouse summary](t3-baseline-web-raw/lighthouse-summary.json).
3. PERF-CSR-01 / PERF-SSR-01 — So sánh CSR và SSR
CSR: /movies/33333333-3333-3333-3333-333333333333.

SSR: /share/movies/33333333-3333-3333-3333-333333333333.

Mỗi route có 3 lượt cold và 3 lượt warm; cùng phim, origin, fixture và browser. Cả 12 lượt trả HTTP 200.
Median	CSR cold	SSR cold	CSR warm	SSR warm
TTFB (ms)	1.6	5.6	1.5	5.2
FCP (ms)	416	364	48	48
LCP (ms)	484	364	60	48
DOMContentLoaded (ms)	372.8	350	15.1	14.5
Heading (ms)	459.1	339.6	59.8	14.1
Transferred bytes	490775	2355	6906	1603
Phân tích
- CSR có TTFB thấp hơn SSR (cold: 1.6 so với 5.6 ms), phù hợp với việc SPA shell được phục vụ tĩnh, còn SSR cần xử lý HTML phía server. Phép đo không cô lập chi phí từng service.
- SSR cold có LCP thấp hơn 24.8%, heading sớm hơn 26.0% và transferred bytes ít hơn 99.5% so với CSR cold.
- CSR hưởng lợi lớn từ browser cache: LCP từ 484 xuống 60 ms; transferred bytes từ 490775 xuống 6906 byte (giảm khoảng 98.6%).
- Warm SSR và CSR có cùng FCP median 48 ms; SSR có heading median 14.1 ms so với CSR 59.8 ms.
- So sánh có giới hạn: CSR có lịch chiếu và JS tương tác, SSR share page đơn giản hơn và không có lịch chiếu. Cả hai không có poster ở fixture này. Không suy rộng rằng SSR luôn nhanh hơn CSR hoặc kết quả áp dụng cho mọi phim/trang/mạng.
- Bản log PowerShell được cung cấp có chuỗi 100 phÃºt Â· P; chưa xác minh đây là lỗi giải mã khi hiển thị JSON hay lỗi UI thực tế. Không ảnh hưởng kết luận title/synopsis matching, nhưng cần kiểm tra bằng UTF-8 nếu xuất hiện trong report/UI.
Raw: [CSR/SSR compare](t3-baseline-web-raw/compare-raw.json).
4. PERF-BUNDLE-01 — Initial JS/CSS gzip
Đo các request JS/CSS thực sự được tải khi mở homepage cold; ánh xạ vào dist của Web đang phục vụ, gzip từng file đúng một lần bằng gzipSync default level.
Asset	Raw bytes	Gzip bytes
assets/index-C1uP5RqA.js	453590	146949
assets/index-DR_Sw-ce.css	12866	3701
assets/pages-_GQqLJo9.js	7103	3029
assets/useQuery-BoYEJqf3.js	7984	2926
Tổng	481543	156605
Ngưỡng 250000 byte: Pass tại baseline local. Sử dụng 62.64% ngân sách; còn 93395 byte (37.36%). Không tính lazy chunk chưa tải, ảnh/poster; gzip tính từ file không đồng nhất với bytes thực tế trên dây. Browser transferred bytes của lượt bundle: 487303.

Raw: [Bundle raw](t3-baseline-web-raw/bundle-raw.json).
5. SOA, local/cloud và giới hạn nghiệm thu
- Local Compose: đường dẫn SPA tĩnh, Core REST API và Core SSR dùng cùng origin; số đo trên máy local với backend đang chạy. Không suy diễn TTFB local thành độ trễ cloud hay độ trễ riêng của từng service.
- Cold/warm browser khác với cold service: cold browser trong baseline không restart container/DB. Cloud Free có thể khác tài nguyên, mạng và thời gian đánh thức service; cần smoke/cold cloud riêng khi N5 bàn giao endpoint. Chưa có số đo cloud, không gộp vào bảng local.
- Baseline đạt cả hai ngưỡng Lighthouse/bundle nên chưa có yêu cầu tối ưu do vượt ngưỡng; nếu phát hiện vấn đề frontend, chuyển owner N4/N5, N1 đo lại.
- Final phải là lần chạy riêng trên production build cuối do N5 bàn giao, dùng cùng fixture, browser, topology và phương pháp. Lưu SHA/build provenance, raw và bảng baseline–final; không ghi đè baseline. Nếu build không đổi, ghi nhận không đổi, không suy diễn có tối ưu.
- REP-02/06: số liệu trên là đầu vào cho phân tích CSR/SSR và SOA. Chưa hoàn tất tổng hợp final/cloud.
6. Trạng thái AC
AC	Kết quả tại thời điểm baseline
W3-N1-AC20	Đã đo baseline local 3 lượt và tách browser cold/warm; còn cloud smoke/cold và xác nhận build provenance.
W3-N1-AC21	Đạt ngưỡng local baseline: 156605 / 250000 gzip byte; xác nhận lại trên final build.
W3-N1-AC22	Baseline đạt median 99; chưa đo final.
W3-N1-AC23	Có số liệu baseline và phân tích ban đầu; còn tổng hợp REP-02/06 với final/cloud.
Báo cáo tổng: [summary.json](t3-baseline-web-raw/summary.json). Raw files được tạo trên máy đo; giữ nguyên và kiểm tra nội dung trước khi commit.