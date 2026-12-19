# W2-N1-AC17 - Script đo web performance (N1)

Phạm vi duy nhất của N1: `scripts/perf/web.mjs`, `web.test.mjs` và hướng dẫn này. Script **không** đo API list/seats (N2), không thay đổi frontend (N4/N5), không sửa migration/fixture (N2), không thay CI/deploy (N5).

## Điều kiện trước khi chạy

- Node.js **22.22+** (theo repo), Chromium/Google Chrome và production build React/Vite **do N5 bàn giao**. Không dùng Vite dev/HMR hoặc mock làm kết quả nghiệm thu.
- Một **origin duy nhất** phục vụ: `/` và `/movies/:movieId` từ production build SPA; `/share/movies/:movieId` phải đi tới **Core SSR thật**; `/api/v1/*` phải đi tới **Core API thật**. Chỉ `vite preview` thường không proxy `/share`; cần reverse proxy/rewrite do N5 cấu hình.
- Fixture N2 đã nạp vào DB test, `database/perf-fixture/manifest.json` khớp DB. Script chỉ **đọc** fixture và HTTP endpoints, không seed/chỉnh sửa dữ liệu.
- Không chạy song song build, seed, Playwright E2E, các bài đo tải khác. Giữ cùng Chrome/Lighthouse/Playwright, máy, cấu hình mạng, fixture, origin/topology ở baseline và final.

Cài **tooling tạm** tại repo root, không chỉnh `package.json`/`package-lock.json` do N5 sở hữu:

```bash
npm install --no-save --package-lock=false playwright@1.57.0 lighthouse@12.8.2
npx playwright install chromium
```

Chạy unit test với Vitest từ các devDependencies của repo.

```bash
npx vitest run scripts/perf/web.test.mjs
```

Nếu Lighthouse không tự phát hiện đúng Chrome, truyền `--chrome-path` (trên Windows đặt trong dấu nháy kép). Tùy chọn này dùng **cùng binary** cho Lighthouse và Playwright. Ghi lại version Chrome thực tế khi so sánh các lượt đo.

## Tuần 2: chạy thử (chưa phải baseline)

N5 bàn giao origin có reverse proxy production. Ví dụ **chỉ minh họa** `http://localhost:8080`; thay bằng origin thật:

```bash
node scripts/perf/web.mjs --mode all --base-url http://localhost:8080 --manifest database/perf-fixture/manifest.json --dist apps/web/dist --output-dir perf-results/web-w2-smoke --runs 1
```

`--runs 1` chỉ dùng để kiểm tra công cụ có chạy. Nếu build/DB/origin N5/N2 chưa bàn giao, chạy `npx vitest run scripts/perf/web.test.mjs` và `node scripts/perf/web.mjs --help` để kiểm tra unit test và các tùy chọn CLI.

## Tuần 3: baseline và final

Với cùng manifest, build production tương ứng và cùng origin/reverse proxy:

```bash
node scripts/perf/web.mjs --mode all --base-url http://localhost:8080 --manifest database/perf-fixture/manifest.json --dist apps/web/dist --output-dir docs/evidence/perf/t3-baseline-web-raw --runs 3
```

Lặp lại với `--output-dir docs/evidence/perf/t3-final-web-raw` khi N4/N5 đã bàn giao bản sửa. Không ghi đè baseline. Nếu cần, chọn riêng `--mode lighthouse`, `--mode compare`, `--mode bundle`. Dùng `--strict` **chỉ khi muốn** mã thoát 2 do trượt ngưỡng; không nên chặn việc lưu evidence baseline chưa đạt.

## Tính toán và giới hạn

- **PERF-HOME-01:** 3 Lighthouse CLI cold-browser riêng biệt, `--preset=desktop`, simulated throttling, mỗi lượt lưu **toàn bộ JSON** trong `lighthouse/home-N.json`, lấy **median** score và FCP/LCP/TTFB (server-response-time audit), CLS, transferred bytes. Mục tiêu median score **>= 80**.
- **PERF-CSR-01 / PERF-SSR-01:** với cùng `movieId`, tiêu đề phim kiểm từ Core API, 3 context Chromium mới (cold) và 3 lần reload trong chính context đó (warm); không nhấn trailer, backend được làm nóng từ Node fetch trước mỗi cặp. TTFB từ Navigation Timing; FCP và LCP từ Performance API/Observer; DCL, thời điểm hiện `h1`, bytes trên dây từ CDP `Network.loadingFinished.encodedDataLength`. Cache warm được giữ, không dùng `page.route()` (vì route interception vô hiệu HTTP cache). Lưu từng lượt trong `compare-raw.json`, tổng hợp median cold/warm. Đây **không** phải cold start service/DB. Bản SSR chia sẻ có thể đơn giản hơn CSR (không poster/lịch chiếu); không suy diễn SSR luôn nhanh hơn CSR.
  - Trước khi đo CSR/SSR, công cụ đọc HTML gốc của `/share/movies/:movieId` trong context riêng đã tắt JavaScript. Thẻ `h1` trong `main` phải khớp tiêu đề phim từ Core API. Kết quả được ghi vào `comparability.ssrSourceHeading` trong `compare-raw.json`.
  - Mô tả phim được đối chiếu với Core API ở mọi lượt cold/warm. Nếu thiếu mô tả đối chiếu hoặc có lượt sai, CLI in cảnh báo và lưu vào `comparability.warnings` trong `compare-raw.json` và `summary.json`. Số đo vẫn được lưu để chẩn đoán.
- **PERF-BUNDLE-01:** mở `/` cold với browser, quan sát **toàn bộ JS/CSS tải ban đầu** (gồm dynamic chunk cho route home). Script lấy response body qua CDP `Network.getResponseBody`, đối chiếu từng byte với file tương ứng trong `apps/web/dist/`, rồi tính `gzipSync` mỗi file đúng một lần. Chunk lazy chưa tải và poster/ảnh nằm ngoài phép đo. Mục tiêu tổng **<= 250.000 byte gzip**. Script **báo lỗi** nếu không đọc được body, nội dung khác `dist` hoặc có JS/CSS ngoài `dist`. Dữ liệu thô trong `bundle-raw.json`.

`summary.json` chứa SHA commit, Node/OS/CPU/RAM, Chrome/tool versions, manifest version/anchor/counts, origin, số lượt, đường dẫn các raw JSON và kết quả mục tiêu. Không chứa token, secrets hoặc thông tin khách hàng. Với lỗi runtime, script ghi `completed=false` và thoát mã 1. Nếu đo thành công nhưng chưa đạt mục tiêu, vẫn xuất raw/evidence và chỉ trả mã 2 khi dùng `--strict`.

Các lượt chạy `bundle` và `all` xóa `bundle-raw.json` cũ trong thư mục đầu ra trước khi kiểm tra điều kiện chạy. Dùng thư mục đầu ra riêng để lưu kết quả của từng build.

**Ranh giới phụ thuộc:** Nếu `/share` chưa reverse proxy về Core thật hoặc phim trong manifest không tồn tại, yêu cầu N5/N2 bàn giao đúng build/origin/fixture; N1 không sửa thay frontend, server hay DB.
