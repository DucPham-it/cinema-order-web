# Cinema Ticket Booking System

React/Vite trên Vercel, ba dịch vụ Express trên Render và PostgreSQL Supabase. Xem [mục lục dự án](docs/README.md) để mở bản thiết kế, audit và phiếu giao việc ba tuần. Dùng [runbook Free và demo email](docs/runbooks/deploy-free-and-email.md) khi cấu hình cloud. Hướng dẫn dưới đây áp dụng cho mã trong gói này.

## Truy cập bản demo

| Thành phần | Địa chỉ công khai | Cách kiểm tra |
|---|---|---|
| SPA trên Vercel | [Trang chủ](https://cinema-order-web.vercel.app/) | Mở danh sách phim và [API qua proxy](https://cinema-order-web.vercel.app/api/v1/movies) |
| Core trên Render | [Health](https://cinema-core.onrender.com/health) · [Swagger](https://cinema-core.onrender.com/docs/) | Xem `GET /api/v1/movies` |
| Payment trên Render | [Health](https://cinema-payment-1kqs.onrender.com/health) · [Swagger](https://cinema-payment-1kqs.onrender.com/docs/) | Xem tài liệu, không gửi giao dịch thử trên cloud |
| Notification trên Render | [Health](https://cinema-notification-m5w6.onrender.com/health) | Kiểm tra tên dịch vụ và trạng thái DB |

Khách có thể mở trang phim mà không cần tài khoản. Để thử các vai trò Admin, Manager và Staff trên máy cá nhân, dùng [tài khoản seed của Compose](#n5-local-accounts). Với bản cloud, nhận tài khoản demo qua kênh riêng của nhóm. Không dùng mật khẩu sandbox trên cloud.

[Kiểm tra sau #90](docs/evidence/release.md#n5-community-90) ghi cách đối chiếu migration 009 và 12 API Community trên Compose local. [Kết quả CI và cloud ngày 28/12](docs/evidence/release.md#n5-handoff-2812) gồm 5/5 job trên main và 16/16 kiểm tra HTTPS. Cần xác minh riêng phiên bản đang chạy trên cloud.

[Mã nguồn](https://github.com/DucPham-it/cinema-order-web) công khai. Trước khi chấm, thử mở repo, các URL trên và các báo cáo CI bằng tài khoản người xem. GitHub có thể yêu cầu đăng nhập để tải artifact. Nếu một dịch vụ trả lỗi, ghi lại giờ và mã HTTP rồi đối chiếu [kết quả bàn giao](docs/evidence/release.md#n5-cloud-2812) trước khi demo.

## Chọn môi trường

| Mục đích | Cách chạy | Dữ liệu |
|---|---|---|
| Chạy cả ứng dụng local | `docker compose up -d --build --wait` | `compose.yaml`, PostgreSQL riêng có volume, seed thử, Mailpit và thanh toán mô phỏng |
| Chỉ dùng DB để phát triển | `docker compose -f docker-compose.yml up -d --wait` | DB phát triển cũ, chạy ứng dụng riêng |
| Test tích hợp | [Các nhóm Playwright Compose](tests/e2e/README.md#running-all-compose-suites) | DB test tạm, chạy từng nhóm trên stack mới |
| Demo local | [Kiểm tra và chạy demo](#n5-demo-handoff) | Runner demo riêng, cấu hình tách biệt với test |
| Cloud | [Hướng dẫn triển khai](#triển-khai) | Supabase, ba API Render và SPA Vercel. Xác minh riêng URL, quyền và cấu hình từng dịch vụ |

**Lưu ý cho người chạy Core hoặc Auth riêng.** Từ khi có `compose.yaml`, lệnh khởi động DB không chỉ định file mặc định chọn sandbox với DB `cinema_w2_test` không mở cổng ra host. Khi tài liệu module yêu cầu `cinema_local` trên `127.0.0.1:15432`, chỉ định file phát triển cho cả lệnh khởi động và các lệnh tiếp theo. Bỏ các biến `COMPOSE_FILE` và `COMPOSE_PROJECT_NAME` của project khác trước khi chạy.

```sh
docker compose -f docker-compose.yml up -d db
docker compose -f docker-compose.yml exec -T db pg_isready -U cinema_local -d cinema_local
```

### Đối chiếu lệnh DB cũ trong tài liệu module

Khi làm theo các tài liệu dưới đây ở thư mục gốc, dùng lệnh tương ứng trong bảng. Mỗi dòng phục vụ một tình huống riêng. Không chạy tuần tự cả bảng.

| Tình huống | Lệnh cho DB phát triển |
|---|---|
| [Core](services/api/README.md) chạy API bên ngoài Docker | `docker compose -f docker-compose.yml up -d --wait` |
| [Auth](services/api/src/modules/auth/README.md) khởi động DB, gồm cả bước chuẩn bị Google | `docker compose -f docker-compose.yml up -d db` |
| Auth tạo DB Google test lần đầu nếu chưa có | `docker compose -f docker-compose.yml exec -T db createdb -U cinema_local cinema_google_test` |
| [Notification](services/notification/README.md) chỉ chạy Mailpit | `docker compose -f docker-compose.yml --profile mail up -d mailpit` |
| [Runbook email](docs/runbooks/deploy-free-and-email.md) chạy DB và Mailpit | `docker compose -f docker-compose.yml --profile mail up -d --wait` |
| Chỉ cho smoke Notification starter trên volume cũ, khi cần theo runbook, dùng Bash | `docker compose -f docker-compose.yml exec -T db psql -v ON_ERROR_STOP=1 -U cinema_local -d cinema_local < database/002_notification_delivery.sql` |

Mailpit phát triển dùng SMTP 1025 và giao diện 8025. Không áp dụng SQL starter cho DB demo hoặc cloud. Xem [phân quyền bản demo](docs/runbooks/n5-cloud-readiness.md#demo-compose) trước khi trình diễn.

## Chạy toàn bộ ứng dụng trên máy cá nhân

Dùng Docker Compose v2 hoặc mới hơn ở thư mục gốc. Kiểm tra cổng 4182, 8028 và tên project `cinema-sandbox` chưa bị phiên khác sử dụng. Dùng checkout riêng, không đặt `COMPOSE_FILE` hoặc `COMPOSE_PROJECT_NAME` của dự án khác.

```sh
docker compose up -d --build --wait
docker compose ps -a
```

Compose ưu tiên `compose.yaml`. Nếu thấy cảnh báo có nhiều file, có thể ghi rõ `docker compose -f compose.yaml up -d --build --wait`. Mở [SPA](http://localhost:4182), [API phim](http://localhost:4182/api/v1/movies) và [hộp thư thử](http://localhost:8028). Web và Mailpit chỉ mở trên loopback. DB và ba API không công bố cổng trực tiếp. Ba job `guard`, `keys` và `initialize` kết thúc với mã 0 là bình thường.

Qua cùng cổng web, mở [Swagger UI](http://localhost:4182/docs/), [OpenAPI](http://localhost:4182/openapi.json) và [Core health](http://localhost:4182/health). Hai đường dẫn cuối phải trả JSON. Khi stack đang chạy, có thể kiểm tra cả nội dung phản hồi bằng Node 22 sau `npm ci` trong PowerShell.

```powershell
$env:N5_SANDBOX_LIVE = "1"
try { node --test test/n5-sandbox.test.js } finally { Remove-Item Env:N5_SANDBOX_LIVE }
```

Kiểm tra HTTP trên chỉ xác nhận các đường dẫn và nội dung cơ bản. Để nghiệm thu Swagger, chạy riêng lệnh dưới đây. Test so sánh từng cặp phương thức và đường dẫn của Core với `contracts/openapi.core.json`. Nếu có chênh lệch, lệnh trả mã lỗi và liệt kê `missing` cùng `extra`. Cần xử lý cả khi tổng số operation bằng nhau.

```powershell
$env:N5_SANDBOX_CONTRACT = "1"
try { node --test test/n5-sandbox.test.js } finally { Remove-Item Env:N5_SANDBOX_CONTRACT }
```

Để thử phiên trên trình duyệt thật, dùng PowerShell mới tại thư mục gốc với Edge đã cài. Nếu dùng Chromium do Playwright quản lý, chạy `npx playwright install chromium` sau `npm ci` và bỏ dòng đặt `PLAYWRIGHT_CHANNEL`. Không bật DEBUG hoặc PWDEBUG. Nếu đã dựng bằng `-p`, đặt `COMPOSE_PROJECT_NAME` đúng tên project đó trong phiên này. Test kiểm tra cổng web rồi lấy mật khẩu seed từ container dùng một lần, không cần clipboard.

```powershell
$env:PLAYWRIGHT_CHANNEL = "msedge"
$env:N5_SANDBOX_BROWSER = "1"
try { node --test test/n5-sandbox.test.js } finally {
  Remove-Item Env:N5_SANDBOX_BROWSER
  Remove-Item Env:PLAYWRIGHT_CHANNEL -ErrorAction SilentlyContinue
}
```

Mỗi vai trò Admin, Manager và Staff dùng một phiên trình duyệt riêng. Test gọi API qua proxy cùng origin, kiểm tra cookie khi đăng nhập, xoay cookie khi refresh, xóa cookie khi logout và HTTP 401 khi refresh sau logout. Đây là kiểm tra phiên qua API trình duyệt. Luồng thao tác trên giao diện được kiểm tra riêng bằng Playwright E2E.

**Giới hạn quyền DB.** Các dịch vụ sandbox dùng chung tài khoản PostgreSQL `cinema_test` có quyền superuser. Kết quả chạy local không xác nhận phân quyền từng dịch vụ hoặc quyền trên Supabase. Không dùng cấu hình này cho cloud.

Để kiểm tra migration và seed trên project sandbox mới, đặt thêm `N5_SANDBOX_DB=1` cùng `N5_SANDBOX_LIVE=1` khi chạy test rồi bỏ cả hai biến sau khi dùng. Nếu khởi động bằng `-p`, đặt `COMPOSE_PROJECT_NAME` theo đúng project đó. Job `sandbox-smoke` kiểm tra trên sandbox mới, dùng `docker compose -f compose.yaml down` giữ volume rồi dựng lại toàn bộ stack. Lần đầu, `N5_SAVE_SNAPSHOT` trỏ đến file tạm chưa tồn tại để lưu dấu kiểm tra của cụm PostgreSQL, migration và dữ liệu mẫu. Lần sau chỉ đặt `N5_COMPARE_SNAPSHOT` trỏ đến file đó. Kiểm tra yêu cầu đúng 7 tài khoản và 5 phim, vì vậy không chạy trên DB đã thao tác demo. Test hợp đồng đầy đủ ở trên vẫn chạy riêng.

Nếu DB còn dữ liệu nhưng mất khóa gốc, hoặc các volume chứa cấu hình không khớp, quá trình khởi động sẽ dừng. Dùng `docker compose -f compose.yaml ps -a` để xem bước lỗi. Giữ nguyên volume và khôi phục đồng bộ DB cùng bộ khóa từ cùng bản sao lưu. Không tạo lại riêng mật khẩu hoặc sao chép khóa từ project khác. Nếu chỉ thiếu file cấu hình dịch vụ, job keys có thể tạo lại từ bộ khóa gốc hợp lệ.

Ca kiểm tra trực tiếp đọc health, Swagger, phim đã seed, hai trang benchmark và đường dẫn SPA. Chỉ chạy khi cổng 4182 thuộc stack vừa dựng. Xem [kết quả tích hợp và giới hạn Swagger](docs/evidence/release.md#n5-stack-77).

Cấu hình mặc định chạy [danh sách migration của phiên bản đang dùng](database/w3-migrations.mjs), gồm các bảng và cột phục vụ Google OAuth. Google Sign-In và WebSocket ghế mặc định tắt trong stack này. Dùng đăng nhập bằng mật khẩu. SeatMap vẫn cập nhật qua HTTP. Không đưa khóa cloud hoặc URI Supabase vào sandbox. Xem [cấu hình OAuth](docs/runbooks/n5-cloud-readiness.md) và [WebSocket](docs/runbooks/seat-websocket.md) khi kiểm tra các tính năng tùy chọn.

Stack này dùng chế độ test, thanh toán mô phỏng và SMTP Mailpit. PostgreSQL dùng volume riêng, runner tuần 3 chạy migration rồi seed. Chỉ dùng tài khoản thử. Khi khởi động lại, seed có thể cập nhật dữ liệu mẫu. Không dùng stack này cho môi trường công khai hoặc lưu dữ liệu thật.

<a id="n5-local-accounts"></a>

Đăng nhập bằng `admin@cinema.example`, `manager@cinema.example` hoặc `staff@cinema.example`. Trên PowerShell cá nhân, lệnh dưới đây sao chép mật khẩu seed cục bộ vào clipboard. Tắt đồng bộ và lịch sử clipboard trước khi dùng, xóa clipboard sau khi dán. Không đưa giá trị vào video, ảnh, log hoặc báo cáo.

```powershell
docker compose -f compose.yaml run --rm --no-deps -T initialize node -e "process.stdout.write(require('/sandbox/initialize/env.json').W3_SEED_PASSWORD)" | Set-Clipboard
```

Dừng bằng `docker compose -f compose.yaml down` để giữ dữ liệu và khóa trong các volume của project. Chỉ khi muốn xóa toàn bộ DB và khóa thử của chính mình, kiểm tra đúng project trước khi dùng `down -v`. [Xem kết quả kiểm tra và giới hạn](docs/evidence/release.md#n5-deployment-readiness).

## Kiểm tra tích hợp và bàn giao tuần 3

Chọn môi trường trước khi chạy. Các lệnh dưới đây có phạm vi khác nhau.

- Cấu hình mặc định chạy toàn bộ ứng dụng trên máy cá nhân. Dùng `-f docker-compose.yml` nếu chỉ cần DB phát triển cũ.
- Compose test gọi `database/migrate-w3.mjs` và `database/seed-w3.mjs` để chạy Knex Migration và Knex Seed trên PostgreSQL 17. Mỗi lượt chạy một nhóm trên DB test tạm. Các nhóm dùng chung giữa nhiều module chỉ cần chạy một lần trên cùng bản kiểm tra.
- [Database Contract](docs/design/database-contract.md#migration-và-seed-trên-test-và-demo) mô tả lệnh PowerShell, cách chuyển lịch sử local cũ và các điều kiện bảo vệ production.
- [Compose demo](#n5-demo-handoff) cần `database/migrate-demo.mjs` và `database/seed-demo.mjs` theo cấu hình mặc định. Không thay bằng runner test. Hai runner đã vào main qua #60. Lệnh check chỉ xác nhận cấu hình.
- [Kiểm tra bàn phím và lỗi form](docs/evidence/release.md#n5-acceptance) chạy với HTTP mô phỏng, không cần DB.

Dùng Node 22 và Docker Compose. Sau khi clone, chạy `npm ci`, `npm --prefix apps/web ci`, rồi `npx playwright install chromium`. Kiểm tra cấu hình và quy trình [bàn giao bản phát hành](docs/evidence/release.md). Chạy [bốn nhóm Compose tách biệt](tests/e2e/README.md#running-all-compose-suites) để kiểm tra SPA với Core, Payment, Notification và PostgreSQL tạm. Không dùng DB cloud cho các lệnh này.

| Phạm vi | Tài liệu | Kiểm tra trên stack test mới |
|---|---|---|
| N1 | [Auth](services/api/src/modules/auth/README.md) · [Users](services/api/src/modules/users/README.md) · [Notification](services/notification/README.md) | `node scripts/w2-compose-check.mjs auth-staff` và `auth-customer` ở hai lượt riêng |
| N2 | [Catalog](services/api/src/modules/catalog/README.md) · [Showtimes](services/api/src/modules/showtimes/README.md) · [Report](services/api/src/modules/reporting/README.md) | `node scripts/w2-compose-check.mjs operations` |
| N3 | [Booking](services/api/src/modules/booking/README.md) · [Tickets](services/api/src/modules/tickets/README.md) | Trên hai stack riêng, chạy `node scripts/w2-compose-check.mjs operations` với fixture vé và `node scripts/w2-compose-check.mjs booking` cho đặt chỗ |
| N4 | [Thanh toán](services/payment/README.md) · [Checkout](apps/web/src/features/checkout/README.md) | `node scripts/w2-compose-check.mjs booking` |
| N5 | [Core](services/api/README.md) · [OpenAPI](packages/contracts/README.md) · [Admin](apps/web/src/features/admin/README.md) · [Vận hành](apps/web/src/features/operations/README.md) | `npm run test:web`, `npm run test:e2e` chạy riêng với dữ liệu mô phỏng |

## Phạm vi tích hợp tuần 3

| Thành phần | Chức năng có trong mã nguồn |
|---|---|
| [Core](services/api/README.md) | Auth, quản lý tài khoản, danh mục và suất chiếu, giữ ghế, đặt đơn, vé, soát vé và báo cáo. Swagger UI tại `/docs/`, OpenAPI tại `/openapi.json`, benchmark SSR tại `/benchmark/ssr/movies/:movieId`. |
| [Payment](services/payment/README.md) | [Thanh toán và mô phỏng](services/payment/src/modules/payments/README.md), [hoàn tiền](services/payment/src/modules/refunds/README.md) và [webhook](services/payment/src/modules/webhooks/README.md). |
| [Notification](services/notification/README.md) | [Xử lý hàng đợi](services/notification/src/modules/jobs/README.md), email và QR. |
| [Web](apps/web/README.md) | Điều hướng theo vai trò, đăng nhập, tra cứu phim, SeatMap, checkout, tra cứu vé, Admin và Operations. |
| Hạ tầng | [Compose phát triển](docker-compose.yml), [Compose test](docker-compose.w2-test.yml), [Supabase](supabase/README.md), [Render](render.yaml), [Vercel](apps/web/vercel.ts) và [CI](.github/workflows/verify.yml). |

Đối chiếu [bảng nghiệm thu N5](docs/notes/ac-evidence.md#w3-n5-evidence) với [kết quả kiểm thử](docs/evidence/release.md#n5-ac-26-12) trước khi bàn giao. Playwright mock và preview dùng API mô phỏng cùng phông hệ thống. Kiểm tra riêng các luồng Compose với API thật, phông web trên bản triển khai, URL công khai và quyền truy cập của người chấm.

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

Tài khoản fixture: `admin@example.test`, `staff@example.test`, `manager@example.test`, `customer@example.test`; mật khẩu demo công khai `demo-pass-123`. Dùng Admin tạo Staff/Manager rồi đăng xuất và đăng nhập trực tiếp. Mock giữ ghế, đặt vé và thanh toán trong RAM. Đơn mới chờ thanh toán đến khi nhận kết quả mô phỏng hoặc hết hạn giữ ghế. Khởi động lại mock sẽ xóa dữ liệu trong RAM. Các response mẫu OpenAPI vẫn có thể chọn bằng `__status`. Fixture không kiểm chứng phân quyền production. Không nhập thông tin thật vào mock.

Routes N5: `/login`, `/register`, `/verify-email`, `/resend-verification`, `/forgot-password`, `/reset-password`, `/profile`, `/account/password`, `/admin/users/new`, `/admin/users/password`, `/operations/check-in`, `/showtimes/:showtimeId/seats`. Checkout/Payment/Bookings/Tickets chờ exports N4. Booking Context lưu hold đã được response xác nhận trong RAM (`id`, `showtimeId`, `seatIds`, `version`, `expiresAt`, `holdToken` nếu có); PATCH giữ token cũ khi response không cấp lại. Không lưu access/hold token trong localStorage.

OpenAPI generator/registry và interface bàn giao: [packages/contracts](packages/contracts/README.md). Chạy `npm run contracts:check` để đối chiếu ba spec. Xem [kết quả bàn giao](docs/notes/ac-evidence.md) để phân biệt registry chính và bản thử ghép Catalog. Playwright shared helpers/runner: [tests/e2e](tests/e2e/README.md).

### Cập nhật ghế theo thời gian thực

SeatMap dùng WebSocket của trình duyệt và thư viện `ws` trên Core API. Sau khi giao dịch PostgreSQL thay đổi ghế được commit, các trình duyệt đang xem cùng suất chiếu nhận `seats.updated` và đọc lại SeatMap qua REST. SeatMap vẫn đọc định kỳ mỗi 3 giây để phục hồi khi mất kết nối và phát hiện hold quá hạn theo thời gian.

Core mặc định tắt tính năng. Đặt `SEAT_WS_ENABLED=true` và `WEB_ORIGIN=http://localhost:5173` cho Core. `SEAT_WS_MAX_CONNECTIONS` mặc định là `500`. Đặt `VITE_SEAT_WS_URL=ws://localhost:3000/ws/seats` cho web ở chế độ `api`. Dùng `wss://` khi triển khai. Xem [giao thức và kiểm thử hai trình duyệt bằng PowerShell](docs/runbooks/seat-websocket.md).

### Compose test riêng của N5

Dùng Node 22 và Docker Compose. Kiểm tra checkout có đủ hai runner của N2 từ PR #29. Chạy từ thư mục gốc bằng PowerShell.

```powershell
$env:W2_MIGRATE_SCRIPT = "database/migrate-w3.mjs"
$env:W2_SEED_SCRIPT = "database/seed-w3.mjs"
node scripts/w2-compose.mjs
if ($LASTEXITCODE -eq 0) { npm run test:e2e:compose -- smoke.spec.js }
```

Script khởi động project mới `cinema-w2-test` với khóa dịch vụ tạm. Compose dùng `W3_SEED_PASSWORD` từ môi trường nếu có. Khi biến trống hoặc chưa đặt, script tự sinh mật khẩu chỉ cho lần khởi động đó. Core và Notification chia sẻ loopback để dùng HTTP nội bộ, cùng issuer `cinema-services`. API, Payment và Notification có healthcheck riêng. PostgreSQL dùng tmpfs, không nạp SQL starter. Chỉ SPA tại `127.0.0.1:4180` và Mailpit tại `127.0.0.1:8026` mở cổng trên máy. Không lưu cấu hình đã nội suy hoặc kết quả docker inspect vào log.

#### Chạy smoke và các nhóm E2E

- Chạy `npm run test:e2e:compose -- smoke.spec.js` để kiểm tra riêng Catalog trên stack mới.
- Để kiểm tra đủ các nhóm, hạ stack vừa chạy và làm theo [vòng lặp PowerShell](tests/e2e/README.md#running-all-compose-suites). Runner lấy mật khẩu test từ container khởi tạo và chuẩn bị fixture cho từng nhóm. Không chạy gộp tất cả spec trên một stack vì giới hạn đăng nhập của Core.
- Nếu khởi động lỗi, xem `docker compose -p cinema-w2-test -f docker-compose.w2-test.yml ps -a`, kiểm tra đường dẫn migration, seed và trạng thái `initialize`. Không dùng SQL starter để bỏ qua lỗi.
- Không sao chép biến môi trường vào bundle, log hay báo cáo. Chỉ lưu bản tóm tắt đã quét. Chạy mock riêng vì Playwright có thể dọn thư mục kết quả.

Khi hoàn tất, chạy `docker compose -p cinema-w2-test -f docker-compose.w2-test.yml down` để dừng project test và bỏ DB tạm. Không dùng stack này cho dữ liệu demo hoặc Supabase.

### CI và coverage của N5

Chạy `npm run verify:w2` trên Node 22 sau khi cài hai lockfile. Mỗi lần chạy hoàn tất sẽ cập nhật [kết quả kiểm thử](docs/evidence/w2-n5-checks.json) và [coverage](docs/evidence/w2-n5-api-coverage.json) cùng `runId`, `baseSha` và `databaseSuitesEnabled`. Đối chiếu các trường này trước khi trích số liệu. Danh sách DB trống nghĩa là không cấp URL cho các suite PostgreSQL. Xem thêm số test bỏ qua tại `coverage:api` trong báo cáo.

Nếu bước đo hoặc kiểm tra coverage lỗi, báo cáo mới ghi `unavailable` và không dùng lại số cũ. Nếu bước khác lỗi, xem `passed` của cả lượt và `exitCode` của từng bước. Báo cáo chỉ lưu số liệu, trạng thái và lệnh để chạy lại. Chạy riêng lệnh bị lỗi ở máy local khi cần xem log chi tiết. Không chạy nhiều lượt đồng thời trong cùng thư mục vì chúng dùng chung thư mục coverage.

1. Chạy `npm run coverage:api` để chạy cả hai nhóm test trong `npm test`. Vitest dùng V8 để đo các dòng thực thi trong toàn bộ `services/api/src/**/*.js`, kể cả file chưa được import. Các test chạy riêng bằng `node --test` không đóng góp vào số đo này. Chạy tiếp `npm run coverage:check` để kiểm tra báo cáo đủ file và đạt ít nhất 60% số dòng. Báo cáo nằm tại `coverage/api/lcov-report/index.html`. CI lưu artifact `api-coverage`.
2. CI tạo PostgreSQL 17 riêng tại `127.0.0.1:55432/cinema_w2_test`. Để trống cả hai biến repository `W2_MIGRATE_SCRIPT` và `W2_SEED_SCRIPT` khi chưa có runner trong checkout. Trên checkout có PR #29, dùng cặp đường dẫn trong hướng dẫn Compose. Nếu thiếu cả hai, workflow báo bỏ qua DB Core và Notification trong phần tóm tắt. CI vẫn tạo ba database riêng cho các bộ test Payment. Khi chạy cùng cấu hình tại local, dùng đúng ba biến do bước khởi tạo xuất ra là `PAYMENT_TEST_DATABASE_URL`, `W3_CORE_TEST_DATABASE_URL` và `W3_PAYMENT_TEST_DATABASE_URL`. Hai biến W3 phải đi cùng nhau. Kiểm tra số test bị bỏ qua trước khi dùng kết quả CI làm minh chứng. CI tự tạo khóa seed tạm, chạy migration trước seed và chỉ cấp `TEST_DATABASE_URL`, `NOTIFICATION_TEST_DATABASE_URL` cho test khi cả hai bước đạt. Nếu chỉ đặt một biến hoặc runner lỗi thì job thất bại.
3. `npm run test:mock` kiểm schema các ví dụ, UUID liên kết phim, suất, ghế, hold, đơn, bộ lọc doanh thu và vé soát. Mock chỉ trả ví dụ theo status. Các test contract đối chiếu riêng input QR thô, output chuẩn và ví dụ lỗi. Playwright kiểm Catalog, Login và SeatMap ở 360, 768 và 1280 px.
4. Trên nhánh có đủ runner và fixture benchmark N2, đặt biến repository `W2_API_PERF=true` để chạy `scripts/ci-api-perf.mjs` sau test backend. Script nạp fixture riêng trên DB test, gọi `scripts/perf/api.mjs` và xuất median/p95 vào job summary, mẫu đo và EXPLAIN vào artifact `api-perf`. Nếu thiếu runner, bật benchmark sẽ làm job thất bại. Không bật trên các nhánh thiếu mã N2. Xem [minh chứng W2-N5](docs/notes/ac-evidence.md#w2-n5-evidence).

### Xác minh minh chứng tuần 3

CI quét các tệp `docs/evidence/w3-n5*compose.json` và kiểm tra cấu trúc bốn nhóm. Để kiểm tra bản phát hành, truyền SHA đầy đủ lấy độc lập từ commit cần nghiệm thu và đường dẫn tới kết quả của chính lần chạy đó.

```sh
node scripts/n5-compose-evidence.mjs --release "$RELEASE_SHA" "$SNAPSHOT"
```

Nếu thiếu SHA, checkout có thay đổi hoặc nhóm test không khớp, lệnh trên từ chối minh chứng. Bỏ `--release` và SHA để kiểm tra lịch sử. Cả hai chế độ từ chối khóa JSON trùng ở mọi cấp và mốc chạy vượt quá giờ kiểm tra hơn 5 phút. Khoảng dung sai này dành cho lệch đồng hồ giữa máy chạy test và CI. Đối chiếu thêm log CI, nguồn artifact và [giới hạn nghiệm thu](docs/evidence/release.md#n5-w3-readiness).

## Kiểm tra Compose demo của N5

`docker compose -f docker-compose.yml up` chỉ khởi động DB phát triển, có thể bật thêm Mailpit. Cấu hình này vẫn dùng SQL cũ. Không dùng làm minh chứng full stack. Chạy `node scripts/demo-compose.mjs check` sau `npm ci` để kiểm tra cấu hình demo riêng, không tạo container. Đối chiếu [điều kiện demo](docs/runbooks/n5-cloud-readiness.md#demo-compose) trước khi dùng runner N2 đã bàn giao qua #60. Để chạy ngay với API thật trên DB test tạm, dùng [bốn nhóm Compose](tests/e2e/README.md#running-all-compose-suites).

<a id="n5-demo-handoff"></a>
### Chạy thử demo khi đã có runner của N2

Chỉ dùng phần này trên checkout có đủ `database/migrate-demo.mjs` và `database/seed-demo.mjs` của [#60](https://github.com/DucPham-it/cinema-order-web/pull/60). Trên nhánh thiếu runner, lệnh check chỉ kiểm tra cấu hình. Xem [kết quả thử ghép và lệnh kiểm tra 49 operation](docs/evidence/release.md#n5-w3-handoff).

Sau khi clone và cài dependency theo hướng dẫn trên, dùng Docker cục bộ, để trống cổng 4181 và 8027. Trong shell riêng, đặt `DEMO_SEED_PASSWORD` bằng mật khẩu tạm từ 8 ký tự đến 72 byte. Không dùng mật khẩu thật, không lưu vào repo hoặc log.

~~~sh
node scripts/demo-compose.mjs check
node scripts/demo-compose.mjs up
~~~

Sau khi up thành công, mở [SPA cục bộ](http://localhost:4181) và [Mailpit](http://localhost:8027). Đăng nhập bằng mật khẩu vừa đặt với một trong các tài khoản sau.

| Vai trò | Email demo |
|---|---|
| Admin | admin@cinema.example |
| Staff | staff@cinema.example |
| Manager | manager@cinema.example |
| Customer | user@cinema.example |

Kết thúc phiên demo của mình bằng `node scripts/demo-compose.mjs down`. DB demo dùng bộ nhớ tạm, dữ liệu mất khi hạ stack. Nếu project cinema-demo đã tồn tại trước khi chạy, kiểm tra người sử dụng theo [runbook](docs/runbooks/n5-cloud-readiness.md#demo-compose) trước khi thao tác. Cần nghiệm thu riêng lệnh `docker compose up` trên bản phát hành.

## Chạy từng dịch vụ với DB phát triển cũ

Cần Node.js 22.22+ trong dòng 22 (theo yêu cầu React Router 8 trong lockfile) và Docker Compose. Chạy từ thư mục gốc:

```bash
cp .env.example .env
docker compose -f docker-compose.yml up -d --wait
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

Vite chuyển tiếp `/api/v1` và `/benchmark/ssr/` tới Core local. Mở `http://localhost:5173` hoặc mở Swagger tại `http://localhost:3000/docs/`. Để làm giao diện với fixture tĩnh, chạy `npm run mock` ở gốc và đặt `CORE_DEV_ORIGIN=http://localhost:4010` trong `apps/web/.env`. Benchmark SSR dùng Core thật. Trailer đầu tiên có URL fixture và cần đổi thành trailer được phép nhúng lúc chuẩn bị demo.

Seed dùng thời gian tương đối lúc nạp lần đầu. Nếu volume đã cũ, suất `on_sale` có thể đã qua giờ và API trả danh sách rỗng. Dùng một project/volume Compose mới khi nghiệm thu SQL từ đầu; xem [minh chứng và lệnh chạy lại W1-N5](docs/evidence/w1-n5-verification.md). Không chạy lại seed hoặc xóa volume đang có dữ liệu cần giữ.

## Triển khai

### 1. Supabase

- Với project đã liên kết, làm theo [quy trình Supabase](supabase/README.md) và [bàn giao DB](docs/runbooks/n5-cloud-readiness.md). N5 đối chiếu đúng project, kiểm tra migration chờ bằng dry-run và phối hợp N2 xác nhận schema, role và quyền sau migration. Không reset DB cloud, chạy lại baseline hay dùng runner test/demo local trên Supabase.
- Trong Supabase **Connect**, sao chép hostname **Session pooler (5432)** của project và tạo URI theo role của từng dịch vụ. Nếu dùng role giới hạn quyền, cấp `USAGE` trên schema và quyền cần thiết trên bảng. Dùng URI đã được URL-encode đúng mật khẩu.
- `5432` phù hợp mặc định cho Node/Knex chạy thường trực. Với shared transaction pooler `6543`, tránh query pg có `name` và phụ thuộc vào cấu hình phiên. Code dùng tên schema trực tiếp và bỏ session timeout ở mode này. Nếu cần timeout cho `6543`, dùng mặc định cấp role hoặc timeout cục bộ của transaction.

### 2. Render

- Tạo Blueprint từ repo với `render.yaml`, hoặc tạo ba Node Web Service thủ công dùng repo root. Blueprint chọn plan Free cho bản đồ án. Các URL công khai sẽ do Render cấp.
- Điền `DATABASE_URL` **riêng** cho từng dịch vụ theo ba role, điền nhóm biến email cho Notification theo runbook và `WEB_ORIGIN=https://<tên-frontend>.vercel.app` cho Core. Có thể giữ tên `CORE_DATABASE_URL`, `PAYMENT_DATABASE_URL`, `NOTIFICATION_DATABASE_URL` nếu đã cấu hình; tên riêng của service được ưu tiên.
- TLS production mặc định `verify-full`. Nếu cần CA riêng từ endpoint, tạo file CA trên Render rồi đặt `DB_SSL_CA_FILE` trỏ đến file đó. Khi dùng cấu hình TLS này, bỏ tham số `sslmode` hoặc `sslrootcert` khỏi URI.
- Build dùng `npm ci --omit=dev`. Start lần lượt `npm start`, `npm run start:payment`, `npm run start:notification`. Cả ba bind `0.0.0.0` vào biến `PORT` do Render cấp. Nếu `/health` trả 503, kiểm tra URI, SSL, quyền truy cập bảng và phần schema đã chạy khớp dịch vụ.
- Dùng URL mà Render cấp cho **Core vừa triển khai**. Ví dụ, với `https://<ten-dich-vu-core>.onrender.com`, mở `/health`, `/docs/` và kiểm tra `GET /api/v1/movies` trên cùng máy chủ trước khi nối frontend. Hai rewrite của Vercel phải trỏ về máy chủ này.
- [Swagger demo của nhóm](https://cinema-core.onrender.com/docs/) chỉ dùng để kiểm tra bản demo hiện có. Khi triển khai riêng, thay địa chỉ demo bằng URL của bạn.

### 3. Vercel

- Tạo project Vite với **Root Directory** là `apps/web`, Node.js **22.x**. Trong **Build and Deployment**, bật **Include source files outside of the Root Directory in the Build Step** để Vite đọc schema từ `packages/contracts/schemas`. Đặt `CORE_API_ORIGIN` trên Vercel cho Production và Preview theo từng môi trường. Dùng origin HTTPS của Core, không thêm đường dẫn hay dấu `/` cuối. [vercel.ts](apps/web/vercel.ts) dùng biến này khi build cho API và benchmark SSR. Thiếu biến sẽ làm build thất bại. Sau khi đổi biến, deploy lại. Giữ fallback SPA ở cuối.
- Khi bật Google Sign-In, cấu hình cùng Web Client ID cho `GOOGLE_CLIENT_ID` trên Core và `VITE_GOOGLE_CLIENT_ID` trên Vercel. Kiểm tra bằng profile `google` trong [runbook N5](docs/runbooks/n5-cloud-readiness.md), sau đó kiểm tra đăng nhập trên origin HTTPS đã đăng ký. Không đưa client secret vào SPA.
- Frontend mặc định gọi `/api/v1` cùng origin. Đặt rewrite cho API và hai route benchmark trước fallback `/index.html`. Khi Vercel cấp URL production khác URL dự kiến, cập nhật `WEB_ORIGIN` trên Render rồi deploy lại Core.
- Thử URL frontend `/api/v1/movies`, điều hướng vào phim rồi tải lại URL chi tiết. Dùng cùng UUID để kiểm tra hai route benchmark. Biến DB, JWT và khóa liên dịch vụ chỉ đặt ở backend. Với bản demo Vercel, để trống `VITE_API_BASE_URL` hoặc dùng `/api/v1`. [Kiểm tra trước triển khai](docs/runbooks/n5-cloud-readiness.md).

### Đối chiếu cấu hình trước khi gọi cloud

1. Chạy `node scripts/cloud-smoke.mjs blueprint` để kiểm tra ba service trong Render Blueprint. Chạy `node scripts/check-cloud.mjs` với từng đối số `core`, `payment`, `notification` hoặc `web` trong đúng môi trường riêng của từng service.
2. Trong môi trường chỉ có cấu hình công khai, đặt `CORE_ORIGIN`, `PAYMENT_ORIGIN`, `NOTIFICATION_ORIGIN`, `WEB_ORIGIN` là các origin HTTPS chính xác, không có dấu / cuối. Dùng các giá trị VITE công khai của bản build. Sao chép thêm `CORE_BASE_URL`, `PAYMENT_BASE_URL`, `NOTIFICATION_BASE_URL`, `MAIL_ACTION_ORIGIN` để đối chiếu các đích đã cấu hình. Thiếu biến tùy chọn nào thì lệnh không đối chiếu biến đó. Với `CORE_BASE_URL` và `PAYMENT_BASE_URL`, công cụ bỏ các dấu / cuối trước khi so sánh. Với `NOTIFICATION_BASE_URL`, đường dẫn phải là `/api/v1` hoặc `/api/v1/`. Các biến origin giữ nguyên quy tắc không có dấu / cuối.
3. Chạy `node scripts/cloud-smoke.mjs origins` ngoại tuyến. Hai rewrite API và SSR phải trỏ đúng Core trước fallback SPA. Khi đã triển khai, chạy `node scripts/cloud-smoke.mjs http` kiểm health, Swagger, SPA, proxy và hai trang benchmark. Xác minh riêng webhook Payment và email demo với người phụ trách theo [runbook](docs/runbooks/n5-cloud-readiness.md). Không lưu bí mật vào báo cáo.

## Kiểm tra mã

```bash
npm test
npm --prefix apps/web run build
```

[Tài liệu Render](https://render.com/docs/blueprint-spec) · [Vercel Vite](https://vercel.com/docs/frameworks/frontend/vite) · [Vercel Rewrites](https://vercel.com/docs/routing/rewrites) · [Supabase Connection Pooler](https://supabase.com/docs/guides/database/connecting-to-postgres)

**Phân quyền frontend trong kế hoạch Tuần 2–3:** N4 trực tiếp thực hiện `/checkout`, payment simulation/states, `/lookup`, `/me/bookings`, `/me/bookings/:bookingId`, ticket QR dạng 4-4/copy (RTL và E2E Customer/Guest); N5 giữ shared/router/client/context/reducer/SeatMap/Catalog/Auth/Admin/Operations, OpenAPI tooling/CI/cloud và duy nhất deploy. Một SPA, không có API client/Context trùng, không sửa phiếu Tuần 1. Xem [kế hoạch Tuần 2](docs/notes/task-briefs/tuan-2.md) và [Tuần 3](docs/notes/task-briefs/tuan-3.md).
