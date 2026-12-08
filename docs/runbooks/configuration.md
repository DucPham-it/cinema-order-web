# Quy ước cấu hình

| Điểm cấu hình | Nơi đặt | Quy ước |
|---|---|---|
| Node backend, lệnh chạy và dependency | `package.json`, `package-lock.json` tại gốc | Một bộ dependency cho ba dịch vụ Express. Cài bằng `npm ci`. |
| React/Vite | `apps/web/package.json`, `apps/web/package-lock.json`, `apps/web/vite.config.js` | Vercel chọn Root Directory là `apps/web`. |
| Biến môi trường backend | `.env.example` tại gốc và Render Environment | `.env.example` là bản mẫu, `.env` chỉ dùng local. Mỗi Render service đặt `DATABASE_URL` phù hợp với role của schema mình dùng. |
| Biến môi trường frontend | `apps/web/.env.example` và Vercel Environment | Chỉ dùng giá trị công khai như `VITE_API_BASE_URL`. Mặc định gọi `/api/v1` cùng origin. |
| Cấu hình dùng chung backend | `packages/server/config.js`, `db.js`, `http.js`, `bootstrap.js` | Khởi động, kiểm tra env, kết nối DB và lỗi dùng chung. Mỗi service giữ entry point và module nghiệp vụ riêng. |
| Triển khai | `render.yaml`, `apps/web/vercel.json` | Blueprint ở gốc; config Vercel ở app root. **N5 sở hữu file config và trực tiếp deploy cả Core/Payment/Notification trên Render Free và SPA Vercel**; N1–N4 chỉ bàn giao env keys/health/smoke scripts, không truy cập workspace Render. |
| Local | `docker-compose.yml`, `database/*.sql` | Compose chạy PostgreSQL local, thêm profile Mailpit khi demo email. Starter chỉ phục vụ smoke; từ Tuần 2 N5 dùng baseline đích/runner N2 viết theo Database Contract, seed entrypoint tích hợp sau migration; seed chỉ dùng local/test/demo. |
| API và CI | `packages/contracts/`, `contracts/openapi.*.json`, `.github/workflows/verify.yml` | T1 N5 thiết kế generator/registry, JSON/mock và CI smoke starter. T2–3 **N5 triển khai/duy trì generator/registry/Redocly lint/drift, sinh 3 spec và ghép CI/CD**; N1–N4 tự viết/sửa Zod/schema/route metadata/unit validation của module và tự xử lý lỗi schema. CI giữ test, audit/secret, lockfile và fail khi drift. |

## Credential và secret của Core

| Biến môi trường | Quy tắc |
|---|---|
| `CORE_CREDENTIAL_KEY` | Một khóa HMAC ngẫu nhiên base64 giải mã đúng 32 byte, chỉ Core đọc; validate startup/fail closed; giữ cố định qua restart/deploy khi còn Hold/Booking cần lookup/replay. Không keyring/version/auto rotation. Đổi khóa làm mất khả năng tái tạo credential cũ. |
| `TICKET_SECRET` | Core-only, base64 giải mã tối thiểu 32 byte ngẫu nhiên; validate startup/fail closed, ổn định qua restart/deploy, không auto rotate, độc lập với CORE_CREDENTIAL_KEY. Đổi secret làm chữ ký vé đã phát không hợp lệ; không chia sẻ Payment/Notification/frontend. |
| `CORE_OUTBOX_KEY` | Một khóa AES-256-GCM ngẫu nhiên base64 giải mã đúng 32 byte, Core-only, độc lập với credential/Ticket/JWT/webhook keys; validate startup/fail closed, giữ ổn định qua restart/deploy khi còn email-action job cần retry. Không keyring/version/auto rotation; đổi khóa làm envelope cũ không giải mã được. |

Đây là cấu hình đích cần triển khai trong task; **N1 sở hữu helper HMAC khóa cố định và validate Core startup**, N1/N3 dùng cùng helper cho seed credential module, N2 tích hợp seed và test role/schema DB, N5 chỉ quản lý/phân phối secret vào env/Compose/CI/cloud, N4 sử dụng webhook HMAC/service JWT tách biệt; không đưa giá trị thật vào `.env.example`, repository hoặc Vercel/VITE. N1 bổ sung placeholder rỗng cho CORE_CREDENTIAL_KEY, CORE_OUTBOX_KEY và TICKET_SECRET trong `.env.example` cùng lúc triển khai helper (W2-N1-AC15); N5 kiểm tra và cấp secret thực tế cho env/Compose/CI/cloud. Thiếu hoặc sai cấu hình bất kỳ khóa nào trong ba khóa phải fail closed; N1 validate cả ba tại Core startup. Xem [Database Contract mục 3.2](../design/database-contract.md#32-credential-contract--hmac-xác-định-và-tái-tạo-mã). Seed demo tạo credential bằng cùng helper; giữ CORE_CREDENTIAL_KEY ổn định qua restart/deploy, không đổi khóa khi còn dữ liệu cần lookup/replay. Giữ CORE_OUTBOX_KEY ổn định khi còn email-action job cần retry; không chia sẻ với Payment/Notification/frontend.

Backend dùng một project Supabase với ba schema và ba role. **N2 chịu trách nhiệm test role/schema isolation**: chạy DB test riêng, nếu thao tác cloud cần quyền thì N2 chuẩn bị SQL/lệnh, N5 thực thi và bàn giao output đã ẩn secret cho N2 kết luận, không cần cấp thêm quyền workspace. Demo email cloud dùng Resend HTTPS. Thứ tự khởi tạo SQL và cấu hình người nhận được ghi trong [runbook cloud](deploy-free-and-email.md).


Không log mã vé, request hash nghiệp vụ, payload chứa credential hoặc secret. Notification dedup theo ID Core outbox ổn định, không cần secret hash riêng; giữ nguyên API key và service JWT. Core và Notification không chia sẻ khóa credential. N5 cấu hình secret trên CI/cloud; N1 validate Core, N1 validate Notification. Không thêm giá trị thật vào repository.

**Giới hạn triển khai Core:** N1 dùng in-memory Map trong Core một HTTP process/instance (không cluster), key JWT.sub đã xác thực của Staff/Manager/Admin; cửa sổ cố định 5 phút bắt đầu từ lỗi 422/404 đầu tiên. Sau auth/role và IP limiter, tuần tự hóa toàn bộ check-in cùng account bằng mutex/queue, từ kiểm ngưỡng trước validate qrToken đến lookup/scope/transaction và cập nhật counter trước response; release trong finally. Sau 5 lỗi, mọi request tiếp theo 429 đến hết cửa sổ; success/409 không reset hay tăng đếm, lỗi khác không tính. Dọn entry/lock hết hạn khi không còn request đang chạy/chờ, không evict entry còn bị giới hạn. Giữ IP limiter; không Redis/bảng DB; 429 không mutate booking/ticket/check-in. Counter mất khi restart/redeploy, không chia sẻ giữa process/instance; giới hạn chấp nhận trong đồ án. N5 giữ một Core process/instance; nếu scale phải đổi sang shared atomic store trước.

**DB-06 worker:** N5 cấu hình một process/instance mỗi service và connection PostgreSQL direct hoặc session pooler cho session advisory lock theo queue/job; không transaction pooler cho lock. Owner giữ connection riêng tới khi ghi kết quả và unlock trong finally; không giữ transaction qua REST/provider, không lease/fencing. Khi session mất phải dừng worker/abort I/O; restart chỉ recover processing sau khi lấy lock, giữ attempts/identity.
