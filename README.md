# Cinema Ticket Booking System

**Owner hiện hành Tuần 2–3:** N1 Auth/Users/Security/Core middleware/credential, Notification Service (ba template verify_email/reset_password/ticket_issued), Auth outbox và đo Lighthouse/CSR/SSR/bundle; N2 DB/Catalog/Showtimes/Reporting/Operations/check-in, API performance; N3 Hold/Booking/Ticket/Refund business và immutable Booking/Ticket outbox; N4 Payment/webhook sender/receiver/retry và frontend Checkout/Payment/Lookup/Bookings/Tickets, E2E Customer/Guest; N5 shared frontend/router/API client/Context/reducer, Catalog/Auth/Profile/SeatMap/Admin/Operations UI, Supabase/OpenAPI tooling/CI/Compose/Playwright runner và duy nhất deploy ba Render service + SPA Vercel, quản lý secret/env. N4/N5 cùng gen/sửa frontend theo feature; N1–N3 không sửa frontend. N1 đo web, N4 sửa frontend feature N4, N5 sửa shared/build/feature N5 và bàn giao production build, N1 đo lại. Notification chỉ nhận REST xác thực từ Core, không đọc Core DB hay có TICKET_SECRET/Hold-Booking keyring/Core outbox encryption key. Retry Core outbox vẫn thuộc từng producer. N3 cung cấp ticket payload/fixture, N1 giao Notification env/health/smoke cho N5. Phiếu Tuần 1 giữ nguyên; N4 đã thiết kế Notification contract.


**Phân công triển khai hiện hành (Tuần 2–3):** N1 Auth/Users/Security/Core middleware/credential helper, Notification Service (3 template `verify_email`, `reset_password`, `ticket_issued`), Auth outbox và đo Lighthouse/CSR/SSR/bundle. N2 migration/seed/DB isolation, Catalog/Showtimes/Reporting/Operations/check-in, Admin/Operations E2E, API performance. N3 Hold/Booking/Ticket/cancellation/refund business, immutable Booking/Ticket outbox và concurrency. N4 Payment Service/webhook transport/retry, frontend Checkout/Payment/Lookup/Bookings/Tickets, Customer/Guest E2E. N5 shared SPA architecture/router/API client/Context/reducer/dependencies, Catalog/Auth/Profile/SeatMap/Admin/Operations frontend, OpenAPI tooling/Supabase/Compose/CI/Playwright shared runner, duy nhất deploy ba backend Render + SPA Vercel và quản lý env/secrets. N4/N5 cùng gen/chỉnh sửa frontend đúng feature; N1–N3 không sửa frontend. N1 đo web, N4 sửa feature N4, N5 sửa shared/build/feature N5 và giao build, N1 đo lại. N1 nhận email Notification qua REST xác thực, không đọc DB Core/nhận TICKET_SECRET/Hold/Booking keyring/Core outbox encryption key. Auth outbox N1, Booking/Ticket outbox N3, Payment webhook N4; Core outbox retry theo từng producer, không chuyển toàn bộ sang N1. N3 bàn giao ticket payload/fixture; N1 bàn giao env/health/smoke Notification cho N5. Tuần 1 giữ nguyên, N4 là người thiết kế Notification contract.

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

## Chạy local

Cần Node.js 22.12+ trong dòng 22 và Docker Compose. Chạy từ thư mục gốc:

```bash
cp .env.example .env
docker compose up -d --wait
npm ci
npm run dev:api
```

Nếu cần chạy Payment và Notification, mở hai terminal và chạy `npm run dev:payment` và `npm run dev:notification`. Trước khi khởi động Notification, điền khóa theo runbook email. Core/Payment/Notification dùng cổng 3000/3001/3002, PostgreSQL bind `127.0.0.1:15432`. Backend local kết nối đến database `cinema_local` với ba schema thay vì ba máy chủ. Compose tự nạp schema và seed khi volume còn trống.

Mở terminal frontend:

```bash
cd apps/web
npm ci
npm run dev
```

Vite chuyển tiếp `/api/v1` và `/share` tới Core local. Mở `http://localhost:5173`, hoặc mở Swagger tại `http://localhost:3000/docs/`. Để làm giao diện với fixture tĩnh, chạy `npm run mock` ở gốc và đặt `CORE_DEV_ORIGIN=http://localhost:4010` trong `apps/web/.env`. Trang chia sẻ SSR dùng Core thật. Trailer đầu tiên có URL fixture; đổi thành trailer được phép nhúng lúc chuẩn bị demo.

## Triển khai

### 1. Supabase

- Trong một project Supabase, chạy đủ ba khối của `database/001_init_schema.sql`, sau đó chạy `002_notification_delivery.sql` và `003_supabase_roles.sql` trong cùng thư mục. Bật LOGIN với mật khẩu riêng cho ba role theo runbook. Seed chỉ dùng cho môi trường demo hoặc local.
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
