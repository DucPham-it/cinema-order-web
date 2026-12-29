# N5 · Kiểm tra trước triển khai W2

Phạm vi AC03, AC05, AC08 và AC09. Các lệnh dưới đây chạy từ gốc dự án với Node 22, các gói từ hai lockfile và Python 3. Không sử dụng tài khoản hoặc cơ sở dữ liệu thật cho test. Xem [quy trình triển khai và email](deploy-free-and-email.md) và [cấu hình dự án](configuration.md).

## Bàn giao DB trước và sau migration

### Chuẩn bị riêng từng môi trường

- DB test dùng PostgreSQL 17 tạm của Compose/CI. Chỉ dùng `migrate-w3.mjs` và `seed-w3.mjs` tại đây.
- DB demo local dùng project `cinema-demo` và [hai runner demo](#demo-compose).
- Supabase demo dùng project riêng. Đối chiếu project ref trực tiếp trên dashboard với người phụ trách. Công cụ này chỉ hỗ trợ ref 20 chữ/số thường, DB `postgres`. Không suy ra mục đích project từ hostname.
- Sao chép bốn mẫu [Core](n5-db/core/.env.example), [Payment](n5-db/payment/.env.example), [Notification](n5-db/notification/.env.example), [kiểm kê](n5-db/inspect/.env.example) ra ngoài Git. Hạn chế quyền đọc, thay placeholder, mã hóa ký tự đặc biệt của mật khẩu. Dùng tên file như lệnh dưới đây. Không đặt secret trong dòng lệnh, log hoặc `VITE_*`.
- Mỗi file chỉ chứa cấu hình DB theo mẫu, mỗi dòng một biến, mỗi tên chỉ xuất hiện một lần. Ghi rõ cổng trong URI. Nếu bỏ cổng, để trống `PGPORT` hoặc đặt `5432` cả khi kiểm tra và ở runtime. Không dùng mật khẩu mẫu hoặc ký tự điều khiển, kể cả khi đã mã hóa URL. Không ghép nhiều dịch vụ. Mỗi runtime dùng mật khẩu riêng. File kiểm kê dùng riêng một lần cho kết nối quản trị, không gắn lên Render. Direct hoặc session pooler cổng 5432 cho kiểm kê, user pooler là `postgres.<ref>`. Cú pháp runtime xem mục Supabase và Render.

```sh
# Đặt REF bằng mã project đã đối chiếu, không lấy từ URI cần kiểm tra.
node scripts/n5-db-preflight.mjs profiles "$REF" /private/core.db.env /private/payment.db.env /private/notification.db.env
node scripts/n5-db-preflight.mjs inspect "$REF" /private/inspect.db.env
```

`profiles` chạy offline, từ chối sai role, project, cổng, DB, cấu hình TLS và mật khẩu trùng. Chỉ ghép cấu hình DB đã kiểm tra vào đúng dịch vụ, không để biến URL khác ghi đè. Tiếp tục kiểm tra toàn bộ profile bằng `check-cloud.mjs`.

`inspect` kết nối thật qua TLS xác minh chứng chỉ, chạy `BEGIN READ ONLY`, kiểm PostgreSQL 17 và thống kê metadata ba schema, ba role cùng bảng lịch sử rồi rollback. Không đọc dữ liệu khách hàng. Nếu thiếu quyền, kiểm tra lại với người quản trị. Mã 1 báo lỗi cấu hình/kết nối/kiểm kê. Mã 2 yêu cầu dừng để N2 rà soát đối tượng có sẵn. Mã 0 chỉ xác nhận không thấy đối tượng được kiểm kê, không chứng minh DB hoàn toàn trống hay cho phép tự động migration.

### Checklist phối hợp

- [ ] N5 xác nhận đúng project demo, kết nối TLS, thời điểm, SHA, kết quả kiểm kê và phương án khôi phục đã được thống nhất. Chỉ lưu kết quả đã che thông tin kết nối.
- [x] N2 bàn giao thứ tự DDL 001–007, điều kiện dữ liệu cũ, runner demo local và cách phục hồi bên dưới.
- [ ] N3/N4 xác nhận phần lịch sử sự kiện Payment, Refund và Webhook để N2 tích hợp. Nếu DB đã có dữ liệu, chờ owner duyệt phương án bảo toàn dữ liệu trước khi tiếp tục.
- [ ] N5 chạy migration theo hướng dẫn đã duyệt. Dừng khi có lỗi, giữ log đã lọc và phối hợp N2 khôi phục. Chỉ seed sau khi N2 xác nhận schema. Ghi kết quả hai lượt trên DB demo được phép chạy lặp, so sánh phiên bản và số bản ghi với N2.
- [ ] N5 kiểm tra từng profile bằng `cloud-smoke.mjs` theo mục xác minh cloud. N2 đối chiếu 9 cặp role/schema, quyền bảng và kết quả seed. Không dùng tài khoản quản trị cho runtime.
- [ ] N5 lưu SHA, ngày giờ, môi trường, lệnh không chứa secret, kết quả health và đường dẫn CI vào AC21–23. Tách rõ Compose test, demo local và cloud.

<a id="n5-catalog-cloud"></a>
### Đối chiếu bàn giao Catalog và Operations

[Kiểm tra tích hợp #60](../evidence/release.md#n5-catalog-acceptance) dùng bộ migration tại `f7ec2f2`. Khi xác minh cloud, đối chiếu lịch sử trên đúng project theo [hướng dẫn bàn giao DB](#bàn-giao-db-trước-và-sau-migration) và SHA triển khai thực tế.

Ghi riêng số bản ghi sau seed trước khi bật worker và sau khi worker xử lý ở `cinema_core.processed_payment_events`, `cinema_payment.refunds` và `cinema_payment.webhook_deliveries`. Đối chiếu dữ liệu demo với N2/N4. Xác minh hai rewrite API và share của Vercel cùng trỏ về Core HTTPS trước quy tắc SPA. Kiểm tra ngoại tuyến chưa xác nhận quyền DB, gửi email hoặc giao webhook.

## Supabase và Render

1. N5 xác nhận đúng project Supabase Free dành cho demo và giữ riêng PostgreSQL test. Cùng N2 kiểm tra trạng thái schema, lịch sử migration, dữ liệu hiện có và phương án phục hồi trước khi thay đổi DB.
2. **Project Supabase đã triển khai:** dùng checkout có migration files đúng với deployment (đối với lần triển khai ban đầu hiện là `feat/supabase-integration`), link CLI vào đúng project rồi chạy `npx supabase migration list --remote`. Đối chiếu các phiên bản 001–005 với `supabase_migrations.schema_migrations` trên Supabase; đây là lịch sử chuẩn cho cloud. Nếu deployment đã bao gồm Google Sign-In, đối chiếu thêm migration 006–007 từ đúng checkout đã triển khai. `cinema_core.schema_migrations` chỉ thuộc runner local. Việc bảng local này vắng mặt trên Supabase không có nghĩa DDL chưa chạy và không phải lý do chạy lại migration. Nếu lịch sử remote thiếu hoặc lệch, dừng và đối chiếu schema thực tế cùng SHA với N2/N4 trước khi dùng `db push` hay SQL.
3. N2 xác nhận thứ tự và cách áp dụng DDL đích. [005_week3_contract.sql](../../database/005_week3_contract.sql) có điều kiện về dữ liệu cũ, cần đối chiếu sau 001–004 và trước khi nạp fixture. Với DB đã có giao dịch, phải có phương án chuyển dữ liệu và cấp lại vé từ owner. Sau migration 005, áp dụng [006_google_auth.sql](../../database/006_google_auth.sql) và [007_google_login_challenges.sql](../../database/007_google_login_challenges.sql) khi triển khai Google OAuth; xác minh cột `google_sub`, constraint Customer-only, bảng challenge và quyền runtime trước khi triển khai Core. Không bỏ điều kiện bảo vệ để chạy trên Supabase.
4. **PostgreSQL local demo:** chỉ dùng [runner](../../database/migrate-demo.mjs), theo ledger `cinema_core.schema_migrations`. **DB trống chạy SQL thủ công:** đối chiếu thứ tự 001 → 002 → 003 → 004 → 005 → 006 → 007; chạy từng file trực tiếp bằng `psql`, không bọc thêm một transaction ngoài vì `001_init_schema.sql` có nhiều khối `BEGIN/COMMIT` nội bộ. Runner local bỏ các dòng `BEGIN/COMMIT` trước khi bọc từng file trong transaction. Nếu có giao dịch hoặc lịch sử chưa rõ, dừng để owner duyệt phương án chuyển dữ liệu và cấp lại vé. Khi migration lỗi, rollback file đang chạy và kiểm tra ledger tương ứng; chỉ hoàn tác migration đã commit theo bản sao lưu và phương án được duyệt.
5. Sau khi xác minh schema, N5 cấp LOGIN riêng cho ba runtime role. Khi N2 xác nhận phiên bản và N3/N4 bàn giao đủ fixture, chạy seed demo theo thứ tự [Catalog, Auth, Notification, Booking, Payment](../../database/w3-seed.mjs). Xác minh quyền bằng từng tài khoản dịch vụ và giữ schema ứng dụng ngoài Data API. Chỉ lưu kết quả đã che thông tin kết nối.
6. Đối chiếu [Render Blueprint](../../render.yaml). Mỗi service dùng `NODE_ENV=production`, `DB_SSL_MODE=verify-full` và một `DATABASE_URL` riêng. Nếu có biến DB theo service, mã khởi động ưu tiên biến đó. Dùng URI trực tiếp `db.<project>.supabase.co` với role `cinema_<service>_app` hoặc hostname pooler Supabase với user `cinema_<service>_app.<project>`. Mã hóa ký tự đặc biệt trong mật khẩu. Không kèm tham số query TLS. Dùng cổng `5432` cho kết nối trực tiếp hoặc session pooler. Khi URI không ghi cổng, để trống `PGPORT` hoặc đặt `5432`. Với shared transaction pooler, ghi rõ cổng `6543` trong URI để runtime chọn đúng chế độ.
   Nếu dùng `DB_SSL_CA_FILE`, chạy kiểm tra ở nơi đã gắn file CA. File phải đọc được và có nội dung. Vẫn cần kiểm tra kết nối TLS thật để xác nhận CA phù hợp với endpoint.
7. Điền biến `sync: false` riêng trong từng dịch vụ. Đối chiếu chéo qua kho secret của nhóm, không chép giá trị vào tài liệu, build hoặc log. Mỗi service chạy một instance. Kiểm tra cấu hình hiện có trên Render khi cập nhật blueprint.
8. Chỉ trên môi trường demo cô lập, đặt thủ công `PAYMENT_SIMULATION_ENABLED=true` cho **cả Core và Payment**. Nếu thiếu, Core có thể trả 404 hoặc Payment trả 403 khi mô phỏng. Công cụ kiểm tra dưới đây dành cho demo. Không bật mô phỏng trên hệ thống giao dịch thật.

| Nơi đặt | Cấu hình cần đối chiếu |
|---|---|
| Core | `WEB_ORIGIN` là origin HTTPS của SPA. Khi bật Google Sign-In, đặt `GOOGLE_CLIENT_ID` là Google OAuth Web Client ID và phải khớp `VITE_GOOGLE_CLIENT_ID` của frontend. `PAYMENT_BASE_URL` dùng origin hoặc thêm `/api/v1`. `NOTIFICATION_BASE_URL` kết thúc bằng `/api/v1`. Giữ riêng JWT, credential, outbox, ticket và khóa ký Core. |
| Payment | `CORE_BASE_URL` là HTTPS của Core, có thể kèm `/api/v1`. Dùng public key Core, private key Payment. Đối chiếu hai API key theo chiều và webhook secret với Core. |
| Notification | Public key Core và API key Core → Notification khớp với Core. Dùng Resend và inbox demo đã được duyệt. `MAIL_ACTION_ORIGIN` khớp origin SPA. Không mở Mailpit ra Internet. |
| Web | Chỉ cho phép bốn biến công khai với tiền tố VITE_: `VITE_API_BASE_URL`, `VITE_DATA_SOURCE`, `VITE_GOOGLE_CLIENT_ID` và `VITE_SEAT_WS_URL`. `VITE_API_BASE_URL` để trống hoặc đúng `/api/v1`, `VITE_DATA_SOURCE` để trống hoặc `api`, `VITE_SEAT_WS_URL` để trống hoặc dùng WSS tới Core. Khi bật Google Sign-In, `VITE_GOOGLE_CLIENT_ID` phải khớp với `GOOGLE_CLIENT_ID` của Core. Đặt `CORE_API_ORIGIN` cho [Vercel](../../apps/web/vercel.ts) và khi kiểm tra web. Dùng origin HTTPS của Core không có dấu `/` cuối. Cấu hình demo dùng đúng ba rewrite vô điều kiện theo thứ tự API, share rồi SPA. Mỗi quy tắc chỉ có `source` và `destination`. Quy tắc cuối chuyển `/(.*)` về `/index.html` để tải lại URL trực tiếp. Kiểm tra offline sẽ từ chối URL API tuyệt đối để khớp với HTTP smoke. |

Để bật cập nhật ghế trực tiếp, đặt `SEAT_WS_ENABLED=true` trên Core và `VITE_SEAT_WS_URL=wss://<core-api-domain>/ws/seats` khi build SPA. Trình duyệt kết nối thẳng tới Core. Xem [cấu hình WebSocket](seat-websocket.md#cấu-hình-vercel-và-render).

## Kiểm tra ngoại tuyến

Trong shell riêng sạch, chỉ nạp cấu hình của **một** service. Ví dụ dưới đây dùng tệp riêng tư ngoài repository, thay đường dẫn bằng vị trí thực tế. Biến đã có trong shell được Node ưu tiên. Không gửi tệp qua GitHub.

```sh
node --env-file=/private/core.env scripts/check-cloud.mjs core
node --env-file=/private/payment.env scripts/check-cloud.mjs payment
node --env-file=/private/notification.env scripts/check-cloud.mjs notification
node --env-file=/private/web.env scripts/check-cloud.mjs web
```

Khi bật Google Sign-In, chạy thêm `node --env-file=/private/google.env scripts/check-cloud.mjs google` trong môi trường tách biệt. File ngoài repo chỉ chứa hai ID công khai `GOOGLE_CLIENT_ID` và `VITE_GOOGLE_CLIENT_ID`. Không ghép file secret của Core vào môi trường build web. Profile này chỉ đối chiếu định dạng và sự trùng khớp của ID. Kiểm tra riêng origin Google đã đăng ký, đăng nhập trên SPA và phiên do Core cấp.

Mã thoát 1 báo cấu hình chưa đạt. Lệnh chỉ in tên trường hoặc nhóm lỗi. Với web, lệnh cũng kiểm tra hai rewrite đã hết placeholder. CI dùng fixture cho cả bốn profile, không cần secret cloud. PASS chỉ xác nhận cấu hình ngoại tuyến. Sau khi có quyền truy cập, N5 cần kiểm tra TLS, đăng nhập từng role, quyền chéo schema, ba `/health`, proxy SPA, liên kết chia sẻ và email demo. Chỉ ghi SHA, thời điểm, HTTP status và kết luận đã ẩn dữ liệu nhạy cảm.

<a id="demo-compose"></a>
## Chuẩn bị demo Compose riêng

| Môi trường | DB và quyền | Mục đích |
|---|---|---|
| Phát triển | `cinema_local` ở cổng 15432 | Chạy `docker compose -f docker-compose.yml up -d db` và xem [bảng lệnh module](../../README.md#đối-chiếu-lệnh-db-cũ-trong-tài-liệu-module) |
| Sandbox | `cinema_w2_test`, các service dùng chung superuser `cinema_test` | Kiểm tra khởi động, seed và giao diện ở 4182. Không dùng làm minh chứng tách quyền |
| Demo local đề xuất | `cinema_demo`, chỉ khởi tạo bằng `demo_owner`. Core, Payment, Notification lần lượt dùng `cinema_core_app`, `cinema_payment_app`, `cinema_notification_app` | Dùng runner demo của N2 qua công cụ N5, SPA 4181. Xác nhận lại với N2 trước khi chốt bản trình diễn |
| Cloud | Supabase với ba URI runtime riêng, tài khoản quản trị chỉ cho thao tác DB | N5 kiểm tra từng profile trên môi trường thật và đối chiếu quyền với N2. Kết quả local không thay thế bước này |

Không dùng chung mật khẩu giữa ba vai trò runtime hoặc với owner. Khi bàn giao cho N2 chỉ gửi SHA, số migration và ma trận quyền đã ẩn thông tin kết nối. Nếu một tài khoản truy cập được schema khác hoặc đọc được bảng migration, dừng nghiệm thu phân quyền.


Từ gốc dự án, chạy `node scripts/demo-compose.mjs check`. Lệnh lấy cấu trúc full stack của Compose test, tạo cấu hình demo trong bộ nhớ và gọi `docker compose config --quiet`. Project `cinema-demo` có PostgreSQL 17 tmpfs riêng, DB `cinema_demo`, không mở cổng DB. Ba dịch vụ dùng ba tài khoản riêng. Chỉ SPA ở `http://localhost:4181` và Mailpit ở `http://localhost:8027` mở trên loopback. Core và Notification dùng chung mạng loopback. SPA đợi cả ba dịch vụ healthy. Công cụ kiểm tra đúng bảy service, hai mạng riêng của project, cổng loopback và tmpfs của DB. Chỉ web và Mailpit được nối thêm mạng `local`. Không gắn volume từ máy chủ.

- Compose chạy [migrate-demo.mjs](../../database/migrate-demo.mjs) trước [seed-demo.mjs](../../database/seed-demo.mjs) và dừng khi migration lỗi. Hai runner chỉ chấp nhận PostgreSQL 17 local dành riêng cho `cinema_demo` và `demo_owner` với `NODE_ENV=development`. Compose cấp ba mật khẩu runtime riêng và truyền `CORE_CREDENTIAL_KEY`, `TICKET_SECRET` và `DEMO_SEED_PASSWORD` vào bước seed. Migration bật LOGIN cho ba role dịch vụ. Seed dùng thứ tự module chung của W3.
- Trên PostgreSQL 17.12 local, hai lượt chạy giữ nguyên 5 migration, 5 phim, 8 booking và 3 payment. Đăng nhập bằng ba runtime role và kiểm tra đủ 9 cặp role/schema; cả ba bị từ chối đọc ledger migration. Ghi checkpoint **ngay sau seed, trước khi chạy worker**: hiện fixture seed cho `processed_payment_events`, `refunds` và `webhook_deliveries` đều là 0; cần fixture N3/N4 nếu muốn demo các trạng thái này. Chạy cùng truy vấn read-only dưới đây lần nữa sau worker và ghi số liệu vào checkpoint riêng; các bảng này có thể thay đổi khi service xử lý, nên không gộp số sau worker vào kết quả seed.
  ```sql
  SELECT
    (SELECT count(*) FROM cinema_core.processed_payment_events) AS processed_payment_events,
    (SELECT count(*) FROM cinema_payment.refunds) AS refunds,
    (SELECT count(*) FROM cinema_payment.webhook_deliveries) AS webhook_deliveries;
  ```
- Dùng shell riêng với mật khẩu seed demo tạm 8–72 byte, tối thiểu 8 ký tự, rồi chạy `node scripts/demo-compose.mjs up`. Chỉ dùng khi chưa có project cùng tên, kể cả container đã dừng. Trước khi thao tác, `up` và `down` kiểm tra endpoint Docker và giữ nguyên endpoint đã xác minh cho các lệnh tiếp theo. Chỉ chấp nhận Unix socket với đường dẫn tuyệt đối hoặc named pipe nội bộ của Windows, kể cả Docker Desktop. Không dùng TCP, SSH hoặc đặt đồng thời `DOCKER_HOST` và `DOCKER_CONTEXT`. Nếu bị từ chối, kiểm tra `docker context inspect` và các biến môi trường trong shell. Lệnh `up` gắn nhãn `cinema.n5.demo=disposable` cho từng container. Lệnh `down` chỉ tiếp tục khi project có container và tất cả đều mang chính xác nhãn này, kể cả khoảng trắng trong giá trị nhãn. Nếu kiểm tra thất bại, xác minh project và nhãn bằng Docker trước khi thao tác, không xóa volume hoặc project khác. Xác nhận Catalog qua SPA và email trong Mailpit. Không xuất cấu hình đã nội suy hoặc log chứa secret. Khi kết thúc, `node scripts/demo-compose.mjs down` hạ đúng project demo và bỏ DB tạm.
- Hai lệnh `up` và `down` dùng chung khóa trên Docker daemon. Trước khi đọc nhãn, công cụ tạo container `cinema-demo-n5-lock` từ `postgres:17` và không khởi động container này. Docker có thể tải image nếu chưa có sẵn. Khi tên đã được giữ, lượt mới dừng. Công cụ giải phóng khóa theo ID sau khi Compose kết thúc, kể cả khi lỗi. Nếu tiến trình bị ngắt đột ngột, kiểm tra các tiến trình đang chạy và xác minh tên, ID, trạng thái và nhãn `cinema.n5.lock=cinema-demo` trước khi xử lý khóa còn sót. Không xóa theo tên hoặc khi chưa rõ chủ sở hữu. Khóa chỉ điều phối các lượt chạy qua công cụ này.
- `check` xác nhận cấu hình Compose. Cần nghiệm thu khởi động toàn stack từ clone sạch trước khi dùng làm cấu hình demo chính thức. Giữ riêng DB phát triển `cinema_local` và project `cinema-w2-test`.

## Xác minh cloud chỉ đọc

Dùng Node 22 với cả devDependencies. Mặc định `node scripts/cloud-smoke.mjs` chỉ kiểm tra Blueprint Render trong repo. Công cụ đối chiếu biến bắt buộc theo từng service và yêu cầu các biến cấp thủ công dùng `sync: false`, không khai báo giá trị trực tiếp. Cần xác nhận riêng giá trị thực tế trên Render. Cài cả hai bộ phụ thuộc bằng `npm ci` và `npm --prefix apps/web ci` để dùng bộ phân tích HTML của web. Chạy `node --test test/n5-deployment.test.js` để kiểm tra bằng fixture ngoại tuyến.

Chỉ chạy các lệnh sau khi đã có quyền truy cập và endpoint demo thật. Mỗi lần dùng đúng cấu hình riêng của service đã đạt kiểm tra ngoại tuyến.

```sh
node --env-file=/private/core.env scripts/cloud-smoke.mjs core
node --env-file=/private/payment.env scripts/cloud-smoke.mjs payment
node --env-file=/private/notification.env scripts/cloud-smoke.mjs notification
node --env-file=/private/origins.env scripts/cloud-smoke.mjs http
```

Ba lệnh đầu kết nối PostgreSQL qua TLS xác minh chứng chỉ, dùng [truy vấn của N2](../../database/verify-w3-roles.sql) trong transaction chỉ đọc rồi rollback. Kiểm tra đúng login, đủ 9 cặp role/schema, USAGE và DML đúng phạm vi, không có CREATE. Truy vấn không bao gồm bảng lịch sử migration. N2 xác nhận riêng quyền trên bảng này và các quyền ngoài ma trận.

Lệnh HTTP cần bốn origin HTTPS khác nhau, không dấu gạch chéo cuối. Dùng `CORE_ORIGIN`, `PAYMENT_ORIGIN`, `NOTIFICATION_ORIGIN` trên Render và `WEB_ORIGIN` trên Vercel. Đặt `CORE_API_ORIGIN` giống giá trị lúc build trên Vercel và khớp `CORE_ORIGIN`. Sau đó kiểm tra ba health đúng tên dịch vụ và DB ready, Swagger UI và OpenAPI của Core và Payment, trang SPA, danh sách phim qua proxy, rồi trang chia sẻ của phim đầu tiên có Open Graph và liên kết đúng SPA. Dùng dữ liệu demo có phim đầu tiên với tiêu đề và mô tả đầy đủ. Danh sách công khai không trả synopsis, nên công cụ đọc trực tiếp `og:title` và `og:description` trên trang chia sẻ và yêu cầu cả hai có nội dung. Sao chép đúng các biến VITE công khai từ cấu hình build vào môi trường kiểm tra. Chỉ dùng `VITE_API_BASE_URL=/api/v1` hoặc mặc định để SPA đi qua proxy. Lệnh không tự đọc cấu hình build trên Vercel. Không theo redirect. Mã thoát 1 nếu chưa đạt.

Với Core và Payment, `/docs/` phải có phần tử Swagger UI và ba script cùng origin trong thư mục `/docs/`, theo thứ tự bundle, standalone preset rồi init. Mỗi tệp chỉ xuất hiện một lần dưới dạng script JavaScript cổ điển, không dùng `async`, `defer`, `nomodule` hoặc `noscript`. Trang có `noscript` trong `head` cũng bị từ chối vì trình phân tích tĩnh có thể hiểu sai phạm vi thẻ này. Công cụ tải từng script, kiểm tra HTTP 200, MIME JavaScript và dấu hiệu nội dung tương ứng, không chạy JavaScript trên trang. `/openapi.json` phải khớp phiên bản OpenAPI 3.1, `info.title`, `info.version`, `operationId` và danh sách mã thành công của `GET /movies` (Core) hoặc `POST /internal/payments` (Payment) trong spec đã sinh. Mỗi phản hồi thành công cần mô tả có nội dung hoặc tham chiếu trực tiếp tới một định nghĩa hợp lệ trong `#/components/responses/`. Notification hiện không phục vụ hai URL này nên chỉ kiểm tra health qua HTTP và đối chiếu spec Notification qua generator riêng. Chỉ lưu JSON tổng hợp sau khi quét, không ghi file môi trường, nội dung phản hồi hoặc lỗi kết nối thô.

## Kiểm tra artifact và minh chứng

- `python scripts/check-artifacts.py <file hoặc thư mục> ...` kiểm tra log, JSON, XML/JUnit, tệp text, ZIP và ZIP nhúng trong HTML Playwright. `--run` trước lệnh giữ stdout và stderr trong tệp tạm đến khi quét đạt. Mã 1 khi phát hiện mẫu, 2 khi không đọc được đầu vào, thiếu file hoặc vượt giới hạn. Chế độ chạy lệnh giữ mã lỗi của tiến trình khi log an toàn.
- Giới hạn 32 MiB mỗi tệp, 256 MiB cộng dồn và ba mức lồng. Không quét được thông tin hiển thị trong ảnh hoặc mọi định dạng nhị phân. Cần xem lại thủ công trước khi chia sẻ. Workflow chỉ upload từng nhóm artifact sau khi scan tương ứng thành công. Riêng bản build web và kết quả RTL cần cả bước Secret hygiene và bước quét frontend thành công. Nếu bị chặn, xử lý nơi sinh dữ liệu và thu hồi credential thật nếu đã bị lộ.
- [Hai nhóm Compose](../../tests/e2e/README.md#running-all-compose-suites) dùng hai stack riêng. Kết quả mới nhất nằm trong `test-results/n5-compose/{operations,booking}.json`. Test mô phỏng metadata GitHub Actions dùng thư mục đầu ra tạm riêng. Playwright mock dùng riêng `test-results/mock/` và `playwright-report/mock/`, ghi JSON tại `test-results/e2e.json`. Hai fixture Playwright và lượt mock trong `verify:w2` loại bỏ biến môi trường chuyển hướng báo cáo. Khi gọi Playwright trực tiếp, kiểm tra biến môi trường và không đặt thư mục đầu ra về thư mục cha dùng chung. Chỉ sao chép bản tóm tắt đạt kiểm tra, không đưa trace, screenshot hay report thô vào Git. `baseSha` chỉ commit nền, `dirty` cho biết worktree có thay đổi khi bắt đầu. Health là kiểm tra stack trước fixture. Mỗi test được đếm một lần theo kết quả cuối, tách riêng flaky. Lỗi dự kiến vẫn tính là failed. Retries đếm số lượt chạy thêm. Khi khởi tạo lỗi, số liệu chưa có là `null`.
- Kiểm tra bằng `node --test test/n5-readiness.test.js test/n5-compose.test.js`, `python test/n5-artifacts.py`, `node packages/contracts/registry/inventory.mjs`. Xem [hướng dẫn registry](../../packages/contracts/README.md) khi tiếp nhận metadata.


## Triển khai Google OAuth

Google Sign-In chỉ hỗ trợ Customer.

N1 bàn giao implementation, schema migration, env keys,
unit test và PostgreSQL integration test.

N2 xác minh database contract, migration và role isolation.

N5 chịu trách nhiệm cấu hình Google Cloud theo quyền được
nhóm bàn giao, Render Core, Vercel frontend và triển khai
trên môi trường demo/cloud.

### 1. Chuẩn bị database

Áp dụng theo thứ tự sau migration 005:

1. `database/006_google_auth.sql`
2. `database/007_google_login_challenges.sql`

Migration 006 bổ sung google_sub vào cinema_core.users.

Các ràng buộc:

- UNIQUE google_sub.
- google_sub có thể NULL.
- google_sub chỉ khác NULL đối với Customer.

Migration 007 bổ sung cinema_core.google_login_challenges:

- nonce_hash là PRIMARY KEY.
- expires_at là TIMESTAMPTZ NOT NULL.
- Index expires_at.
- Quyền SELECT, INSERT, DELETE cho cinema_core_app.

N2 và N5 kiểm tra lịch sử migration và trạng thái database
trước khi thay đổi schema.

Không chạy lại các migration cũ đã được áp dụng.

Không xóa dữ liệu hoặc chạy đè baseline để triển khai OAuth.

Không sử dụng migrate-w3.mjs trực tiếp trên Supabase.

### 2. Google Cloud

Sử dụng OAuth Client ID loại Web application.

Kiểm tra:

- Branding.
- Audience.
- Test users nếu ứng dụng yêu cầu.
- Authorized JavaScript origins.

Local origin phải khớp frontend đang sử dụng.

Production origin là origin HTTPS của SPA trên Vercel.

Không thêm path hoặc query string vào authorized origin.

Google ID Token flow hiện tại không cần Google Client Secret.

### 3. Render Core

Bổ sung environment variable:

```env
GOOGLE_CLIENT_ID=
```

Giá trị là OAuth Web Client ID đã được cấu hình.

WEB_ORIGIN phải là origin HTTPS chính xác của frontend.

Giữ nguyên các biến JWT, credential, ticket, outbox,
database và Service JWT hiện có.

Không cấu hình Google Client Secret trong Frontend.

Nếu cập nhật Render Blueprint, N5 phải đồng bộ các kiểm tra
Blueprint tương ứng và chạy lại deployment test.

### 4. Vercel Frontend

Bổ sung environment variable:

```env
VITE_GOOGLE_CLIENT_ID=
```

GOOGLE_CLIENT_ID và VITE_GOOGLE_CLIENT_ID phải khớp nhau.

VITE_API_BASE_URL để trống hoặc /api/v1.

VITE_DATA_SOURCE để trống hoặc api.

Giữ nguyên same-origin routing và ba rewrite API,
share và SPA.

Google Client ID được đưa vào frontend tại build time.

Rebuild và redeploy frontend sau khi cập nhật Client ID.

Khi chưa cấu hình Client ID, Google Sign-In không được
hiển thị và login mật khẩu vẫn hoạt động.

### 5. Thứ tự triển khai

1. Xác nhận đúng project database và kế hoạch phục hồi.
2. N2 xác minh migration và quyền runtime.
3. N5 áp dụng migration 006 và 007.
4. Cấu hình Google OAuth Client và authorized origin.
5. Cấu hình GOOGLE_CLIENT_ID trên Render Core.
6. Deploy Core sau migration.
7. Kiểm tra Core Health Check.
8. Cấu hình VITE_GOOGLE_CLIENT_ID trên Vercel.
9. Rebuild và redeploy frontend.
10. Thực hiện kiểm thử Google Sign-In trên cloud.

Giữ điều kiện triển khai một process/instance của các
service hiện tại.

Không deploy chồng worker hoặc thay đổi các secret đang
được sử dụng bởi job chưa kết thúc.

### 6. Kiểm tra bảo mật

- Hai Google Client ID phải khớp nhau.
- Core phải xác minh chữ ký và audience của ID Token.
- Origin phải khớp WEB_ORIGIN.
- Challenge cookie phải có HttpOnly, Secure,
  SameSite=Strict và Path=/.
- Nonce challenge có TTL 5 phút, consume một lần.
- Không tự động liên kết tài khoản theo email trùng.
- Không đăng nhập Google bằng tài khoản vận hành.
- Không ghi Google credential hoặc challenge token vào log.
- Không đưa token hoặc secret vào biến VITE_*.

Không bỏ cookie Secure hoặc Origin validation để sửa
lỗi cấu hình cloud.

### 7. Kiểm thử sau triển khai

- [ ] Migration 006 và 007 được áp dụng thành công.
- [ ] Core runtime role có đúng quyền trên Google schema.
- [ ] Core, Payment và Notification Health Check thành công.
- [ ] SPA truy cập Core API qua same-origin proxy.
- [ ] Nút Google Sign-In được hiển thị.
- [ ] Google Challenge trả HTTP 200.
- [ ] Google Login trả HTTP 200.
- [ ] Customer mới có google_sub hợp lệ.
- [ ] Đăng nhập lại không tạo Customer trùng.
- [ ] Refresh session hoạt động sau khi tải lại trang.
- [ ] Logout hoạt động.
- [ ] Email trùng không được tự động account linking.
- [ ] Tài khoản bị khóa bị từ chối.
- [ ] Staff/Manager/Admin không được đăng nhập Google.
- [ ] Login email/password vẫn hoạt động.
- [ ] Email verification và password reset vẫn hoạt động.
- [ ] Bundle và artifact không chứa credential hoặc secret.

### 8. Kiểm tra repository

Chạy từ thư mục gốc:

```bash
npm run contracts:check
npm run contracts:lint
npm run check:secrets

node --test test/n5-readiness.test.js
node --test test/n5-deployment.test.js
node --test test/n5-cloud-origins.test.js
```

### 9. Xử lý khi cần tạm tắt Google Sign-In

Có thể bỏ cấu hình VITE_GOOGLE_CLIENT_ID và rebuild frontend
để ngừng hiển thị Google Sign-In.

Phối hợp bỏ GOOGLE_CLIENT_ID tại Core nếu cần tắt backend
Google authentication.

Không xóa google_sub hoặc dữ liệu Customer Google nếu chưa
có kế hoạch bảo toàn dữ liệu và khả năng đăng nhập của Customer.

Các Customer Google có thể thiết lập mật khẩu bằng luồng
password reset hiện có khi tài khoản đủ điều kiện.

### 10. Minh chứng

Chỉ ghi nhận:

- Commit SHA.
- Môi trường.
- Thời điểm kiểm thử.
- HTTP status.
- Kết quả kiểm thử.
- Kết luận PASS/FAIL.

Không lưu Google ID Token, Refresh Token, challenge token,
secret hoặc thông tin tài khoản cá nhân vào minh chứng.

Unit test, PostgreSQL integration test và đăng nhập Google
thành công trên localhost không thay thế nghiệm thu cloud.
