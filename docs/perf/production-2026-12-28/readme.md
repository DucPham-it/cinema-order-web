# Performance & Testing Evidence

## 1. Tổng quan

Tài liệu tổng hợp kết quả đo hiệu năng, kiểm thử và kiểm tra bảo mật của hệ thống Cinema Ticket Booking trên môi trường triển khai thực tế ngày 28/12/2026.

Mục tiêu:

- Đánh giá hiệu năng tải trang và dung lượng tài nguyên frontend.
- Đo thời gian phản hồi và khả năng xử lý đồng thời của các API chính.
- Đánh giá hiệu quả truy vấn và sử dụng index trong PostgreSQL.
- So sánh hiệu năng giữa Client-Side Rendering (CSR) và Server-Side Rendering (SSR).
- Kiểm tra mức độ bao phủ mã nguồn API.
- Kiểm tra các lỗ hổng đã biết trong dependency của hệ thống.

## 2. Môi trường và công cụ

| Thành phần | Môi trường / Công cụ |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | PostgreSQL trên Supabase |
| Frontend URL | https://cinema-order-web.vercel.app |
| Backend URL | https://cinema-core.onrender.com |
| Build tool | Vite 7.3.8 |
| Frontend performance | Lighthouse, Chrome DevTools |
| API benchmark | Autocannon |
| Database performance | EXPLAIN (ANALYZE, BUFFERS) |
| Code coverage | Vitest 5.1.2, V8 Coverage |
| Dependency security | npm audit |
| Client environment | Windows, PowerShell |
| Measurement date | 2026-12-28 |

Các phép đo HTTP được thực hiện từ máy khách đến hệ thống triển khai thực tế, do đó kết quả bao gồm độ trễ mạng, xử lý tại máy chủ và giao tiếp giữa các dịch vụ.

## 3. Cấu trúc minh chứng

```text
docs/perf/
├── README.md
├── lighthouse/
├── autocannon/
├── database/
├── bundle/
├── csr-ssr/
├── test-coverage/
└── security/
```

| Thư mục | Nội dung |
|---|---|
| lighthouse/ | Báo cáo Lighthouse của trang chủ trên desktop và mobile |
| autocannon/ | Kết quả benchmark API ở các mức concurrency khác nhau |
| database/ | Thống kê database, index và kết quả EXPLAIN ANALYZE |
| bundle/ | Kết quả production build và thống kê tài nguyên tải ban đầu |
| csr-ssr/ | Báo cáo so sánh CSR và SSR với cold/warm browser |
| test-coverage/ | Kết quả kiểm thử, coverage summary và coverage gate |
| security/ | Kết quả npm audit của frontend và dependency tại root |

## 4. Lighthouse

### 4.1. Phương pháp đo

- Đo trên trang chủ của hệ thống đã triển khai.
- Sử dụng Lighthouse Navigation mode.
- Thực hiện 3 lượt đo desktop và 1 lượt đo mobile.
- Sử dụng trung vị của 3 lượt desktop làm kết quả đại diện.
- Mobile được sử dụng như kết quả tham khảo bổ sung.

### 4.2. Kết quả điểm Lighthouse

| Lượt đo | Performance | Accessibility | Best Practices | SEO |
|---|---:|---:|---:|---:|
| Desktop 1 | 94 | 96 | 96 | 92 |
| Desktop 2 | 98 | 96 | 96 | 92 |
| Desktop 3 | 96 | 96 | 96 | 92 |
| Desktop (Median) | 96 | 96 | 96 | 92 |
| Mobile | 82 | 96 | 96 | 92 |

### 4.3. Chỉ số hiệu năng

| Chỉ số | Desktop (Median) | Mobile |
|---|---:|---:|
| First Contentful Paint (FCP) | 543.53 ms | 1642.49 ms |
| Largest Contentful Paint (LCP) | 1368.30 ms | 4666.03 ms |
| Speed Index | 901.94 ms | 2164.67 ms |
| Total Blocking Time (TBT) | 0 ms | 24 ms |
| Cumulative Layout Shift (CLS) | 0.00025 | 0.00036 |

### 4.4. Đánh giá

Điểm Performance trung vị trên desktop đạt 96/100, vượt yêu cầu tối thiểu 80 điểm.

Trang chủ có độ ổn định bố cục cao và thời gian blocking thấp. Tuy nhiên, LCP trên mobile còn tương đối cao, cho thấy khả năng cải thiện thông qua tối ưu tài nguyên hình ảnh và tài nguyên chặn hiển thị.

Minh chứng: [lighthouse/](./lighthouse/).

## 5. Frontend Bundle

### 5.1. Phương pháp đo

Thực hiện production build:

```bash
cd apps/web
npm run build
```

Kết hợp kết quả gzip của Vite với danh sách tài nguyên tải ban đầu trong Chrome DevTools Network để đánh giá dung lượng JavaScript và CSS.

Các chunk chỉ tải khi truy cập chức năng khác không được tính vào initial bundle của trang chủ.

### 5.2. Kết quả

| Thành phần | Dung lượng |
|---|---:|
| Entry JavaScript (minified) | 523.63 kB |
| Entry JavaScript (gzip) | 169.83 kB |
| Entry CSS (gzip) | 14.50 kB |
| Initial JavaScript (gzip, tổng hợp) | 243.19 kB |
| Initial JavaScript + CSS (gzip, ước tính) | 260.29 kB |
| Production build duration | 5.54 s |

### 5.3. Đánh giá

Dung lượng initial JavaScript và CSS ước tính vượt ngưỡng mục tiêu 250 kB. Kết quả cho thấy cần tiếp tục tối ưu các dependency và chunk được tải trong lần truy cập đầu tiên.

Giá trị tổng hợp cần được xác nhận lại bằng danh sách đầy đủ các CSS chunk trước khi sử dụng làm số liệu chính thức cho coverage của initial bundle.

Minh chứng: [bundle/](./bundle/).

## 6. API Benchmark

### 6.1. Phương pháp đo

Sử dụng Autocannon để benchmark các API trên môi trường production với cấu hình:

- Concurrent connections: 1, 5 và 10.
- Requests per scenario: 20.
- Pipelining: 1.
- HTTP method: GET.
- Thực hiện request làm nóng trước khi đo.
- Thu thập latency, percentile, requests per second, HTTP status và số lỗi.

Ví dụ:

```bash
autocannon -c 1 -a 20 -j "<API_URL>"
```

Các API danh sách trong phép đo này sử dụng `pageSize=100`.

### 6.2. Các endpoint được kiểm thử

| API | Endpoint |
|---|---|
| Movies | GET /api/v1/movies |
| Genres | GET /api/v1/genres |
| Showtimes | GET /api/v1/showtimes |
| Seats | GET /api/v1/showtimes/:showtimeId/seats |

### 6.3. Average Response Time

Đơn vị: millisecond (ms).

| API | Concurrency 1 | Concurrency 5 | Concurrency 10 |
|---|---:|---:|---:|
| Movies | 629.55 | 840.10 | 1525.65 |
| Genres | 636.55 | 793.65 | 1336.15 |
| Showtimes | 654.80 | 837.85 | 1333.40 |
| Seats | 635.50 | 837.50 | 1400.10 |

### 6.4. P50 Latency

Đơn vị: millisecond (ms).

| API | Concurrency 1 | Concurrency 5 | Concurrency 10 |
|---|---:|---:|---:|
| Movies | 621 | 703 | 1445 |
| Genres | 610 | 701 | 1229 |
| Showtimes | 607 | 831 | 1098 |
| Seats | 601 | 756 | 1399 |

### 6.5. P99 Latency

Đơn vị: millisecond (ms).

| API | Concurrency 1 | Concurrency 5 | Concurrency 10 |
|---|---:|---:|---:|
| Movies | 780 | 1465 | 2219 |
| Genres | 1007 | 1240 | 1969 |
| Showtimes | 1166 | 1229 | 2189 |
| Seats | 1159 | 1486 | 2099 |

### 6.6. Requests per Second

| API | Concurrency 1 | Concurrency 5 | Concurrency 10 |
|---|---:|---:|---:|
| Movies | 1.54 | 4.00 | 5.00 |
| Genres | 1.54 | 5.00 | 5.00 |
| Showtimes | 1.43 | 5.00 | 5.00 |
| Seats | 1.54 | 5.00 | 5.00 |

### 6.7. Độ ổn định

| Chỉ số | Kết quả |
|---|---:|
| Benchmark scenarios | 12 |
| Total requests | 240 |
| Successful requests (HTTP 200) | 240 |
| HTTP errors | 0 |
| Timeouts | 0 |
| Success rate | 100% |

### 6.8. So sánh Vercel Proxy và Render trực tiếp

Thực hiện thêm hai phép đo với concurrency bằng 1 để khảo sát ảnh hưởng của Vercel rewrite đối với thời gian phản hồi.

| API | Vercel Proxy | Render trực tiếp | Chênh lệch Render - Vercel |
|---|---:|---:|---:|
| Movies | 629.55 ms | 652.90 ms | +23.35 ms |
| Seats | 635.50 ms | 618.71 ms | -16.79 ms |

Hai phép đo bổ sung thực hiện tổng cộng 40 request, toàn bộ đều trả về HTTP 200.

Kết quả chưa cho thấy Vercel Proxy là nguyên nhân chính gây ra độ trễ API. Chênh lệch giữa hai đường truy cập tương đối nhỏ và có thể chịu ảnh hưởng của biến động mạng.

### 6.9. Đánh giá

Các API hoạt động ổn định trong phạm vi tải được kiểm thử, với tổng cộng 280/280 request thành công.

Tuy nhiên, thời gian phản hồi trung bình trên môi trường production chưa đạt mục tiêu dưới 200 ms đối với API danh sách và dưới 100 ms đối với API trạng thái ghế.

Do số lượng request trong mỗi kịch bản còn nhỏ, kết quả không đại diện cho khả năng chịu tải tối đa của hệ thống. Phép đo production này cũng không thay thế benchmark P95 trên fixture và môi trường local được quy định trong performance runbook.

Minh chứng: [autocannon/](./autocannon/).

## 7. PostgreSQL Query Performance

### 7.1. Thống kê dữ liệu

Các phép đo được thực hiện trên schema `cinema_core` của PostgreSQL.

Một số bảng chính:

| Bảng | Số bản ghi ước tính |
|---|---:|
| movies | 82 |
| genres | 19 |
| cinemas | 14 |
| auditoriums | 51 |
| showtimes | 872 |
| seats | 5679 |
| showtime_seats | 106402 |

Số lượng bản ghi được lấy từ `pg_stat_user_tables` và phản ánh thống kê ước tính tại thời điểm đo.

### 7.2. Phương pháp đo

Sử dụng các câu truy vấn tương ứng với nghiệp vụ đọc dữ liệu của Core API và phân tích bằng:

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT ...;
```

Thu thập các thông tin:

- Planning Time.
- Execution Time.
- Actual Rows.
- Index Scan và Sequential Scan.
- Join Strategy.
- Shared Buffer Hits.

Đồng thời kiểm tra danh sách index và thống kê sử dụng index thông qua `pg_indexes` và `pg_stat_user_indexes`.

### 7.3. Kết quả EXPLAIN ANALYZE

| Truy vấn | Planning Time (ms) | Execution Time (ms) |
|---|---:|---:|
| Movies List | 4.974 | 4.423 |
| Movies Count | 0.331 | 0.182 |
| Genres List | 3.044 | 2.467 |
| Genres Count | 0.339 | 0.107 |
| Showtimes List | 9.800 | 1.491 |
| Showtimes Count | 1.448 | 0.186 |
| Showtime Detail | 1.748 | 0.276 |
| Showtime Seats | 1.765 | 1.331 |

Execution Time trung bình của 8 truy vấn là 1.308 ms.

Tất cả truy vấn được đo có Execution Time dưới 5 ms.

### 7.4. Đánh giá index

Các index được sử dụng trong những execution plan đã phân tích bao gồm:

| Index | Vai trò |
|---|---|
| genres_name_key | Hỗ trợ truy vấn và sắp xếp thể loại |
| showtimes_movie_starts | Hỗ trợ lọc suất chiếu theo phim và thời gian |
| cinemas_pkey | Hỗ trợ liên kết dữ liệu rạp |
| showtimes_id_auditorium_id_key | Hỗ trợ truy xuất thông tin suất chiếu |
| showtime_seats_layout | Hỗ trợ truy xuất và sắp xếp sơ đồ ghế |
| price_rules_one_active | Hỗ trợ truy xuất quy tắc giá ghế đang hoạt động |

Truy vấn sơ đồ ghế trả về 120 bản ghi với Execution Time bằng 1.331 ms, mặc dù bảng `showtime_seats` có khoảng 106402 bản ghi.

Execution plan sử dụng Index Scan trên `showtime_seats_layout` và `price_rules_one_active`. Kết quả giá ghế được materialize để tái sử dụng trong quá trình join.

Các Sequential Scan trên bảng nhỏ như movies hoặc auditoriums không nhất thiết là dấu hiệu của truy vấn kém hiệu quả.

### 7.5. So sánh thời gian SQL và HTTP

| API | Tổng SQL Execution Time | Average HTTP Response Time |
|---|---:|---:|
| Movies | 4.605 ms | 629.55 ms |
| Genres | 2.574 ms | 636.55 ms |
| Showtimes | 1.677 ms | 654.80 ms |
| Seats | 1.607 ms | 635.50 ms |

Các giá trị SQL và HTTP được đo độc lập, không phải kết quả tracing của cùng một request.

Kết quả cho thấy thời gian thực thi SQL tương đối thấp trong điều kiện buffer đã được làm nóng. Chưa có bằng chứng cho thấy các truy vấn được phân tích là nguyên nhân chính gây ra độ trễ HTTP.

Cần thực hiện thêm đo đạc ở backend và kết nối giữa các dịch vụ để xác định chính xác nguồn độ trễ.

Minh chứng: [database/](./database/).

## 8. So sánh CSR và SSR

### 8.1. Phương pháp đo

Thực hiện đo trên hai trang sử dụng cùng một mã phim:

- CSR: `/movies/:movieId`.
- SSR: `/share/movies/:movieId`.

Mỗi phương pháp rendering được kiểm thử trong hai điều kiện:

- Cold browser: bật Clear Storage trong Lighthouse.
- Warm browser: tắt Clear Storage và cho phép tái sử dụng browser cache.

Mỗi điều kiện thực hiện 3 lượt đo, tổng cộng 12 lượt. Trung vị được sử dụng làm kết quả đại diện.

### 8.2. Cold Browser

| Chỉ số | CSR | SSR |
|---|---:|---:|
| Performance Score | 97 | 100 |
| FCP | 543.37 ms | 562.99 ms |
| LCP | 1285.76 ms | 562.99 ms |
| Speed Index | 712.78 ms | 678.03 ms |
| TBT | 0 ms | 0 ms |
| CLS | 0 | 0 |
| Initial Server Response Time | 53 ms | 55 ms |
| Total Transfer Size | 547.76 kB | ~1.76 kB |

### 8.3. Warm Browser

| Chỉ số | CSR | SSR |
|---|---:|---:|
| Performance Score | 100 | 100 |
| FCP | 274.48 ms | 561.45 ms |
| LCP | 315.30 ms | 561.45 ms |
| Speed Index | 609.28 ms | 675.99 ms |
| TBT | 0 ms | 0 ms |
| CLS | 0 | 0 |
| Initial Server Response Time | 58 ms | 58 ms |
| Total Transfer Size | 7.257 kB | 0.997 kB |

### 8.4. Đánh giá

Trong điều kiện Cold Browser:

- SSR có LCP thấp hơn CSR khoảng 56.21%.
- SSR tải ít tài nguyên hơn do trả về HTML được render từ máy chủ.
- CSR cần tải JavaScript và thực hiện các request lấy dữ liệu để hoàn thiện giao diện.

Trong điều kiện Warm Browser:

- LCP của CSR giảm khoảng 75.48% so với Cold Browser.
- CSR tận dụng browser cache để giảm lượng tài nguyên tải lại.
- LCP của CSR thấp hơn SSR khoảng 43.84%.

Ở lượt đo CSR Warm Browser đầu tiên, dung lượng tài nguyên tải vẫn ở mức 526.96 kB, trong khi hai lượt sau chỉ khoảng 7 kB. Tất cả lượt đo được giữ lại và sử dụng trung vị để hạn chế ảnh hưởng của biến động.

### 8.5. Giới hạn của phép so sánh

Trang CSR cung cấp giao diện chi tiết phim và các chức năng tương tác, trong khi trang SSR chủ yếu phục vụ chia sẻ nội dung và hiển thị thông tin phim.

Do hai trang không hoàn toàn tương đương về nội dung và chức năng, không thể sử dụng kết quả này để kết luận SSR luôn nhanh hơn CSR hoặc ngược lại.

Các báo cáo hiện tại được thu thập bằng Lighthouse, chưa bao gồm đầy đủ các phép đo DOMContentLoaded và thời điểm tiêu đề phim hiển thị bằng Playwright theo performance runbook.

Minh chứng: [csr-ssr/](./csr-ssr/).

## 9. Testing & API Code Coverage

### 9.1. Lệnh thực hiện

```bash
npm run coverage:api
npm run coverage:check
```

Coverage được đo bằng Vitest V8 Coverage với phạm vi:

```text
services/api/src/**/*.js
```

### 9.2. Kết quả kiểm thử

| Chỉ số | Node Test | Vitest | Tổng |
|---|---:|---:|---:|
| Passed | 80 | 698 | 778 |
| Failed | 0 | 0 | 0 |
| Skipped | 0 | 173 | 173 |
| Total | 80 | 871 | 951 |

Tất cả 778 test được thực thi đều thành công.

173 test chưa được thực thi, chủ yếu thuộc các integration test sử dụng PostgreSQL.

### 9.3. Kết quả Code Coverage

| Chỉ số | Covered | Total | Coverage |
|---|---:|---:|---:|
| Statements | 2124 | 3369 | 63.04% |
| Branches | 1382 | 2269 | 60.90% |
| Functions | 401 | 731 | 54.85% |
| Lines | 2043 | 3078 | 66.37% |

Tổng số file mã nguồn API được tính coverage: 54.

### 9.4. Line Coverage theo module

| Module | Line Coverage |
|---|---:|
| Middleware | 100% |
| Reporting | 100% |
| Realtime | 96.34% |
| Payment Events | 95.23% |
| Credentials | 93.58% |
| Booking | 75.98% |
| Community | 73.56% |
| Users | 63.57% |
| Auth | 61.27% |
| Showtimes | 60.58% |
| Operations | 60.34% |
| Tickets | 53.96% |
| Catalog | 27.17% |

### 9.5. Coverage Gate

```text
API lines: 2043/3078 (66.37%) across 54 files
```

| Tiêu chí | Kết quả |
|---|---|
| Required Line Coverage | >= 60% |
| Actual Line Coverage | 66.37% |
| Coverage Gate | PASS |
| Coverage Gate Tests | 14/14 passed |

Hệ thống đạt yêu cầu tối thiểu về API Line Coverage. Tuy nhiên, cần tiếp tục bổ sung kiểm thử cho các module có coverage thấp và thực hiện đầy đủ các integration test đã bị skip.

Minh chứng: [test-coverage/](./test-coverage/).

## 10. Dependency Security

### 10.1. Lệnh thực hiện

```bash
npm audit
npm --prefix apps/web audit
```

### 10.2. Kết quả

| Thành phần | Vulnerabilities |
|---|---:|
| Root dependencies | 0 |
| Frontend dependencies | 0 |

Tại thời điểm kiểm tra, npm audit không phát hiện lỗ hổng đã biết trong các dependency được kiểm tra.

Kết quả này không thay thế việc đánh giá bảo mật mã nguồn, kiểm thử phân quyền hoặc kiểm thử các lỗ hổng ở cấp ứng dụng.

Minh chứng: [security/](./security/).

## 11. Tổng hợp kết quả

| Tiêu chí | Mục tiêu | Kết quả | Đánh giá |
|---|---|---|---|
| Lighthouse Desktop | >= 80 | 96 | PASS |
| Initial JS + CSS gzip | <= 250 kB | ~260.29 kB | Chưa đạt, cần xác nhận lại |
| Movies API | < 200 ms | 629.55 ms | Chưa đạt trên production |
| Genres API | < 200 ms | 636.55 ms | Chưa đạt trên production |
| Showtimes API | < 200 ms | 654.80 ms | Chưa đạt trên production |
| Seats API | < 100 ms | 635.50 ms | Chưa đạt trên production |
| PostgreSQL Query Analysis | EXPLAIN ANALYZE | 8 truy vấn | Completed |
| CSR vs SSR | Đánh giá thực nghiệm | 12 lượt Lighthouse | Completed with limitations |
| API Line Coverage | >= 60% | 66.37% | PASS |
| Coverage Gate | Pass | Pass | PASS |
| Root Dependency Audit | 0 vulnerabilities | 0 | PASS |
| Frontend Dependency Audit | 0 vulnerabilities | 0 | PASS |

Các giá trị HTTP trong bảng sử dụng Average Latency tại concurrency bằng 1. Kết quả không thay thế tiêu chí P95 được quy định trong performance runbook.

## 12. Hạn chế và hướng cải thiện

### 12.1. Hạn chế

- Độ trễ mạng và hạ tầng cloud ảnh hưởng đến kết quả benchmark API.
- Mỗi kịch bản Autocannon chỉ sử dụng 20 request, chưa đủ để đánh giá khả năng chịu tải dài hạn hoặc tải tối đa.
- Chưa thực hiện đầy đủ benchmark local trên performance fixture theo runbook.
- Dung lượng initial bundle cần được xác nhận lại với toàn bộ CSS chunk.
- Kết quả EXPLAIN ANALYZE phản ánh truy vấn trong điều kiện buffer đã được làm nóng.
- Một số integration test PostgreSQL chưa được thực thi.
- Hai trang CSR và SSR chưa hoàn toàn tương đương về nội dung và chức năng.
- Một số minh chứng database và bundle được tổng hợp lại từ kết quả đo đã lưu, không phải toàn bộ log hoặc ảnh chụp gốc.

### 12.2. Hướng cải thiện

- Tiếp tục tối ưu code splitting và dependency được tải ban đầu.
- Tối ưu kích thước poster và các tài nguyên hình ảnh.
- Bổ sung đo thời gian xử lý request tại backend và thời gian giao tiếp với database.
- Thực hiện benchmark với số lượng request lớn hơn trong môi trường kiểm thử được kiểm soát.
- Bổ sung integration test sử dụng PostgreSQL test database.
- Nâng cao coverage cho các module Catalog và Tickets.
- Bổ sung phép đo CSR/SSR bằng Playwright.
- Định kỳ kiểm tra dependency bằng npm audit.

## 13. Kết luận

Hệ thống đạt mục tiêu Lighthouse Desktop và API Line Coverage. Các API được kiểm thử hoạt động ổn định trong phạm vi tải khảo sát, với tỷ lệ HTTP 200 đạt 100% và không phát sinh timeout.

Kết quả phân tích PostgreSQL cho thấy các truy vấn được khảo sát có thời gian thực thi thấp và sử dụng index phù hợp.

Tuy nhiên, thời gian phản hồi API trên môi trường production và dung lượng tài nguyên tải ban đầu vẫn cần tiếp tục cải thiện. Các kết quả trong thư mục này được sử dụng làm minh chứng cho quá trình đánh giá hiệu năng và kiểm thử, đồng thời làm cơ sở đối chiếu cho những lần tối ưu tiếp theo.