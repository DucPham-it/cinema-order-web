# Cinema Order Web

Ứng dụng đặt vé rạp phim trực tuyến cho khách vãng lai, khách hàng và nhân viên. Hệ thống quản lý từ danh mục phim, lịch chiếu và giữ ghế đến phát hành vé, soát vé và báo cáo doanh thu.

## Chức năng chính

- Duyệt phim, rạp và suất chiếu. Chọn ghế, đặt vé, thanh toán mô phỏng và tra cứu đơn theo mã đặt chỗ.
- Đăng ký, xác thực email, đăng nhập bằng mật khẩu hoặc Google khi được cấu hình, quản lý hồ sơ và xem lịch sử đặt vé.
- Nhận vé điện tử và email, xem mã vé hoặc QR. Việc hủy và hoàn tiền tuân theo trạng thái đơn và thời hạn hủy.
- Đăng bài, bình luận và thả cảm xúc trên trang phim. Quản trị viên kiểm duyệt nội dung.
- Staff soát vé theo rạp được phân công. Manager và Admin quản lý lịch chiếu, đơn và báo cáo trong phạm vi quyền. Admin quản lý danh mục và tài khoản vận hành.

## Công nghệ

React, Vite, React Router, TanStack Query và Zod cho web. Node.js, Express, Knex và PostgreSQL 17 cho backend. OpenAPI mô tả hợp đồng HTTP. Vitest, Supertest và Playwright kiểm tra ứng dụng. Vercel, Render và Supabase phục vụ triển khai.

## Kiến trúc

| Thành phần | Trách nhiệm |
|---|---|
| [Web](apps/web/README.md) | SPA gọi Core qua `/api/v1`. Proxy Vite hoặc Vercel định tuyến API cùng origin. |
| [Core API](services/api/README.md) | Xác thực, nghiệp vụ rạp, giữ ghế, đơn, vé và cộng đồng trong schema `cinema_core`. |
| [Payment](services/payment/README.md) | Thanh toán mô phỏng, hoàn tiền và gửi sự kiện về Core. Dữ liệu thuộc `cinema_payment`. |
| [Notification](services/notification/README.md) | Hàng đợi gửi email bằng SMTP hoặc Resend. Dữ liệu thuộc `cinema_notification`. |

PostgreSQL dùng ba schema. Triển khai cloud dùng tài khoản DB riêng theo dịch vụ. Sandbox Compose dùng chung tài khoản DB test cục bộ. Core hỗ trợ WebSocket cập nhật ghế khi được bật, và frontend có thể lấy lại trạng thái qua HTTP.

## Cấu trúc repository

| Đường dẫn | Nội dung |
|---|---|
| [apps/web](apps/web) | SPA và tài liệu theo tính năng |
| [services](services) | Core API, Payment, Notification |
| [contracts](contracts), [packages/contracts](packages/contracts) | OpenAPI, Zod, registry và fixture hợp đồng |
| [database](database), [supabase](supabase) | Runner Knex local và lịch sử migration Supabase |
| [test](test), [tests/e2e](tests/e2e) | Kiểm tra tích hợp, fixture và Playwright |
| [scripts](scripts), [docs/perf](docs/perf/) | Công cụ vận hành, benchmark và minh chứng hiệu năng |

## Yêu cầu môi trường

Node.js 22.22+ trong dòng 22, npm, Docker với Compose v2. Cài Chromium của Playwright khi chạy E2E. Dành cổng 4181 và 8027 cho demo hoặc 4182 và 8028 cho sandbox.

## Biến môi trường

| Phạm vi | Biến chính |
|---|---|
| Backend | Mẫu [.env.example](.env.example) liệt kê URI DB theo service, TLS, URL liên dịch vụ, khóa JWT/HMAC, khóa xác thực dịch vụ và thông số SMTP/Resend. |
| Web | Mẫu [apps/web/.env.example](apps/web/.env.example) liệt kê `VITE_API_BASE_URL`, `CORE_DEV_ORIGIN`, chế độ dữ liệu, Google Client ID và tùy chọn WebSocket. |
| Cloud | Render cấp `PORT`. Cấu hình `WEB_ORIGIN` trên Core và `CORE_API_ORIGIN` trên Vercel. Khi bật Google, dùng cùng Web Client ID trên Core và frontend. |

Các biến `VITE_*` được đưa vào bản build công khai. Lưu khóa, mật khẩu và URI production trong cấu hình riêng của dịch vụ.

## Cài đặt và khởi chạy

Tại thư mục gốc, cài cả hai lockfile.

```sh
npm ci
npm --prefix apps/web ci
```

Để chạy demo cục bộ, đặt `DEMO_SEED_PASSWORD` trong shell bằng mật khẩu thử từ 8 ký tự đến 72 byte.

```sh
node scripts/demo-compose.mjs check
node scripts/demo-compose.mjs up
```

Mở [ứng dụng demo](http://localhost:4181) và [Mailpit](http://localhost:8027). Dừng bằng `node scripts/demo-compose.mjs down`. DB demo dùng bộ nhớ tạm.

Để chạy sandbox tích hợp, dùng `docker compose -f compose.yaml up -d --build --wait`. Mở [SPA sandbox](http://localhost:4182), [Swagger](http://localhost:4182/docs/) và [Mailpit sandbox](http://localhost:8028). Dừng bằng `docker compose -f compose.yaml down` để giữ volume. Sandbox mặc định tắt Google Sign-In và WebSocket.

Khi phát triển riêng từng tiến trình, xem [Core API](services/api/README.md) và [Web](apps/web/README.md). PostgreSQL starter dùng cổng 15432 và file Compose phát triển riêng.

| Tình huống | Lệnh |
|---|---|
| Khởi động PostgreSQL starter | `docker compose -f docker-compose.yml up -d db` |
| Xem readiness của DB | `docker compose -f docker-compose.yml exec -T db pg_isready -U cinema_local -d cinema_local` |
| Khởi động DB và Mailpit | `docker compose -f docker-compose.yml --profile mail up -d --wait` |
| Khởi động riêng Mailpit | `docker compose -f docker-compose.yml --profile mail up -d mailpit` |
| Tạo DB test Google khi cần | `docker compose -f docker-compose.yml exec -T db createdb -U cinema_local cinema_google_test` |
| Bổ sung cột Notification cho volume starter cũ, chỉ khi thiếu và dùng Bash | `docker compose -f docker-compose.yml exec -T db psql -v ON_ERROR_STOP=1 -U cinema_local -d cinema_local < database/002_notification_delivery.sql` |

## Migration và seed

| Môi trường | Công cụ |
|---|---|
| Sandbox và CI local | Compose gọi [migrate-test.mjs](database/migrate-test.mjs) rồi [seed-test.mjs](database/seed-test.mjs) trên DB test. |
| Demo local | Runner demo gọi [migrate-demo.mjs](database/migrate-demo.mjs) rồi [seed-demo.mjs](database/seed-demo.mjs) trên DB demo tạm và có role riêng. |
| PostgreSQL starter | `docker-compose.yml` nạp SQL khởi tạo khi volume rỗng. Dùng sandbox hoặc demo để chạy đủ nghiệp vụ. |
| Supabase production | Theo [quy trình Supabase](supabase/README.md) để đối chiếu project, lịch sử và migration chờ. Runner và seed local chỉ dành cho DB cục bộ. |

## Tài khoản demo theo vai trò

Mật khẩu là giá trị `DEMO_SEED_PASSWORD` đã đặt ở bước khởi chạy demo.

| Vai trò | Email |
|---|---|
| Admin | `admin@cinema.example` |
| Staff | `staff@cinema.example` |
| Manager | `manager@cinema.example` |
| Customer | `user@cinema.example` |

## Kiểm thử

```sh
npm run contracts:check
npm run contracts:generate
npm run contracts:lint
npm test
npm run test:web
npm --prefix apps/web run build
npm run coverage:api
npm run coverage:check
npx playwright install chromium
npm run test:e2e
```

[CI](.github/workflows/verify.yml) thiết lập PostgreSQL 17 cô lập và chạy kiểm tra readiness, deployment, release, Compose, kiểm thử bảo mật và E2E. Xem [hướng dẫn E2E](tests/e2e/README.md) để chạy các nhóm Compose và smoke với API thật. `npm run verify:local` ghi báo cáo vào `test-results/verification/`. Compose tích hợp dùng `compose.integration.yaml` và ghi tổng hợp vào `test-results/compose-e2e/`.

Minh chứng nộp đồ án gồm [bộ đo ngày 30/12](docs/perf/final-2026-12-30/README.md), [EXPLAIN ANALYZE cho danh mục](docs/perf/catalog-pagination-2026-12-29/README.md), [CSR/SSR, coverage và kiểm tra dependency](docs/perf/production-2026-12-28/readme.md). [Kết quả xác minh đã lưu](docs/verification) là dữ liệu của lần chạy gốc. Ghi nhận đóng góp qua [lịch sử commit](https://github.com/DucPham-it/cinema-order-web/commits/main/) và [Pull Request](https://github.com/DucPham-it/cinema-order-web/pulls?q=is%3Apr).

## URL triển khai và tài liệu API

| Thành phần | Điểm truy cập |
|---|---|
| Frontend | [Ứng dụng](https://cinema-order-web.vercel.app) · [Danh mục qua proxy](https://cinema-order-web.vercel.app/api/v1/movies?pageSize=1) |
| Core API | [Health](https://cinema-core-k6y6.onrender.com/health) · [Swagger UI](https://cinema-core-k6y6.onrender.com/docs/) · [OpenAPI JSON](https://cinema-core-k6y6.onrender.com/openapi.json) |
| Notification | [Health](https://cinema-notification-r2as.onrender.com/health) · [OpenAPI trong repo](contracts/openapi.notification.json) |
| Payment | [OpenAPI trong repo](contracts/openapi.payment.json) |
