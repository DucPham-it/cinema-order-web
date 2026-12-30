
# Quy ước cấu hình

| Điểm cấu hình | Nơi đặt | Quy ước |
|---|---|---|
| Node backend, lệnh chạy và dependency | package.json, package-lock.json tại gốc | Một bộ dependency cho ba dịch vụ Express. Cài bằng npm ci. |
| React/Vite | apps/web/package.json, apps/web/package-lock.json, apps/web/vite.config.js | Vercel chọn Root Directory là apps/web. |
| Biến môi trường backend | .env.example tại gốc và Render Environment | .env.example chỉ là bản mẫu. .env chỉ dùng local. Mỗi Render Service đặt DATABASE_URL phù hợp với role của schema mình sử dụng. |
| Biến môi trường frontend | apps/web/.env.example và Vercel Environment | Chỉ sử dụng biến công khai VITE_API_BASE_URL, VITE_DATA_SOURCE và VITE_GOOGLE_CLIENT_ID. Mặc định gọi /api/v1 cùng origin. |
| Cấu hình dùng chung backend | packages/server/config.js, db.js, http.js, bootstrap.js | Khởi động, validate env, kết nối DB và xử lý lỗi dùng chung. Mỗi service giữ entry point và nghiệp vụ riêng. |
| Triển khai | render.yaml, apps/web/vercel.ts | Đặt `CORE_API_ORIGIN` khi build trên Vercel. N5 sở hữu cấu hình triển khai Core, Payment, Notification và SPA. |
| Local | docker-compose.yml, database/*.sql | PostgreSQL local và Mailpit khi demo email. Sử dụng migration và seed đúng môi trường. |
| API và CI | packages/contracts/, contracts/openapi.*.json, .github/workflows/verify.yml | N5 duy trì generator, registry, lint, drift check và CI/CD. Các owner nghiệp vụ tự chịu trách nhiệm schema, metadata và validation test. |

## 1. Phân công cấu hình

- N1: Core Auth, Users, Notification và các cấu hình
  bảo mật thuộc module được giao.
- N2: Database schema, migration, seed và role isolation.
- N3: Booking, Ticket và các cấu hình nghiệp vụ liên quan.
- N4: Payment, webhook và frontend được phân công.
- N5: Compose, CI/CD, Render, Vercel và môi trường triển khai.

N1–N4 bàn giao env keys, health check, smoke test và yêu cầu
triển khai cho N5.

N5 trực tiếp quản lý môi trường cloud.

Không yêu cầu cấp thêm quyền workspace Render hoặc Supabase
cho các thành viên chỉ thực hiện nghiệp vụ.

## 2. Database

Backend sử dụng PostgreSQL 17 và Knex. Core, Payment và Notification dùng `TRUST_PROXY_HOPS=0` mặc định. Với cấu hình này, limiter lấy IP từ kết nối trực tiếp. Chỉ cấu hình số hop sau khi xác minh đường ingress và cách proxy đáng tin cậy xử lý header chuyển tiếp.

Một project Supabase chứa ba schema:

- cinema_core
- cinema_payment
- cinema_notification

Ba runtime role:

- cinema_core_app
- cinema_payment_app
- cinema_notification_app

Runtime chỉ được truy cập schema tương ứng.

Không sử dụng tài khoản owner hoặc tài khoản quản trị
làm runtime database user.

Không SQL join hoặc foreign key xuyên service.

N2 kiểm thử role/schema isolation; N5 thực thi thao tác cloud
đã được duyệt và bàn giao output đã che thông tin nhạy cảm.

Migration runner migrate-w3.mjs và seed-w3.mjs chỉ sử dụng
trên database test cô lập.

Không chạy trực tiếp các runner này trên Supabase.

## 3. Credential và secret của Core

| Biến môi trường | Quy tắc |
|---|---|
| CORE_CREDENTIAL_KEY | Khóa HMAC ngẫu nhiên, base64 decode đúng 32 byte. Core-only. Giữ cố định khi còn Hold/Booking cần lookup hoặc replay. |
| TICKET_SECRET | Base64 decode tối thiểu 32 byte ngẫu nhiên. Core-only. Độc lập với CORE_CREDENTIAL_KEY. |
| CORE_OUTBOX_KEY | Khóa AES-256-GCM ngẫu nhiên, base64 decode đúng 32 byte. Core-only. Giữ cố định khi còn email-action job cần retry. |
| JWT_ACCESS_SECRET | Khóa ký User Access JWT. Chỉ Core sử dụng. |
| CORE_SERVICE_PRIVATE_KEY | Khóa riêng Ed25519 ký Service JWT của Core. |
| CORE_TO_PAYMENT_API_KEY | API key xác thực Core-to-Payment. |
| CORE_TO_NOTIFICATION_API_KEY | API key xác thực Core-to-Notification. |
| PAYMENT_TO_CORE_API_KEY | API key xác thực Payment-to-Core. |
| PAYMENT_WEBHOOK_HMAC_SECRET | Secret riêng dùng xác minh webhook. |

Các khóa credential, ticket, outbox và JWT phải độc lập.

Validate cấu hình lúc startup và fail closed nếu khóa bắt buộc
bị thiếu hoặc không hợp lệ.

Không sử dụng keyring hoặc tự động rotate các khóa cố định
khi chưa có phương án migration dữ liệu.

Thay đổi CORE_CREDENTIAL_KEY có thể làm mất khả năng
tái tạo credential Hold/Booking cũ.

Thay đổi TICKET_SECRET làm chữ ký vé đã phát không còn hợp lệ.

Thay đổi CORE_OUTBOX_KEY khi còn job pending có thể làm mất
khả năng giải mã email action.

N1 sở hữu helper và validation Core startup.

N1/N3 sử dụng helper thống nhất khi tạo credential.

N2 tích hợp seed và kiểm thử role/schema database.

N5 quản lý và phân phối secret qua env, Compose, CI và cloud.

N4 sử dụng webhook HMAC và Service JWT tách biệt.

Không đưa giá trị thật vào .env.example, repository hoặc VITE_*.

Tham chiếu:
[Database Contract](../design/database-contract.md).

## 4. Google OAuth

Google Sign-In sử dụng Google Identity Services và
Google ID Token verification.

Chỉ hỗ trợ tài khoản Customer.

### 4.1. Biến môi trường

| Biến môi trường | Nơi cấu hình | Mục đích |
|---|---|---|
| GOOGLE_CLIENT_ID | Core API / Render | Xác minh audience của Google ID Token |
| VITE_GOOGLE_CLIENT_ID | Frontend / Vercel | Khởi tạo Google Sign-In |
| WEB_ORIGIN | Core API / Render | Kiểm tra Origin của request |

GOOGLE_CLIENT_ID và VITE_GOOGLE_CLIENT_ID phải khớp nhau.

Google Client ID là thông tin công khai, được cho phép
trong frontend environment.

Luồng Google ID Token hiện tại không cần Google Client Secret.

Không sử dụng các biến như:

- VITE_GOOGLE_CLIENT_SECRET
- VITE_GOOGLE_ACCESS_TOKEN
- VITE_GOOGLE_REFRESH_TOKEN
- VITE_GOOGLE_ID_TOKEN
- VITE_GOOGLE_PRIVATE_KEY

### 4.2. Google Cloud

Tạo OAuth Client ID loại Web application.

Authorized JavaScript origins phải chứa origin frontend thực tế.

Ví dụ môi trường local:

```text
http://localhost
http://localhost:5173
```

Production sử dụng origin HTTPS của frontend Vercel.

Client ID có thể cấu hình riêng cho từng môi trường.

Không cấu hình origin bao gồm path hoặc query string.

Kiểm tra Branding, Audience và test users theo trạng thái
ứng dụng Google OAuth.

### 4.3. Database migration

Google OAuth yêu cầu:

- 006_google_auth.sql.
- 007_google_login_challenges.sql.

Hai migration được áp dụng sau migration 005.

N2 xác minh schema và quyền runtime.

N5 phối hợp thực hiện migration trên môi trường cloud.

Không chạy lại baseline đã áp dụng.

### 4.4. Triển khai

Core API nhận GOOGLE_CLIENT_ID từ Render Environment.

Frontend nhận VITE_GOOGLE_CLIENT_ID từ Vercel Environment
tại thời điểm build.

Sau khi thay đổi frontend environment phải rebuild và redeploy.

Giữ same-origin routing qua /api/v1.

WEB_ORIGIN phải khớp origin frontend.

Google challenge cookie sử dụng HttpOnly, Secure,
SameSite=Strict và Path=/.

Không bỏ Secure hoặc nới lỏng Origin validation để xử lý
lỗi cấu hình deployment.

Nếu chưa cấu hình Google Client ID, frontend không hiển thị
Google Sign-In và login mật khẩu vẫn hoạt động.

## 5. Local environment

Backend sử dụng file .env tại gốc hoặc biến môi trường
theo entry point của service.

Frontend sử dụng apps/web/.env.

PostgreSQL local chạy bằng Docker Compose.

Database development, database integration test và
database demo phải tách biệt.

Các PostgreSQL integration test chỉ sử dụng database local
có tên kết thúc bằng _test.

Không để Core/Notification runtime đang chạy cùng database
integration test.

## 6. Notification

Demo email cloud sử dụng Resend HTTPS.

Notification xác thực Core thông qua:

- CORE_TO_NOTIFICATION_API_KEY.
- Service JWT Ed25519.
- Public key tương ứng của Core.

MAIL_ACTION_ORIGIN phải khớp WEB_ORIGIN.

Notification không sử dụng khóa credential, ticket hoặc
outbox của Core.

Notification dedup theo Core outbox ID ổn định.

Không log mã vé, request hash nghiệp vụ, payload chứa
credential hoặc secret.

N1 validate cấu hình Core và Notification.

N5 quản lý secret trên CI và cloud.

Xem [runbook cloud](deploy-free-and-email.md).

## 7. Frontend environment security

Allowlist biến công khai:

- VITE_API_BASE_URL
- VITE_DATA_SOURCE
- VITE_GOOGLE_CLIENT_ID

VITE_API_BASE_URL phải để trống hoặc là /api/v1
trong môi trường cloud sử dụng same-origin proxy.

VITE_DATA_SOURCE phải để trống hoặc api trong production.

Không bật dữ liệu mock trong production.

Kiểm tra:

```bash
npm run check:secrets
```

Secret Hygiene chỉ là kiểm tra có mục tiêu, không thay thế
kiểm tra cấu hình cloud hoặc security audit toàn diện.

## 8. Giới hạn triển khai Core

Core sử dụng một HTTP process/instance.

Check-in account limiter sử dụng in-memory Map với khóa
JWT.sub đã xác thực của Staff/Manager/Admin.

Cửa sổ cố định 5 phút bắt đầu từ lỗi 422/404 đầu tiên.

Sau auth, role validation và IP limiter, tuần tự hóa
toàn bộ check-in cùng account bằng mutex hoặc queue.

Sau 5 lỗi, request tiếp theo trả 429 đến hết cửa sổ.

Success và HTTP 409 không reset hoặc tăng counter.

Lỗi khác không được tính.

Dọn entry và lock hết hạn khi không còn request đang chạy
hoặc chờ xử lý.

Không evict entry đang bị rate limit.

HTTP 429 không thay đổi booking, ticket hoặc check-in.

Counter mất khi restart hoặc redeploy và không chia sẻ
giữa nhiều process.

Nếu triển khai nhiều instance, cần shared atomic store
trước khi thay đổi mô hình hiện tại.

Google Login sử dụng chung login limiter với password login.
Google Challenge sử dụng limiter riêng.

Google challenge được quản lý trong PostgreSQL, nhưng điều đó
không tự động làm các limiter in-memory hỗ trợ multi-instance.

## 9. Worker và deployment

N5 cấu hình một process/instance mỗi service.

Không sử dụng cluster hoặc deploy chồng process.

Worker sử dụng PostgreSQL pool thông thường.

Không dựa vào advisory lock, lease hoặc fencing để hỗ trợ
nhiều worker nếu implementation chưa có những cơ chế này.

Startup sau khi process cũ đã dừng:

- Khôi phục processing về pending.
- Giữ attempts, identity và next_attempt_at.
- Không reset sent hoặc failed.
- Thực hiện recovery trước khi listen hoặc chạy worker.

Tắt auto-deploy cho backend dùng chung DB demo.

Chỉ khởi động bản mới sau khi bản cũ đã dừng.

Nếu nền tảng không bảo đảm điều kiện trên, không thực hiện
deploy khi demo hoặc job đang hoạt động.

Kiểm tra pool và quota thực tế của Supabase.

Không coi DB_POOL_MAX=3 là giới hạn mặc định của Supabase.

## 10. Kiểm tra cấu hình

```bash
node --env-file=/private/core.env scripts/check-cloud.mjs core
node --env-file=/private/payment.env scripts/check-cloud.mjs payment
node --env-file=/private/notification.env scripts/check-cloud.mjs notification
node --env-file=/private/web.env scripts/check-cloud.mjs web
```

Kiểm tra contract và bảo mật:

```bash
npm run contracts:check
npm run contracts:lint
npm run check:secrets
```

Các file .env chứa secret không được commit.

Kết quả kiểm tra local không thay thế xác minh cấu hình
Render, Vercel, Supabase và Google Cloud thực tế.

## Timeout thanh toán trên Render

- **Core:** kiểm tra `PAYMENT_BASE_URL` trỏ đúng Payment Service và `DOWNSTREAM_TIMEOUT_MS` là số nguyên từ 1 đến 30.000 ms (mặc định 15.000 ms). Áp dụng cho từng lần gọi tạo giao dịch, mô phỏng và hoàn tiền. Xác minh API key, khóa dịch vụ và issuer khớp giữa hai dịch vụ.
- **Payment:** kiểm tra `CORE_BASE_URL` trỏ đúng Core và `DOWNSTREAM_TIMEOUT_MS` là số nguyên từ 1 đến 30.000 ms (mặc định 15.000 ms) cho từng lần gửi webhook. Webhook có lịch gửi riêng sau khi mô phỏng được chấp nhận.
- **SPA:** tạo giao dịch và mô phỏng có ngân sách 35 giây, chừa 5 giây so với giới hạn cấu hình Core → Payment cho DB và proxy. Timeout chung 8 giây vẫn áp dụng cho tra cứu và các module khác. Kiểm tra thời gian phản hồi và cold start qua proxy trên môi trường kiểm thử. Khi vượt ngân sách, worker có backoff và khách có thể kiểm tra lại trong thời gian đơn còn hiệu lực.
- Áp dụng migration `20261230001100_payment_create_recovery.sql` qua quy trình Supabase của dự án trước khi deploy Core. Lịch retry tự động vẫn là 5/30/120 giây. Mỗi booking có tối đa 3 lần phục hồi thủ công với khoảng cách tối thiểu 30 giây giữa hai lần claim.
