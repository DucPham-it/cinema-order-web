# Cinema Ticket Booking System

React/Vite trên Vercel, ba dịch vụ Express trên Render và PostgreSQL Supabase. Xem [mục lục dự án](docs/README.md) để mở bản thiết kế, audit và phiếu giao việc ba tuần. Dùng [runbook Free và demo email](docs/runbooks/deploy-free-and-email.md) khi cấu hình cloud. Hướng dẫn dưới đây áp dụng cho mã trong gói này.

## Thành phần đã triển khai

| Thành phần | Điểm vào và phạm vi |
|---|---|
| Core | `services/api/src/server.js`, 9 API đọc phim, thể loại, rạp, combo, suất chiếu và ghế. `/docs/` (Swagger UI), `/openapi.json`, `/share/movies/:movieId` (HTML phía server). |
| Payment và Notification | Hai entry point Express và probe riêng. Notification có endpoint nội bộ gửi email demo và tạo tệp QR. Payment còn ở mức health/readiness. |
| Web | `apps/web/src/main.jsx`, Router, danh sách/tìm phim, trang chi tiết và lịch chiếu, trailer, liên kết chia sẻ. Axios xác lập sẵn nơi tích hợp session. |
| Cấu hình dùng chung | `packages/server/config.js`, `db.js`, `http.js`, `bootstrap.js`. Kiểm tra biến môi trường, Knex pool/TLS, lỗi thống nhất, request ID và graceful shutdown. |
| Hạ tầng | `render.yaml`, `apps/web/vercel.json`, `docker-compose.yml` cho PostgreSQL local, hai SQL ở `database/` và CI kiểm tra build. |

Bản này đủ để deploy hạ tầng và chạy luồng duyệt phim. Các module đăng nhập, quản trị, giữ ghế, thanh toán và soát vé vẫn cần phát triển. Core còn cần nối email vào các luồng nghiệp vụ. Swagger public chỉ liệt kê các endpoint đã có code. Contract đầy đủ và mock giữ ở `contracts/` và `scripts/mock.mjs`.

## N5 Tuần 2: tooling và UI mock

[Hướng dẫn frontend và từng module N5](apps/web/README.md) · [Playwright mock và Compose](tests/e2e/README.md)

Nhánh triển khai `codex/w2-n5-foundation` bổ sung Query 5, RHF/resolver/Zod 4, Tailwind 4, shared UI theo mẫu shadcn, provider/reducer và lazy routes. Các màn mới được kiểm bằng mock/fixture, chưa phải nghiệm thu Auth/Booking/check-in API thật.

```powershell
npm ci
npm --prefix apps/web ci
npm run contracts:check
npm run contracts:lint
npm test
npm run test:web
npm run test:mock
npm --prefix apps/web run build
npm run check:secrets
$env:PLAYWRIGHT_CHANNEL = 'msedge' # Windows có Edge; CI dùng Chromium
npm run test:e2e
```

Chạy thủ công các form với fixture có trạng thái trong RAM:

```powershell
$env:MOCK_N5_FORMS = '1'
npm run mock
# Terminal khác:
$env:CORE_DEV_ORIGIN = 'http://127.0.0.1:4010'
$env:VITE_DATA_SOURCE = 'mock'
npm --prefix apps/web run dev
```

Tài khoản fixture: `admin@example.test`, `staff@example.test`, `manager@example.test`, `customer@example.test`; mật khẩu demo công khai `demo-pass-123`. Dùng Admin tạo Staff/Manager rồi đăng xuất và đăng nhập trực tiếp; restart mock xóa mọi thay đổi. Fixture này không JWT/DB/email/bcrypt, không chứng minh phân quyền thật. Mock mặc định (không `MOCK_N5_FORMS`) vẫn trả example OpenAPI tĩnh; `__status` chọn response lỗi. Không nhập thông tin thật vào mock.

Routes N5: `/login`, `/register`, `/verify-email`, `/resend-verification`, `/forgot-password`, `/reset-password`, `/profile`, `/account/password`, `/admin/users/new`, `/admin/users/password`, `/operations/check-in`, `/showtimes/:showtimeId/seats`. Checkout/Payment/Bookings/Tickets chờ exports N4. Booking Context lưu hold đã được response xác nhận trong RAM (`id`, `showtimeId`, `seatIds`, `version`, `expiresAt`, `holdToken` nếu có); PATCH giữ token cũ khi response không cấp lại. Không lưu access/hold token trong localStorage.

OpenAPI generator/registry và interface bàn giao: [packages/contracts](packages/contracts/README.md). Hiện các operation chưa được owner chuyển sang Zod vẫn lấy từ baseline W1, nên AC05 chưa hoàn tất. Playwright shared helpers/runner: [tests/e2e](tests/e2e/README.md).

### Compose test riêng của N5

Dùng Node 22, Docker Compose và hai runner của N2 khi chúng đã có trong checkout. Chạy từ thư mục gốc bằng PowerShell.

```powershell
$env:W2_MIGRATE_SCRIPT = "database/migrate-w3.mjs"
$env:W2_SEED_SCRIPT = "database/seed-w3.mjs"
node scripts/w2-compose.mjs
if ($LASTEXITCODE -eq 0) { npm run test:e2e:compose -- smoke.spec.js }
```

Script khởi động một project mới `cinema-w2-test` với mật khẩu seed và khóa test ngẫu nhiên. Core và Notification chia sẻ loopback để dùng HTTP nội bộ, cùng issuer `cinema-services`. API, Payment và Notification có healthcheck riêng. PostgreSQL dùng tmpfs, không nạp SQL starter. Chỉ SPA tại `127.0.0.1:4180` và Mailpit tại `127.0.0.1:8026` mở cổng trên máy. Không lưu cấu hình đã nội suy hoặc kết quả docker inspect vào log.

Khi hoàn tất, chạy `docker compose -p cinema-w2-test -f docker-compose.w2-test.yml down` để dừng project test và bỏ DB tạm. Không dùng stack này cho dữ liệu demo hoặc Supabase.

### CI và coverage của N5

1. Chạy `npm run coverage:api` để chạy cả hai nhóm test trong `npm test`. Vitest dùng V8 để đo các dòng thực thi trong toàn bộ `services/api/src/**/*.js`, kể cả file chưa được import. Các test chạy riêng bằng `node --test` không đóng góp vào số đo này. Chạy tiếp `npm run coverage:check` để kiểm tra báo cáo đủ file và đạt ít nhất 60% số dòng. Báo cáo nằm tại `coverage/api/lcov-report/index.html`. CI lưu artifact `api-coverage`.
2. CI tạo PostgreSQL 17 riêng tại `127.0.0.1:55432/cinema_w2_test`. Để trống cả hai biến repository `W2_MIGRATE_SCRIPT` và `W2_SEED_SCRIPT` khi chưa có runner trong checkout. Sau khi N2 bàn giao, đặt cả hai đường dẫn như trên. CI tự tạo khóa seed tạm, chạy migration trước seed và chỉ cấp `TEST_DATABASE_URL`, `NOTIFICATION_TEST_DATABASE_URL` cho test khi cả hai bước đạt. Nếu chỉ đặt một biến hoặc runner lỗi thì job thất bại.
3. `npm run test:mock` kiểm schema các ví dụ, UUID liên kết phim, suất, ghế, hold và đơn. Playwright kiểm Catalog, Login và SeatMap ở 360, 768 và 1280 px.
4. Sau khi có runner và fixture benchmark N2, đặt biến repository `W2_API_PERF=true` để chạy `scripts/ci-api-perf.mjs` sau test backend. Script nạp fixture riêng trên DB test, gọi `scripts/perf/api.mjs` và xuất median/p95 vào job summary, mẫu đo và EXPLAIN vào artifact `api-perf`. Nếu thiếu runner, bật benchmark sẽ làm job thất bại. Không bật trên các nhánh thiếu mã N2. Xem [minh chứng W2-N5](docs/notes/ac-evidence.md#w2-n5-evidence).

## Chạy local

Cần Node.js 22.22+ trong dòng 22 (theo yêu cầu React Router 8 trong lockfile) và Docker Compose. Chạy từ thư mục gốc:

```bash
cp .env.example .env
docker compose up -d --wait
npm ci
npm run dev:api
```

Nếu cần chạy Payment và Notification, mở hai terminal và chạy `npm run dev:payment` và `npm run dev:notification`. Trước khi khởi động Notification, điền khóa theo runbook email. Core/Payment/Notification dùng cổng 3000/3001/3002, PostgreSQL bind `127.0.0.1:15432`. Backend local kết nối đến database `cinema_local` với ba schema thay vì ba máy chủ. Compose hiện tự nạp schema và seed starter khi volume còn trống (chỉ smoke). Từ Tuần 2 N2 viết baseline đích theo Database Contract, N5 tích hợp runner/seed entrypoint chung để local/CI/Supabase cùng schema trước khi backend tích hợp DB.

Mở terminal frontend:

```bash
cd apps/web
npm ci
npm run dev
```

Vite chuyển tiếp `/api/v1` và `/share` tới Core local. Mở `http://localhost:5173`, hoặc mở Swagger tại `http://localhost:3000/docs/`. Để làm giao diện với fixture tĩnh, chạy `npm run mock` ở gốc và đặt `CORE_DEV_ORIGIN=http://localhost:4010` trong `apps/web/.env`. Trang chia sẻ SSR dùng Core thật. Trailer đầu tiên có URL fixture; đổi thành trailer được phép nhúng lúc chuẩn bị demo.

Seed dùng thời gian tương đối lúc nạp lần đầu. Nếu volume đã cũ, suất `on_sale` có thể đã qua giờ và API trả danh sách rỗng. Dùng một project/volume Compose mới khi nghiệm thu SQL từ đầu; xem [minh chứng và lệnh chạy lại W1-N5](docs/evidence/w1-n5-verification.md). Không chạy lại seed hoặc xóa volume đang có dữ liệu cần giữ.

## Triển khai

### 1. Supabase

- N5 tạo project Supabase; N2 viết baseline DDL hoàn chỉnh cả ba schema theo Database Contract, không dùng SQL starter làm đích. N5 thực thi runner/baseline N2 bàn giao, N2 xác minh schema/role. Bật LOGIN với mật khẩu riêng cho ba role theo runbook. Seed N1/N3/N4 và N2 được N2 tích hợp, chạy sau migration, chỉ dùng demo/local/test. Xem runbook cloud; file SQL hiện tại chưa đạt schema đích.
- Trong Supabase **Connect**, sao chép hostname **Session pooler (5432)** của project và tạo URI theo role của từng dịch vụ. Nếu dùng role giới hạn quyền, cấp `USAGE` trên schema và quyền cần thiết trên bảng. Dùng URI đã được URL-encode đúng mật khẩu.
- `5432` phù hợp mặc định cho Node/Knex chạy thường trực. Với shared transaction pooler `6543`, tránh query pg có `name` và phụ thuộc vào cấu hình phiên. Code dùng tên schema trực tiếp và bỏ session timeout ở mode này. Nếu cần timeout cho `6543`, dùng mặc định cấp role hoặc timeout cục bộ của transaction.

### 2. Render

- Tạo Blueprint từ repo với `render.yaml`, hoặc tạo ba Node Web Service thủ công dùng repo root. Blueprint chọn plan Free cho bản đồ án. Các URL công khai sẽ do Render cấp.
- Điền `DATABASE_URL` **riêng** cho từng dịch vụ theo ba role, điền nhóm biến email cho Notification theo runbook và `WEB_ORIGIN=https://<tên-frontend>.vercel.app` cho Core. Có thể giữ tên `CORE_DATABASE_URL`, `PAYMENT_DATABASE_URL`, `NOTIFICATION_DATABASE_URL` nếu đã cấu hình; tên riêng của service được ưu tiên.
- TLS production mặc định `verify-full`. Nếu cần CA riêng từ endpoint, tạo file CA trên Render rồi đặt `DB_SSL_CA_FILE` trỏ đến file đó. Khi dùng cấu hình TLS này, bỏ tham số `sslmode` hoặc `sslrootcert` khỏi URI.
- Build dùng `npm ci --omit=dev`. Start lần lượt `npm start`, `npm run start:payment`, `npm run start:notification`. Cả ba bind `0.0.0.0` vào biến `PORT` do Render cấp. Nếu `/health` trả 503, kiểm tra URI, SSL, quyền truy cập bảng và phần schema đã chạy khớp dịch vụ.
- Mở `https://<core>.onrender.com/docs/` và kiểm tra `GET /api/v1/movies` trước khi nối frontend.

### 3. Vercel

- Tạo project Vite với **Root Directory** là `apps/web`, Node.js **22.x**. Trong `apps/web/vercel.json`, đổi cả hai hostname `replace-with-core.onrender.com` thành hostname Core thật. Commit thay đổi để Vercel build.
- Frontend mặc định gọi `/api/v1` cùng origin. Giữ rewrite cho `/api/v1` và `/share` trước fallback `/index.html`. Khi Vercel cấp URL production khác URL dự kiến, cập nhật `WEB_ORIGIN` trên Render rồi deploy lại Core.
- Thử URL frontend `/api/v1/movies`, điều hướng vào phim rồi reload URL chi tiết, mở trang chia sẻ và kiểm tra dữ liệu. Biến DB, JWT và khóa liên dịch vụ chỉ đặt ở backend. Dùng `VITE_API_BASE_URL` nếu muốn đổi base URL công khai cho một môi trường cụ thể.

## Kiểm tra mã

```bash
npm test
npm --prefix apps/web run build
```

[Tài liệu Render](https://render.com/docs/blueprint-spec) · [Vercel Vite](https://vercel.com/docs/frameworks/frontend/vite) · [Vercel Rewrites](https://vercel.com/docs/routing/rewrites) · [Supabase Connection Pooler](https://supabase.com/docs/guides/database/connecting-to-postgres)

**Phân quyền frontend trong kế hoạch Tuần 2–3:** N4 trực tiếp thực hiện `/checkout`, payment simulation/states, `/lookup`, `/me/bookings`, `/me/bookings/:bookingId`, ticket QR dạng 4-4/copy (RTL và E2E Customer/Guest); N5 giữ shared/router/client/context/reducer/SeatMap/Catalog/Auth/Admin/Operations, OpenAPI tooling/CI/cloud và duy nhất deploy. Một SPA, không có API client/Context trùng, không sửa phiếu Tuần 1. Xem [kế hoạch Tuần 2](docs/notes/task-briefs/tuan-2.md) và [Tuần 3](docs/notes/task-briefs/tuan-3.md).
