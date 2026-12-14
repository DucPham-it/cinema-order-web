# Triển khai Free và demo email

Dùng **Vercel Hobby**, **ba Render Free Web Service**, **một project Supabase Free với ba schema** và **Resend Free qua HTTPS**. Chế độ dùng địa chỉ gửi thử của Resend gửi email đến hộp thư của chính tài khoản Resend. Nhóm đã chấp nhận cô lập theo schema trong cùng project. Core, Payment và Notification vẫn gọi nhau qua API.

## Supabase · một project, ba role

**Gate đầu Tuần 2:** N2 trực tiếp viết baseline DDL hoàn chỉnh cả ba schema Core/Payment/Notification theo Database Contract (bảng/cột/kiểu, FK/CHECK/UNIQUE/exclusion/index, idempotency, outbox/retry, role isolation); SQL starter chỉ tham khảo, không phải nguồn chuẩn. N1/N3/N4 cung cấp yêu cầu và review DDL module, N2 duy nhất sửa baseline chung. N5 tạo Supabase, quản lý env/quyền và thực thi runner/SQL N2 bàn giao. Gate ngày 1–2: N2 kiểm DB trống, runner chạy lại no-op và role isolation; N5 nạp baseline đích local/CI/Supabase; N2 xác minh rồi bàn giao schema/fixture tối thiểu trước khi backend tích hợp DB. Seed đầy đủ ngày 3–5, unit/mock có thể làm song song. Danh sách file dưới đây là đường dẫn baseline dự kiến sau khi N2 đồng bộ; phiên bản starter hiện tại chỉ dùng smoke. Với DB trống dùng quy trình baseline đã đồng bộ; DB đã có dữ liệu dùng migration nâng cấp, không chạy đè hoặc tự reset.

1. [001_init_schema.sql](../../database/001_init_schema.sql)
2. [002_notification_delivery.sql](../../database/002_notification_delivery.sql)
3. [003_supabase_roles.sql](../../database/003_supabase_roles.sql)
4. Entry point seed N2 tích hợp ([seed.sql](../../database/seed.sql) hoặc runner đã bàn giao), chỉ sau schema đích, cho demo/local/test. N1 viết seed Auth/Users (Admin/Customer/Staff/Manager, email token/session nếu cần) và Notification jobs; N2 viết seed Catalog/Showtimes/Pricing (rạp/phòng/ghế/thể loại/phim/suất/giá/combo) và fixture benchmark; N3 viết seed Hold/Booking/Tickets, kho ghế, check-in state và Booking/Ticket outbox; N4 viết seed Payment/Refund/webhook events/delivery. N2 quản lý entrypoint seed chung, thứ tự phụ thuộc, ID/FK, tính nhất quán và idempotency; không viết thay seed nghiệp vụ. N5 chạy seed trên local/CI/demo Supabase. Seed module bàn giao qua file/đoạn script riêng; N2 duy nhất sửa entrypoint. Credential fixture dùng helper N1 và khóa test/demo từ env, không hardcode secret.

Với Core DB đã khởi tạo, chạy [004_core_auth_version.sql](../../database/004_core_auth_version.sql) bằng role sở hữu schema trước khi bật JWT middleware. DB mới nhận cột `users.auth_version` từ baseline.

Script cấp cho mỗi role quyền DML trong đúng schema của nó. Sau khi chạy, thiết lập mật khẩu ngẫu nhiên khác nhau cho từng role và bật LOGIN. Các giá trị sau chỉ minh họa, thay bằng bí mật riêng trong SQL Editor:

```sql
ALTER ROLE cinema_core_app LOGIN PASSWORD 'REPLACE_WITH_CORE_PASSWORD';
ALTER ROLE cinema_payment_app LOGIN PASSWORD 'REPLACE_WITH_PAYMENT_PASSWORD';
ALTER ROLE cinema_notification_app LOGIN PASSWORD 'REPLACE_WITH_NOTIFICATION_PASSWORD';
```

Đừng đưa câu lệnh đã điền mật khẩu vào Git. Không expose các schema này qua Supabase Data API. Kiểm tra phân quyền với vai trò tương ứng trước khi dùng trong môi trường chấm:

```sql
SELECT has_table_privilege('cinema_notification_app', 'cinema_notification.notification_jobs', 'INSERT') AS can_insert_jobs,
       has_schema_privilege('cinema_notification_app', 'cinema_core', 'USAGE') AS can_read_core_schema;
-- Mong đợi: true, false.
```

Sao chép hostname Supavisor **Session pooler** cổng `5432` ở mục **Connect**. Cả ba URI cùng hostname và `project-ref`, mỗi dịch vụ có username/mật khẩu riêng:

```text
postgresql://cinema_core_app.<project-ref>:<encoded-password>@<pooler-host>:5432/postgres
postgresql://cinema_payment_app.<project-ref>:<encoded-password>@<pooler-host>:5432/postgres
postgresql://cinema_notification_app.<project-ref>:<encoded-password>@<pooler-host>:5432/postgres
```

Đặt URI tương ứng vào `DATABASE_URL` của từng Render service. Code dùng TLS `verify-full` mặc định và pool max 3 kết nối/instance. Giữ DB và khóa email ở backend. Nếu cần CA tùy chỉnh đặt `DB_SSL_CA_FILE`. Không cấu hình cả `sslmode` trong URI và TLS trong code.

## Chuẩn bị khóa dịch vụ

Từ gốc repo, tạo bộ khóa cho môi trường demo:

```bash
mkdir -p .secrets
openssl genpkey -algorithm ED25519 -out .secrets/core-private.pem
openssl pkey -in .secrets/core-private.pem -pubout -out .secrets/core-public.pem
openssl rand -hex 32
```

Lưu chuỗi ngẫu nhiên vào `CORE_TO_NOTIFICATION_API_KEY` trong `.env` local và Render Notification. Khóa riêng chỉ ở máy chạy CLI hoặc dịch vụ phát JWT trong giai đoạn tích hợp. Notification giữ khóa công khai. Repo bỏ qua `.secrets/`, `*.pem` và `.env`.

## Demo qua Render và Resend

1. Tạo Resend API key chỉ có quyền gửi, dùng địa chỉ email của chủ tài khoản làm inbox demo.
2. Trong Render Notification, đặt các biến dưới đây. Core và Payment giữ các biến được mô tả trong [README](../../README.md).

| Biến | Giá trị |
|---|---|
| `MAIL_TRANSPORT` | `resend` |
| `MAIL_FROM` | `Cinema <onboarding@resend.dev>` |
| `MAIL_DEMO_RECIPIENT` | Đúng email đăng ký Resend |
| `MAIL_ACTION_ORIGIN` | URL HTTPS của SPA Vercel |
| `RESEND_API_KEY` | Key Resend của nhóm |
| `CORE_TO_NOTIFICATION_API_KEY` | Chuỗi ngẫu nhiên riêng cho Core → Notification |
| `CORE_SERVICE_PUBLIC_KEY` | Nội dung PEM từ `.secrets/core-public.pem` |

3. Tại máy demo, copy `.env.example` thành `.env`. Đặt `CORE_SERVICE_PRIVATE_KEY_FILE=.secrets/core-private.pem`, `CORE_TO_NOTIFICATION_API_KEY`, `MAIL_DEMO_RECIPIENT` và `MAIL_ACTION_ORIGIN` khớp Render. Đặt `NOTIFICATION_BASE_URL=https://<notification>.onrender.com/api/v1`. CLI tự gọi health check rồi tạo JWT ngắn hạn.

```bash
npm ci
npm run demo:email -- verify demo-verify-1
npm run demo:email -- ticket demo-ticket-1
npm run demo:email -- ticket demo-ticket-1
```

Kết quả mong đợi là `200` với `status: sent` và ID nhà cung cấp. Lần gửi lại cùng khóa và payload trả cùng ID. Dùng khóa khác khi cần một email mới. Mở thư và tệp `ve-1.png` trong inbox, kiểm tra Spam nếu chưa thấy. Nhà cung cấp chấp nhận thư là một bước, việc thư xuất hiện trong inbox là bước nghiệm thu riêng. Nếu Resend trả 403, xác nhận lại email người nhận và chế độ gửi thử. Dùng domain đã xác minh nếu sau này cần gửi tới địa chỉ khác.

CLI gửi fixture kiểm tra đường từ Notification tới inbox. Link xác thực fixture mở trang chủ và QR fixture biểu diễn một vé mẫu. Khi nhóm ghép Auth/Booking, Core phải tạo link có token thật, chuyển mã QR của vé đã phát hành và gọi endpoint Notification với cùng cơ chế xác thực. CLI starter hiện kiểm tra được hai loại thư, chưa minh chứng xác thực tài khoản hoặc soát vé từ email. Contract đích chỉ có ba template `verify_email`, `reset_password`, `ticket_issued`; T2 triển khai đủ ba, T3 tích hợp token/link/QR thật, cuối T3 lưu minh chứng inbox.

## Demo local với Mailpit

Đặt `MAIL_TRANSPORT=smtp`, `MAIL_FROM=Cinema <tickets@example.test>`, `MAIL_DEMO_RECIPIENT=demo@example.test`, `MAIL_ACTION_ORIGIN=http://localhost:5173`. Dùng `CORE_SERVICE_PUBLIC_KEY_FILE=.secrets/core-public.pem` để Notification đọc khóa local, điền API key và private key path như trên. Giữ `NOTIFICATION_BASE_URL=http://localhost:3002/api/v1`.

```bash
docker compose --profile mail up -d --wait
npm run dev:notification
```

Chạy hai lệnh `demo:email` ở terminal khác rồi mở `http://localhost:8025`. Nếu volume Postgres đã có từ starter trước, lệnh dưới chỉ phục vụ smoke Notification starter, không nâng DB lên schema đích. Từ Tuần 2 dùng runner N2/N5, kiểm schema trước khi mark baseline, seed sau migration:

```bash
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U cinema_local -d cinema_local < database/002_notification_delivery.sql
```

## Nghiệm thu trước demo

- Health của Core, Payment, Notification trả 200 khi deploy. Từng role có quyền đúng schema của nó.
- Endpoint gửi yêu cầu khóa dịch vụ và JWT Ed25519. Demo gửi sai hộp thư phải bị từ chối.
- Smoke starter: CLI gửi hai loại email, gửi lại cùng khóa trả kết quả cũ. Code starter `services/notification/src/modules/jobs/routes.js` đang giới hạn `attempts >= 3` (tối đa 3 lượt tổng cộng); đây không phải contract đích. Resend giữ khóa ở phía nhà cung cấp trong 24 giờ, cửa sổ replay app 23 giờ.
- Nghiệm thu T2–T3 theo DB-06: một lượt gửi đầu tiên + tối đa ba retry = tối đa 4 lượt thực tế, backoff 5/30/120 giây, worker tuần tự, startup reset processing → pending giữ attempts/identity trước listen/worker; Core outbox chủ retry, 202 processing chỉ theo dõi cùng key, không tính là lượt gửi provider. N1 sửa Notification delivery/job starter trong T2, kiểm thử retry/restart/cùng idempotency key; T3 N1 kiểm tra ba template trong inbox demo và QR thực. N4 tiếp tục kiểm thử retry Payment webhook riêng theo cùng DB-06. Không thử lại vô hạn hoặc vượt cửa sổ provider 23 giờ; ghi failed/log. N5 giữ một process thực sự hoạt động mỗi service, tắt auto-deploy backend dùng DB demo chung, chỉ cập nhật khi process cũ đã dừng; chấp nhận downtime. Không giữ connection riêng/advisory lock. Render có thể chạy chồng instance khi deploy/maintenance; không cam kết an toàn đa process, không deploy khi demo/job đang chạy nếu không xác nhận được process cũ đã dừng. Dùng pool hiện có, kiểm quota thực tế. SMTP có thể gửi trùng khi mất kết nối ngay sau khi máy chủ chấp nhận thư; không hứa exactly-once.
- Render có thể sleep. Thử trước giờ demo và giữ bằng chứng local/Mailpit. Trạng thái giữ ghế dùng thời điểm hết hạn trong DB để không phụ thuộc cron.

- [Render Free](https://render.com/docs/free)
- [Supabase Connection Pooler](https://supabase.com/docs/guides/database/connecting-to-postgres)
- [Resend Send Email](https://resend.com/docs/api-reference/emails/send-email)
- [Resend lỗi và phạm vi gửi thử](https://resend.com/docs/api-reference/errors)
- [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys)

**Phân công deploy kế hoạch 3 tuần:** **N5 là người duy nhất có quyền thao tác Render Free workspace**, trực tiếp deploy **Core API, Payment, Notification (Render)** và **SPA (Vercel)**; quản lý Supabase Free/env/secret/Compose/CI, `render.yaml`, `apps/web/vercel.json`, chạy health/smoke toàn stack và tổng hợp evidence. **N1–N4 không trực tiếp deploy hoặc cần quyền workspace Render**: N1 bàn giao Core Auth/middleware/HMAC và **Notification Service** (schema, templates, delivery, env key names, health/smoke, unit/API integration, email demo), đồng thời cung cấp evidence đo web; N2 bàn giao baseline DDL theo Database Contract, runner/role DB, seed entrypoint và Operations/check-in; N1/N3/N4 giao seed module cho N2; N5 thực thi baseline/seed trên Supabase, N2 xác minh; N3 bàn giao Booking/Ticket/cancel/refund và immutable Ticket outbox; N4 bàn giao Payment Service/webhook sender/Core receiver transport/retry Payment, cấu hình/health/smoke và E2E Customer/Guest. Mỗi owner tự sửa lỗi module của mình khi N5 báo smoke fail. Nếu cần kiểm schema/role **trên Supabase cloud**, N2 chuẩn bị SQL/lệnh và kết quả kỳ vọng; N5 chạy với quyền đã có, che secret rồi gửi output/log để N2 xác minh và lưu AC evidence. N1 mount route module theo từng PR ngay khi sẵn sàng từ Tuần 2, không đợi cuối tuần. Cloud thử nghiệm ngày 1–2 Tuần 3, release/kiểm lại cuối tuần.


## Vé QR và secret khi deploy

Email `ticket_issued` gồm ảnh QR mang mã canonical 8 ký tự và mã chữ 4-4, ví dụ `K7M9-Q3XA`. Core tái tạo từ `ticket_public_code` và `TICKET_SECRET` ổn định (không lưu raw mã trong outbox); Notification chỉ nhận qua REST xác thực, dedup theo UUID Core outbox event ổn định qua retry/restart, UNIQUE/trạng thái; Core giữ payload bất biến, không hash hoặc lưu credential. N5 cấp `TICKET_SECRET` Core-only (base64 decode tối thiểu 32 byte, không auto-rotate; đổi secret làm vé cũ mất hiệu lực). N5 cấp CORE_CREDENTIAL_KEY cố định riêng Hold/Booking và CORE_OUTBOX_KEY cố định riêng email-action outbox (mỗi khóa ngẫu nhiên base64 decode đúng 32 byte, Core-only). Không keyring/version/auto rotation. Giữ CORE_OUTBOX_KEY qua restart/deploy khi còn email-action job cần retry, đổi khóa làm envelope cũ không giải mã được. Không log payload/mã/hash/secret; không yêu cầu camera hay kiểm thử thiết bị.

**Core single-process/instance:** N5 giữ một Core HTTP process/instance (không cluster), phối hợp N1 nghiệm thu in-memory check-in limiter. Counter mất khi restart/redeploy; không scale ngang nếu chưa chuyển sang shared atomic store. Không Redis hoặc bảng đếm.
