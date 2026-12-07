# Quy ước cấu hình

**Owner hiện hành Tuần 2–3:** N1 Auth/Users/Security/Core middleware/credential, Notification Service (ba template verify_email/reset_password/ticket_issued), Auth outbox và đo Lighthouse/CSR/SSR/bundle; N2 DB/Catalog/Showtimes/Reporting/Operations/check-in, API performance; N3 Hold/Booking/Ticket/Refund business và immutable Booking/Ticket outbox; N4 Payment/webhook sender/receiver/retry và frontend Checkout/Payment/Lookup/Bookings/Tickets, E2E Customer/Guest; N5 shared frontend/router/API client/Context/reducer, Catalog/Auth/Profile/SeatMap/Admin/Operations UI, Supabase/OpenAPI tooling/CI/Compose/Playwright runner và duy nhất deploy ba Render service + SPA Vercel, quản lý secret/env. N4/N5 cùng gen/sửa frontend theo feature; N1–N3 không sửa frontend. N1 đo web, N4 sửa frontend feature N4, N5 sửa shared/build/feature N5 và bàn giao production build, N1 đo lại. Notification chỉ nhận REST xác thực từ Core, không đọc Core DB hay có TICKET_SECRET/Hold-Booking keyring/Core outbox encryption key. Retry Core outbox vẫn thuộc từng producer. N3 cung cấp ticket payload/fixture, N1 giao Notification env/health/smoke cho N5. Phiếu Tuần 1 giữ nguyên; N4 đã thiết kế Notification contract.

| Điểm cấu hình | Nơi đặt | Quy ước |
|---|---|---|
| Node backend, lệnh chạy và dependency | `package.json`, `package-lock.json` tại gốc | Một bộ dependency cho ba dịch vụ Express. Cài bằng `npm ci`. |
| React/Vite | `apps/web/package.json`, `apps/web/package-lock.json`, `apps/web/vite.config.js` | Vercel chọn Root Directory là `apps/web`. |
| Biến môi trường backend | `.env.example` tại gốc và Render Environment | `.env.example` là bản mẫu, `.env` chỉ dùng local. Mỗi Render service đặt `DATABASE_URL` phù hợp với role của schema mình dùng. |
| Biến môi trường frontend | `apps/web/.env.example` và Vercel Environment | Chỉ dùng giá trị công khai như `VITE_API_BASE_URL`. Mặc định gọi `/api/v1` cùng origin. |
| Cấu hình dùng chung backend | `packages/server/config.js`, `db.js`, `http.js`, `bootstrap.js` | Khởi động, kiểm tra env, kết nối DB và lỗi dùng chung. Mỗi service giữ entry point và module nghiệp vụ riêng. |
| Triển khai | `render.yaml`, `apps/web/vercel.json` | Blueprint ở gốc; config Vercel ở app root. **N5 sở hữu file config và trực tiếp deploy cả Core/Payment/Notification trên Render Free và SPA Vercel**; N1–N4 chỉ bàn giao env keys/health/smoke scripts, không truy cập workspace Render. |
| Local | `docker-compose.yml`, `database/*.sql` | Compose chạy PostgreSQL local, thêm profile Mailpit khi demo email. SQL tạo schema/migration đánh số; seed chỉ dùng local/demo. |
| API và CI | `packages/contracts/`, `contracts/openapi.*.json`, `.github/workflows/verify.yml` | T1 N5 thiết kế generator/registry, JSON/mock và CI smoke starter. T2–3 **N5 triển khai/duy trì generator/registry/Redocly lint/drift, sinh 3 spec và ghép CI/CD**; N1–N4 tự viết/sửa Zod/schema/route metadata/unit validation của module và tự xử lý lỗi schema. CI giữ test, audit/secret, lockfile và fail khi drift. |

## Credential và secret của Core

| Biến môi trường | Quy tắc |
|---|---|
| `CORE_CREDENTIAL_ACTIVE_KEY_VERSION` | Số nguyên dương; version dùng cho Hold/Guest Booking בלבד, không dùng cho Ticket. |
| `CORE_CREDENTIAL_KEYS_JSON` | JSON object version → base64 key 32 byte ngẫu nhiên; chỉ Core đọc; giữ version cũ khi còn bản ghi/lookup/replay/job cần dùng. |
| `TICKET_SECRET` | Core-only, base64 giải mã tối thiểu 32 byte ngẫu nhiên; validate startup/fail closed, ổn định qua restart/deploy, không auto rotate theo CORE_CREDENTIAL keyring. Đổi secret làm chữ ký vé đã phát không hợp lệ; không chia sẻ Payment/Notification/frontend. |
| `NOTIFICATION_REQUEST_HASH_KEY` | Khóa HMAC-SHA256 requestHash độc lập của Notification, 32 byte ngẫu nhiên base64; validate lúc startup, ổn định qua restart/deploy **khi còn Notification job cần idempotency replay**; không auto rotate, thay khóa phải xử lý hash job đang hiệu lực nhất quán. |
| `CORE_OUTBOX_ACTIVE_KEY_VERSION` | Số nguyên dương dùng mã hóa email action token ngẫu nhiên. |
| `CORE_OUTBOX_KEYS_JSON` | JSON object version → base64 key 32 byte ngẫu nhiên, độc lập với credential/JWT/webhook keys. |

Đây là cấu hình đích cần triển khai trong task; **N1 sở hữu helper/keyring HMAC và validate Core startup**, N2 dùng cùng helper để seed credential và test role/schema DB, N5 chỉ quản lý/phân phối secret vào env/Compose/CI/cloud, N4 sử dụng webhook HMAC/service JWT tách biệt; không đưa giá trị thật vào `.env.example`, repository hoặc Vercel/VITE. Thiếu khóa đang được tham chiếu phải fail closed. Xem [Database Contract mục 3.2](../design/database-contract.md#32-credential-contract--hmac-xác-định-và-tái-tạo-mã). Seed demo tạo credential bằng cùng helper; không đổi mã đã phát chỉ vì rotate active key.

Backend dùng một project Supabase với ba schema và ba role. **N2 chịu trách nhiệm test role/schema isolation**: chạy DB test riêng, nếu thao tác cloud cần quyền thì N2 chuẩn bị SQL/lệnh, N5 thực thi và bàn giao output đã ẩn secret cho N2 kết luận, không cần cấp thêm quyền workspace. Demo email cloud dùng Resend HTTPS. Thứ tự khởi tạo SQL và cấu hình người nhận được ghi trong [runbook cloud](deploy-free-and-email.md).


Không log mã vé, request hash, payload chứa credential hoặc secret. Core và Notification không chia sẻ credential keyring. N5 cấu hình secret trên CI/cloud; N1 validate Core, N4 validate Notification. Không thêm giá trị thật vào repository.
