# Đo hiệu năng web (W2-N1-AC17)

## Hai URL benchmark

Sau khi cả frontend Vercel và Core API Render đã deploy cùng phiên bản, mở hai URL với cùng một UUID phim công khai:

| Phương thức | URL |
|---|---|
| CSR | `https://cinema-order-web.vercel.app/benchmark/csr/movies/<movieId>` |
| SSR | `https://cinema-order-web.vercel.app/benchmark/ssr/movies/<movieId>` |

CSR dùng entry React/Vite riêng. HTML ban đầu chứa một root rỗng, sau đó trình duyệt gọi `/api/v1/movies/:movieId` và tải các trang thể loại cần thiết. Entry này dùng React và component trình bày chung, không khởi động router hay shell nghiệp vụ của SPA. SSR dùng Express gọi trực tiếp cùng catalog repository và render component bằng `renderToStaticMarkup` ở mỗi request. HTML SSR hiển thị khi tắt JavaScript và không hydrate.

Cả hai dùng tiếng Việt, giao diện sáng, cùng breakpoint 640 px, CSS `/benchmark-assets/movie.css`, font Manrope và Big Shoulders Display, cùng URL và thuộc tính ảnh. Poster nhận URL HTTPS không có thông tin xác thực. Nếu thiếu URL hợp lệ, cả hai hiển thị cùng placeholder. Nếu URL tải lỗi, ảnh có cùng alt text và nền. Ngày khởi chiếu dùng trường `releaseDate` từ cột hiện có trong catalog. DTO công khai hiện chưa có đạo diễn, diễn viên và quốc gia. Các trường đó dùng “Chưa có thông tin” trên cả hai trang.

Vercel rewrite SSR sang `CORE_API_ORIGIN` và CSR sang file build `benchmark-csr.html` trước SPA fallback. Với Root Directory là `apps/web`, build cần đọc được `packages/` bên ngoài thư mục này. Vercel có thể phục vụ file HTML tĩnh từ edge dù browser nhận `no-store`. Ghi nhận khác biệt topology này khi phân tích TTFB production. [Cấu hình build Vercel](https://vercel.com/docs/builds/configure-a-build), [Vercel CDN Cache](https://vercel.com/docs/caching/cdn-cache).

Route SSR có quota riêng là 120 request/phút cho mỗi IP mà Express xác định. Một phiên compare cần 16 request SSR với 5 lượt và tối đa 61 request với 20 lượt, gồm kiểm tra HTML ban đầu, warm-up và hai navigation mỗi lượt. Core dùng địa chỉ kết nối khi `TRUST_PROXY_HOPS=0` (mặc định). Nginx thêm địa chỉ kết nối vào cuối `X-Forwarded-For`, nên một hop phù hợp khi Nginx là proxy duy nhất và Core chỉ nhận kết nối qua nó. Với Vercel và Render, số hop phải khớp chuỗi proxy thực tế. Khi Core dùng địa chỉ của proxy, các phiên qua cùng IP proxy sẽ chia sẻ quota SSR. [Express behind proxies](https://expressjs.com/guide/behind-proxies/).

Có thể kiểm tra local với Core API tại `http://localhost:3000` và Vite dev hoặc preview. Để đo local, dùng `npm --prefix apps/web run build` rồi `npm --prefix apps/web run preview` (origin mặc định `http://localhost:4173`). Có thể trỏ proxy về Core local khác bằng `$env:CORE_DEV_ORIGIN`. Sandbox Docker `compose.yaml` phục vụ production build qua Nginx tại `http://localhost:4182`. Dùng Vite dev chỉ để phát triển.

## Chuẩn bị trên Windows PowerShell

Cần Node.js 22 LTS, npm và Chromium. Từ thư mục gốc của repo:

```powershell
npm.cmd ci
npx.cmd playwright install chromium
```

`npm ci` cài Playwright theo lockfile. Chỉ cài thêm Lighthouse nếu dùng `--mode lighthouse` hoặc `--mode all`:

```powershell
npm.cmd install --no-save --package-lock=false lighthouse@12.8.2
```

Chọn phim từ API production. Chọn phim có poster và tóm tắt để kiểm tra đủ tài nguyên. Nếu danh sách ở trang đầu chưa có phim phù hợp, tăng `page`:

```powershell
$benchmarkOrigin = 'https://cinema-order-web.vercel.app'
(Invoke-RestMethod "$benchmarkOrigin/api/v1/movies?page=1&pageSize=20").data.items |
  Format-Table id, title, posterUrl

$benchmarkMovieId = Read-Host 'Nhap UUID phim da chon'
$benchmarkMovie = (Invoke-RestMethod "$benchmarkOrigin/api/v1/movies/$benchmarkMovieId").data
$benchmarkMovie | Select-Object id, title, synopsis, posterUrl, releaseDate, genreIds

$benchmarkOutput = 'perf-results/production-csr-ssr-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
New-Item -ItemType Directory -Path $benchmarkOutput | Out-Null
$benchmarkManifest = Join-Path $benchmarkOutput 'manifest.json'
@{ movieId = $benchmarkMovie.id } | ConvertTo-Json | Set-Content -Encoding Ascii $benchmarkManifest
```

Chế độ compare chỉ yêu cầu `movieId`. Dùng manifest fixture local nếu đã xác nhận UUID và dữ liệu phim khớp origin cần đo. Manifest production riêng lưu cùng kết quả để có thể lặp lại phép đo.

Trước khi chạy, mở cả hai URL và refresh. Kiểm tra cùng phim, thể loại, mô tả và poster. Xem response HTML gốc để kiểm tra CSR có root rỗng và SSR có nội dung. Tắt JavaScript để xác nhận SSR vẫn hiển thị. Trong Network kiểm tra CSS, font, poster thành công và hai document gửi `Cache-Control: no-store`. Dùng cùng máy, Chromium, bản build frontend/backend, cơ sở dữ liệu, mạng, viewport và thiết lập CPU. Tránh chạy đồng thời build, test hoặc bài đo tải.

## Chạy compare

```powershell
node scripts/perf/web.mjs --mode compare --base-url $benchmarkOrigin --manifest $benchmarkManifest --dist apps/web/dist --output-dir $benchmarkOutput --runs 5
```

Mỗi lượt gồm một lần cold và một lần warm cho **mỗi** phương thức. Dùng `--runs 5` trở lên (tối đa 20). CLI mặc định 3 để tương thích lệnh cũ. Chế độ compare đo build đang được phục vụ từ origin. `--dist` được dùng khi đo bundle để đối chiếu byte với build local. Có thể dùng `--chrome-path` để chỉ định chung một binary Chrome cho Playwright và Lighthouse.

- **Cold browser cache** dùng Chromium context mới cho mỗi phương thức. **Warm browser cache** reload trong cùng context. Script không dùng request interception. Chromium áp dụng header cache thực tế cho CSS, JS, ảnh và font. Core API và hai HTML benchmark dùng `no-store`. Warm vẫn phải fetch HTML và các dữ liệu `no-store`, còn asset có cache có thể được dùng lại hoặc revalidate.
- Script khởi động một Chromium, dùng viewport 1365×768, DPR 1, locale vi-VN, timezone Asia/Ho_Chi_Minh, tắt service worker và dùng cùng CPU/mạng của máy đo. Script luân phiên thứ tự CSR trước và SSR trước. Trước mỗi lượt, Node gọi API phim, SSR và API thể loại khi cần để làm nóng backend. Node dùng cache riêng với Chromium. Cold ở đây là cache trình duyệt, còn trạng thái CDN và backend có thể đã ấm.
- Script kiểm tra HTML gốc trước khi đo. Sau mỗi navigation, script đối chiếu tiêu đề, tóm tắt, thông tin phim, URL ảnh, CSS, font và cấu trúc giữa các lượt. Kiểm tra `comparability.valid` và `comparability.warnings` trong báo cáo. Nếu hai trang không tương đương, `--strict` trả mã 2 ở cả `compare` và `all`. Khi bỏ `--strict`, script vẫn cảnh báo và lỗi tương đương không làm đổi mã thoát. Cả hai trường hợp đều lưu báo cáo để chẩn đoán.
- `compare-raw.json` trong `$benchmarkOutput` chứa các lượt cold/warm, median và kết quả kiểm tra tương đương. `summary.json` lưu cấu hình, SHA checkout, phiên bản tool/Chromium, fixture, kết quả và lỗi nếu có. Ghi riêng SHA đã deploy nếu khác SHA checkout. Dùng thư mục đầu ra mới cho mỗi lần đo để bảo toàn evidence.

| Chỉ số | Cách đọc |
|---|---|
| TTFB | Thời gian từ gửi request đến byte phản hồi đầu tiên theo Navigation Timing. |
| FCP, LCP | Paint nội dung đầu tiên và phần tử nội dung lớn nhất quan sát được trong cửa sổ đo. |
| DOMContentLoaded | Thời điểm xử lý xong sự kiện DOMContentLoaded tính từ đầu navigation. |
| `headingMs` | Lúc tiêu đề phim đã có trong DOM và có hộp hiển thị. Đây là mốc quan sát nội dung, còn FCP/LCP phản ánh paint. |
| `transferredBytes`, `javascriptTransferredBytes` | Byte mã hóa CDP ghi nhận cho các response hoàn tất trong cửa sổ đo, và phần byte thuộc script. |
| `requestCount` | Số request ID Chromium ghi nhận trong cửa sổ đo, gồm tài nguyên phục vụ từ cache. |

So sánh này áp dụng cho entry React/Vite CSR và Express + React static markup SSR của dự án. Vercel, Render, CDN, font và poster bên ngoài vẫn có thể tạo biến động. Giá trị `null` nghĩa là chỉ số chưa quan sát được. Có thể giữ nguyên `--idle-ms` mặc định hoặc chọn cùng cửa sổ dài hơn nếu tài nguyên chưa kết thúc. Evidence lịch sử dùng trang chi tiết và trang chia sẻ có payload khác, nên không gộp với kết quả hai route mới.

## Lighthouse trang chủ và bundle

- `--mode lighthouse` chạy Lighthouse desktop với simulated throttling. Mỗi lượt có Chrome profile mới và JSON tại `lighthouse/home-N.json`. Median mục tiêu từ 80 điểm.
- `--mode bundle` đọc response body của JS/CSS trang chủ qua CDP rồi tính gzip. Asset cùng origin được đối chiếu với `--dist` và tính một lần theo file. Asset ngoài origin như CSS Google Fonts được tính theo response thực tế, với mỗi URL khác nhau tính riêng. Kết quả trong `bundle-raw.json`, mục tiêu tối đa 250.000 byte gzip.
- `--mode all` chạy cả ba. Nếu lỗi runtime, `summary.json` ghi `completed: false` và CLI thoát mã 1. `--strict` trả mã 2 khi trượt ngưỡng Lighthouse, trượt ngưỡng bundle hoặc hai trang benchmark không tương đương. Dùng `node scripts/perf/web.mjs --help` để xem toàn bộ tùy chọn.

## Kiểm thử chức năng

```powershell
npx.cmd vitest run scripts/perf/web.test.mjs
npm.cmd --prefix apps/web run build
npx.cmd playwright test --config playwright.benchmark.config.js
```

Bộ Playwright dùng production build với Express fixture cục bộ để kiểm tra refresh, nội dung SSR khi tắt JavaScript, layout mobile/desktop và các trường hợp lỗi. Test catalog PostgreSQL trong Core chạy với `TEST_DATABASE_URL` trỏ tới database thử nghiệm local đã migrate.
