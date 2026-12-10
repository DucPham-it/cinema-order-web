# Phiếu giao việc Tuần 2 · Triển khai nghiệp vụ, môi trường và UI (kế hoạch 3 tuần)

### Phạm vi và quy ước

- Các API viết tương đối với `/api/v1` trừ `/health`.
- Dấu ngoặc nhọn giữa tên file là các file riêng có cùng thư mục.
- File đã có thì sửa, file mới thì tạo khi module cần.
- Các file kiểm thử module ở `services/<dịch-vụ>/test/`.
- Khởi tạo Supabase Free và schema/role trong tuần, DB test phải tách cloud/demo; không commit secret.
- Frontend AI được chia theo feature trong một SPA: N4 Checkout/Payment/Lookup/Bookings/Tickets, N5 shared/SeatMap/Auth/Catalog/Admin/Operations/router/CI, duy nhất N5 deploy; N1–N3 không sửa frontend. Chỉ N5 có quyền triển khai lên workspace Render Free, chịu trách nhiệm deploy cả Core API, Payment, Notification trong Tuần 3 và SPA lên Vercel; N1–N4 chỉ bàn giao cấu hình/test/đầu ra module.

### Phụ thuộc trong tuần

- **Mã vé:** N1 bàn giao helper Ticket 5 public + 3 HMAC qua TICKET_SECRET/normalize (khóa HMAC cố định riêng Hold/Booking) cho N3 phát vé và N2 check-in, N2 phối hợp N3 migration Tickets; N3 bàn giao ticket fixture/immutable outbox cho N2/N1/N4/N5; N1 bàn giao Notification dedup theo ID outbox/email, N5 sở hữu form/mock/OpenAPI/CI/cloud, không sửa mã nguồn thay owner.

- N5 tạo Supabase ngay đầu tuần; N2 viết baseline schema đích theo Database Contract và tích hợp seed theo module; N5 thực thi SQL/runner, N2 xác minh và bàn giao DB trước khi tích hợp backend.
- N1 bàn giao middleware Core, credential HMAC helper và route mounting cho N2/N3/N4; N1/N3 viết seed credential module bằng helper N1; N2 tích hợp.
- N2 viết attendees/check-in, N3 Booking/Ticket issuance, N4 webhook receiver transport; dùng request/schema thống nhất và không cùng sửa file. N1 chuẩn bị công cụ đo web; N4 gen UI Checkout/Payment/Bookings/Tickets mock, N5 gen UI N5/shared bằng mock.

### Ranh giới file/module Core và quyền sửa

Các owner chỉ chia ranh giới mã nguồn **bên trong Core Express hiện có**, không thêm service, endpoint, DB schema hay thay API Contract. Không sửa cùng một file trong hai nhánh song song; cần đổi hợp đồng module thì trao đổi fixture/route exports và chủ file thực hiện phần mount/generate.

| Phạm vi file | Owner sửa | Phối hợp |
|---|---|---|
| `services/api/src/app.js`, Core HTTP middleware, `modules/credentials/crypto.js` | **N1** | N2/N3/N4 cung cấp route exports, test case và env requirements; N1 mount route, validate khóa credential Core |
| `services/api/src/modules/{catalog,showtimes,reporting,operations}/`, `database/001_init_schema.sql`, `002_notification_delivery.sql`, `003_supabase_roles.sql`, baseline/runner DB, `database/seed.sql` (entrypoint tích hợp), `database/perf-fixture/` | **N2** | `operations` sở hữu attendees/check-in và SQL check-in; N3 chỉ cung cấp QR/ticket state API và fixture, không sửa `operations` |
| `services/api/src/modules/booking/`, `services/api/src/modules/tickets/` (chỉ phát hành/lookup vé) | **N3** | N3 sở hữu giữ/đổi ghế, Booking/cancel/refund và Ticket issuance; **không sửa API check-in/attendees** của N2 |
| `services/api/src/modules/payment-events/` (Core webhook transport), `services/payment/` | **N4** | N4 xác minh HMAC/JWT và forward event đã hợp lệ cho Booking handler của N3; N3 xử lý DB state, không viết lại lớp transport |
| `packages/contracts/` generator/registry/Redocly và 3 OpenAPI JSON sinh tự động | **N5 tooling/CI; N1–N4 schema/route metadata riêng** | N5 triển khai generator/registry/lint/drift và giữ file sinh; N1 Auth/Users, N2 Catalog/Operations, N3 Booking/Tickets, N4 Payment/Webhooks và N1 Notification tự sửa schema, metadata và unit validation |
| `scripts/perf/web*`, minh chứng đo web | **N1** | N2 cung cấp manifest/fixture; N5 bàn giao build/origin; N4 tối ưu feature N4, N5 tối ưu shared/build/feature N5 khi trượt; N1 đo lại, không sửa frontend |
| `apps/web/src/features/{checkout,payment,bookings,tickets}/` | **N4** | N3 review business, N5 review frontend/shared interface; N4 giao exports |
| `apps/web/src/app/`, `api/`, shared/hooks/context/reducer/theme, `features/{auth,catalog,profile,seatmap,admin,operations}/`, Compose/CI/env/Playwright runner | **N5** | N4 review SeatMap/Checkout handoff; N5 duy nhất sửa shared/router/client/deps/deploy |

### Milestone bàn giao và phối hợp

- **Giao nhận mới:** N1 → N2/N3 ticket public code/HMAC/normalize; N2 ↔ N3 migration tickets và locking; N3 → N1 immutable ticket email payload/outbox; N1–N4 → N5 schema/fixture/test. Review chéo N1↔N3 credential; N2↔N3 transaction/race; N3↔N1 Ticket payload/Notification dedup; N3↔N4 Payment event/refund; N2↔N5 form check-in; N4↔N5 Checkout/SeatMap shared handoff, QR UI, RTL/CI; N1↔N5 build/đo web.

- **Ngày 1–2:** N5 setup Supabase Free/env/role/DB test và **khởi tạo OpenAPI generator/registry/Redocly/drift check** theo thiết kế Tuần 1; N2 hoàn thành baseline DDL theo Database Contract, runner và schema isolation; N5 nạp baseline đích local/CI/Supabase, N2 xác minh; N1/N3/N4 giao seed module, N2 seed Catalog và tích hợp fixture tối thiểu; N1 bàn giao Core authorize/HTTP middleware, HMAC helper khóa cố định; N1–N4 chốt interface shared Zod/route metadata module.
- **Ngày 3–5:** N1 Auth/credential/Core middleware, chuẩn bị đo web và **mount route từng module/PR khi sẵn sàng**; N2 Catalog/Operations/check-in/seed, N3 Booking/QR, N4 Payment/webhook transport và frontend Checkout/Payment/Lookup/Bookings/Tickets mock; N1 triển khai Notification. N1–N4 tự viết Zod/route metadata/validation tests; N5 hoàn thiện generator/Redocly/drift, ghép CI/Compose và gen shared/frontend N5/Playwright song song, nhận N4 route exports, không đợi cuối tuần mới tích hợp.
- **Ngày 6–7:** hoàn tất merge/smoke backend với route N1 đã mount dần theo PR; N4 chuyển event xác thực cho N3, N2 bàn giao attendees/check-in/benchmark, **N5 kiểm cả ba OpenAPI đã sinh/lint/drift xanh trong CI và ghép UI**. Skeleton quản trị nếu kịp, không bắt buộc.

Theo dõi [ma trận truy vết](../requirement-traceability.md) và [bảng kết quả theo AC](../ac-evidence.md). Mỗi task đánh số AC liên tục từ AC01; PR ghi AC ID → mã yêu cầu → test/minh chứng → kết quả. Chỉ tick khi chính AC đạt. Mỗi AC phải có test hoặc minh chứng tương ứng; phân biệt mock, API thật và kiểm thử hồi quy.

### Nguồn contract

- [Database Contract](../../design/database-contract.md)
- [Core OpenAPI](../../../contracts/openapi.core.json)
- [Payment OpenAPI](../../../contracts/openapi.payment.json)
- [Notification OpenAPI](../../../contracts/openapi.notification.json)
- [tiêu chí nghiệm thu chung](../../design/yeu-cau-bat-buoc-va-nghiem-thu.md)

Cơ chế credential HMAC khóa cố định và email action outbox được quy định tại Database Contract mục 3.2.

<a name="w2-n1"></a>

## N1 · Auth/Users, Notification Service, Core Security và đo web

- **Task ID:** `W2-N1`
- **Nhánh:** `feat/auth-users`
- **Được review bởi:**
  - [N3 · W2-N3](tuan-2.md#w2-n3) — quyền owner/scope, Ticket HMAC public-code, immutable ticket email payload/outbox, Notification dedup/retry interface; không chạy lại test N1.
  - [N4 · W2-N4](tuan-2.md#w2-n4) — Notification REST authentication, service JWT/HMAC/API key và delivery contract; không test lại job nghiệp vụ.
  - [N5 · W2-N5](tuan-2.md#w2-n5) — kiểm Notification schema/tooling integration, env/health/smoke/deploy handoff và production build/method/evidence đo web; không chạy lại Notification nghiệp vụ hoặc đo thay N1.

- **Chịu trách nhiệm review:**
  - [W2-N2](tuan-2.md#w2-n2) — role/scope của Catalog/Operations và phối hợp seed credential với Auth.
  - [W2-N4](tuan-2.md#w2-n4) — Payment webhook HMAC/service JWT/timestamp, bảo mật giao tiếp liên dịch vụ.
  - [W2-N5](tuan-2.md#w2-n5) — UI Auth/Staff direct creation + login/refresh mock, OpenAPI generator/registry/Redocly/drift đối chiếu schema Auth và CI/secret. N1 đối chiếu build/origin và issue hiệu năng web, N4/N5 sửa theo feature/shared scope nếu trượt.

- **Giới hạn review:** Chỉ review đúng phạm vi được phân công trên PR, không phải kiểm tra lại toàn bộ task của owner.

- **Task tuần 2:** N1 triển khai Auth/Users, phân quyền, credential HMAC helper khóa cố định, Core HTTP middleware (request ID/compression/body limit/rate limit, 413/429) **và toàn bộ Notification Service**: `POST /internal/notifications`, ba template `verify_email`/`reset_password`/`ticket_issued`, SMTP/Resend/Mailpit, repository/service/job/delivery, Notification dedup theo ID outbox/metadata, retry/recovery/restart/timeout. N1 viết Zod/route metadata/validation tests Auth–Users **và Notification**, unit/API integration/negative/replay tests và README, bàn giao schema cho N5 generator/Redocly, ticket payload/immutable outbox lấy từ N3. N1 viết seed Auth/Users và Notification giao N2 tích hợp, bàn giao helper credential cho N3 và chuẩn bị Lighthouse, CSR/SSR, bundle gzip trên build N5 bàn giao. N1 triển khai hai API tự đổi mật khẩu/Admin reset Staff/Manager và Map limiter check-in; N5 làm UI.
- **Ranh giới FE/kiểm thử:** N1 chỉ review UI, không gen/sửa frontend; tự chuẩn bị fixture, README, unit/API integration tests, E2E thuộc luồng được giao và tự cập nhật AC evidence/PR của module.
- **Bàn giao sớm:** middleware `authorize`/`scopeToCinema`, DTO phiên và API mẫu cho N2/N3/N4/N5; nhận route exports và mount vào Core theo từng PR ngay khi sẵn sàng.

- **Bàn giao module:** N1 sở hữu Core HTTP middleware/credential và `app.js` (đăng ký route); N2 sở hữu `operations/` (attendees/check-in)/Catalog/Showtimes/Reporting và migration/seed; N3 chỉ sửa Booking/Ticket issuance/lookup; N4 sở hữu adapter transport webhook Core và Payment; N1 sở hữu Notification; N4 sở hữu frontend Checkout/Payment/Bookings/Tickets, N5 sở hữu frontend shared/SeatMap/Auth/Catalog/Admin/Operations, CI/Compose. Mọi PR chạm file shared phải thông qua owner, không cùng sửa trực tiếp.

### File giao việc

- `scripts/perf/web*` — công cụ/script/config đo web do N1 sở hữu; dùng manifest N2 và production build N5, không sửa frontend.
- `services/api/README.md`, README Auth/Users — cập nhật lệnh test chạy thật
- `services/api/src/modules/auth/{routes,service,repository}.js`
- `services/api/src/modules/users/{routes,service,repository}.js`
- `services/api/src/app.js` — N1 độc quyền Core HTTP middleware và **mount route N2/N3/N4 ngay khi từng PR/module sẵn sàng**, không đợi ngày 6–7
- `services/api/src/modules/credentials/crypto.js` — N1 sở hữu helper HMAC khóa cố định
- `services/notification/` — toàn bộ Notification Service, README, `src/modules/jobs/{routes,service,repository}.js`, template `verify_email`, `reset_password`, `ticket_issued`, mail delivery/provider, idempotency theo ID outbox/retry/recovery và unit/API integration tests do N1 triển khai.
- `packages/contracts/schemas/` Notification Zod/route metadata/validation tests — N1 sở hữu; N5 chỉ giữ generator/registry/Redocly/CI.
- `packages/contracts/schemas/` Auth/Users và Notification — N1 viết shared Zod/route metadata/validation test; N5 sở hữu generator/registry và 3 OpenAPI JSON.


### API hoặc màn hình

- POST /auth/{register,email-verifications,email-verification-requests,login,refresh,logout,password-reset-requests,password-resets};
- GET/PUT /me;
- POST /admin/users;
- GET /admin/users;
- PUT /admin/users/{userId}/access;
- PUT /me/password và PUT /admin/users/{userId}/password;
- POST `/internal/notifications` — Notification REST đã xác thực, chỉ N1 triển khai/test; N3 cung cấp immutable ticket payload, N5 deploy.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W2-N1](../ac-evidence.md#w2-n1-evidence)

> **Tuần 2:** Unit kiểm schema/logic/credential và trường hợp âm; API integration + DB test kiểm status, quyền, idempotency, transaction và lỗi. Một AC tương ứng một đầu ra, các assertion bên dưới vẫn là test case bắt buộc.

#### Hồ sơ và tích hợp

<a name="w2-n1-ac01"></a>

- [ ] **W2-N1-AC01** — **README Core HTTP/Auth/Users/Credentials.** N1 sở hữu README Core HTTP/Auth/Users/Credentials và hướng dẫn chạy unit/API test cho middleware, HMAC helper khóa cố định, quyền và Staff/Manager direct provisioning; N2–N4 tự viết README module mình.

<a name="w2-n1-ac02"></a>

- [ ] **W2-N1-AC02** — **Điều phối route/middleware với N2/N3.** Phối hợp N2/N3 cập nhật module.

#### Auth/session và phân quyền

<a name="w2-n1-ac03"></a>

- [ ] **W2-N1-AC03** — **Đăng ký, verify email và login.** Các ca nghiệm thu trong cùng đầu ra:
  - N1 viết seed Auth/Users đúng role/cinema scope, password demo hash bcrypt và token/session fixture khi cần; giao N2 tích hợp, không dùng secret thật.
  - Customer đăng ký, xác thực email thành công rồi đăng nhập được với DB test và Notification mock.
  - Sai mật khẩu 401.
  - Liên kết email demo xác thực một lần.

<a name="w2-n1-ac04"></a>

- [ ] **W2-N1-AC04** — **Refresh rotation và same-origin cookie.** Các ca nghiệm thu trong cùng đầu ra:
  - Refresh hợp lệ cấp token refresh mới và xoay vòng token cũ theo SEC-02.
  - Refresh cookie hoạt động qua same-origin.

<a name="w2-n1-ac05"></a>

- [ ] **W2-N1-AC05** — **Logout và revoke refresh family.** Logout thu hồi refresh family; refresh token thuộc family bị thu hồi không còn sử dụng được.

<a name="w2-n1-ac06"></a>

- [ ] **W2-N1-AC06** — **Role, cinema scope và cấm vận hành checkout.** Các ca nghiệm thu trong cùng đầu ra:
  - Customer không thể tự nâng quyền hoặc gọi API quản trị; trả 403 theo phạm vi API.
  - Manager rạp A không đọc/sửa tài nguyên bị giới hạn của rạp B; response theo quy tắc scope.
  - Staff chỉ GET suất thuộc rạp được phân công; không đọc suất rạp khác.
  - Tài khoản vận hành không được tạo hold/booking với tư cách Customer.

<a name="w2-n1-ac07"></a>

- [ ] **W2-N1-AC07** — **Dependencies và Core HTTP/JWT middleware.** Các ca nghiệm thu trong cùng đầu ra:
  - Bcrypt, jose, cookie-parser.
  - N1 triển khai JWT access/refresh, Origin/role/scope middleware và bảo mật Core; dùng chung request ID, helmet/CORS, compression, body limit và rate limit theo contract; test lỗi auth và header.

#### Cấp tài khoản Staff/Manager trực tiếp

<a name="w2-n1-ac08"></a>

- [ ] **W2-N1-AC08** — **Admin tạo Staff/Manager: unique, role, cinema, authorization.** Các ca nghiệm thu trong cùng đầu ra:
  - Admin tạo Staff/Manager active với `emailVerified=false` (`email_verified_at IS NULL`) → login thành công → refresh session thành công → truy cập đúng role/cinema scope → khi disabled/locked thì login và refresh bị từ chối; middleware không chặn chỉ vì chưa verify email. Giữ auth_version, refresh rotation/revoke và không tự gán verified=true.
  - Tạo nhân viên với email trùng bị từ chối theo API-10.
  - Sai role/rạp bị chặn.
  - Non-admin bị chặn khi tạo nhân viên.

<a name="w2-n1-ac09"></a>

- [ ] **W2-N1-AC09** — **Customer verify/reset TTL, đổi mật khẩu và Admin reset Staff/Manager.** Các ca nghiệm thu trong cùng đầu ra:
  - N1 triển khai hai endpoint mới, schema/metadata và unit/API integration tests. PUT /me/password cho mọi User active, chỉ currentPassword/newPassword; PUT /admin/users/{userId}/password chỉ Admin active, target Staff/Manager, chỉ newPassword. Mật khẩu mới tối thiểu 8 ký tự, tối đa 72 byte UTF-8, Zod refinement, bcrypt. Transaction khóa user, kiểm lại quyền/trạng thái/auth_version của caller, self kiểm bcrypt currentPassword; auth_version++, revoke mọi refresh family target, vô hiệu reset token chưa dùng nếu có; serialize với refresh/email reset, JWT cũ bị từ chối ngay. Không đổi role/scope/email_verified_at/disabled_at; disabled target reset được nhưng không mở khóa. Không thêm bảng/cột/template, không email hay log/trả password/hash. Self 200 updated=true, clear refresh cookie/client access/cache/session, login lại; Admin reset 200 updated=true và giữ phiên Admin. Sai currentPassword 401 INVALID_CREDENTIALS, không auto-refresh; non-admin/target Customer/Admin 403, target không tồn tại 404, invalid 422, 429 IP/actor.
  - Test self đúng/sai currentPassword, invalid byte length, non-admin, target Customer/Admin/không tồn tại, reset target disabled không mở khóa, login password cũ fail/password mới đúng, access/refresh cũ fail và transaction/race với refresh; không gửi mail, không lộ secret.
  - Customer verify trước login; password tối thiểu 8 ký tự, tối đa 72 byte UTF-8, verify24h/reset30m/refresh7d; Staff/Manager login không phụ thuộc Customer email verification.
  - Admin tạo Staff/Manager active trực tiếp, kiểm bcrypt/password tối thiểu 8 ký tự, tối đa 72 byte UTF-8, response không chứa mật khẩu và không phát token activation.

<a name="w2-n1-ac10"></a>

- [ ] **W2-N1-AC10** — **Cấm chuyển Customer thành Staff/Manager.** API thật từ chối chuyển Customer sang tài khoản vận hành.

<a name="w2-n1-ac11"></a>

- [ ] **W2-N1-AC11** — **User response DTO và bảo mật dữ liệu.** User DTO đầy đủ trên API thật và không lộ password/hash/refresh token.

#### Credential, outbox và review

<a name="w2-n1-ac12"></a>

- [ ] **W2-N1-AC12** — **Shared Zod/route metadata Auth/Users.** N1 sở hữu **shared Zod schema, route metadata và unit validation** Auth/Users: đúng request/response/error DTO, rule verify/role/scope; kiểm đầu ra spec Auth do N5 sinh từ metadata, bàn giao khi module sẵn sàng. N2–N4 tự viết và sửa schema module mình; N1 không làm generator/registry/Redocly.

<a name="w2-n1-ac13"></a>

- [ ] **W2-N1-AC13** — **Auth outbox Customer verify/reset.** N1 kiểm outbox `verify_email` và `reset_password` Customer: purpose/TTL/expiry, mã hóa action URL AES-256-GCM với CORE_OUTBOX_KEY cố định (base64 decode đúng 32 byte, Core-only, độc lập với các khóa khác), envelope `{iv,ciphertext,tag}` base64, IV ngẫu nhiên 12 byte mới mỗi lần mã hóa, tag 16 byte, AAD `cinema:email-action:v1:<outboxId>:<template>`. Unit/API test startup thiếu/sai key fail closed, round-trip, IV mới, ciphertext/tag/AAD bị sửa phải bị từ chối, restart/retry cùng link, xóa envelope khi sent/expired, không log secrets. Không keyring/version/rotation; không còn activation Staff/Manager.

<a name="w2-n1-ac14"></a>

- [ ] **W2-N1-AC14** — **Credential helper Hold/Booking + ticket public code HMAC.** Hold/Booking dùng purpose/UUID/HMAC với CORE_CREDENTIAL_KEY cố định + SHA-256 hash; không lưu version khóa. Ticket 5 public ký tự randomInt(27), 3 HMAC-SHA256(TICKET_SECRET, publicCode) theo full digest unsigned modulo 27^3/base27 alphabet ABCDEFGHJKMNPQRTUVWXY346789; verify timingSafeEqual, normalize raw uppercase/bỏ dash/whitespace, unit determinism/restart/shape/sai public/sai sig; không ticket UUID/version/nonce/hash lookup.

<a name="w2-n1-ac15"></a>

- [ ] **W2-N1-AC15** — **Cấu hình khóa cố định và replay.** Các ca nghiệm thu trong cùng đầu ra:
  - Cùng khóa cố định qua restart/deploy, replay tái tạo đúng mã.
  - N1 validate CORE_CREDENTIAL_KEY và CORE_OUTBOX_KEY (mỗi khóa base64 decode đúng 32 byte), TICKET_SECRET (base64 decode >=32 byte) tại Core startup; ba khóa độc lập, Core-only, thiếu/sai cấu hình fail closed, không log mã/key, giữ ổn định qua restart/deploy theo Database Contract §3.2. Không keyring/key version/rotation. N1 sở hữu helper và unit test; N5 cấp env/secret và tích hợp CI.
  - Khi triển khai helper, N1 bổ sung ba tên biến `CORE_CREDENTIAL_KEY`, `CORE_OUTBOX_KEY`, `TICKET_SECRET` vào `.env.example` (chỉ placeholder rỗng và chú thích độ dài/base64, không giá trị thật), bàn giao config cho N5. N5 kiểm tra mẫu, cấu hình secret thực tế trên local/Compose/CI/cloud và không đưa vào frontend.

<a name="w2-n1-ac16"></a>

- [ ] **W2-N1-AC16** — **Core rate limit lookup/hold/check-in (unit + API integration).** N1 giữ IP limiter; riêng check-in đếm lỗi raw format **422** hoặc public code/signature/scope **404** theo tài khoản Staff/Manager/Admin: **5 lần sai trong 5 phút**, các request tiếp theo 429 đến khi hết cửa sổ, success không reset bộ đếm, 409 trạng thái/time/used không đếm. Counter xử lý concurrent requests không vượt ngưỡng, không Redis/hạ tầng mới, 429 không mutate ticket/booking, không log mã/secret. Test wrong format/404/409/success/counter/race/blocked request.
  - N1 dùng in-memory Map trong Core một HTTP process/instance (không cluster), key JWT.sub của Staff/Manager/Admin đã xác thực, cửa sổ cố định 5 phút từ lỗi 422/404 đầu tiên; sau auth/role và IP limiter, mutex/queue tuần tự hóa toàn bộ check-in cùng account (kiểm ngưỡng trước validate, lookup/scope, transaction, cập nhật counter trước response, release finally). Sau 5 lỗi mọi request tiếp theo 429 đến hết cửa sổ; success/409 không reset hay tăng, lỗi khác không tính; dọn entry/lock hết hạn khi không còn request chạy/chờ, không evict entry còn bị giới hạn. Giữ IP limiter, không DB/Redis, 429 không mutate booking/ticket/check-in. Restart/redeploy mất counter, không chia sẻ giữa process/instance; N5 giữ Core một process/instance, scale cần shared atomic store. Test đồng thời hơn 5 request lỗi (chỉ 5 nhận 422/404, còn lại 429), tách account, hết hạn/dọn entry, restart reset và IP limit.

#### Chuẩn bị đo hiệu năng web

<a name="w2-n1-ac17"></a>

- [ ] **W2-N1-AC17** — **Lighthouse/CSR/SSR/bundle measurement setup.** N1 chuẩn bị công cụ/script/config đo Lighthouse desktop, CSR/SSR và bundle gzip trên production build do N5 bàn giao; chạy thử tại Tuần 2 và chốt cùng fixture/command cho baseline/final Tuần 3; không sửa frontend.

<a name="w2-n1-ac18"></a>

- [ ] **W2-N1-AC18** — **Review chéo theo phạm vi được giao.** N1 hoàn thành review các PR của task ở mục **Chịu trách nhiệm review**, chỉ trong phạm vi được giao; lưu link PR, GitHub Review/nhận xét cụ thể và commit SHA đã xem, ghi kết luận cùng link phản hồi/issue nếu cần. Không bắt reviewer kiểm tra toàn bộ công việc owner.

<a name="w2-n1-ac19"></a>

- [ ] **W2-N1-AC19** — **Notification schema, ba template, dedup theo ID outbox, Zod và API integration.** Các ca nghiệm thu trong cùng đầu ra:
  - Notification lưu kết quả và xử lý đúng payload/schema của ba template `verify_email`, `reset_password`, `ticket_issued`; kiểm success/error theo API-11. Core gửi UUID outbox event làm Idempotency-Key, giữ payload bất biến; Notification dedup theo UNIQUE key và trạng thái, so sánh template/recipient normalize/bookingId/seatLabels theo thứ tự, không hash toàn payload hoặc persist raw credential. Zod Notification chỉ canonical 8 ký tự.
  - N1 sở hữu POST `/internal/notifications`, Notification shared schema/Zod/route metadata/validation tests, test negative/REST auth, README và tích hợp OpenAPI generator do N5 sở hữu.
  - Notification xử lý đủ ba template verify_email/reset_password/ticket_issued trong stack tích hợp. N1 cập nhật `services/notification/src/modules/jobs/routes.js`: bỏ `requestHash = hash(JSON.stringify(input))`, bỏ lưu/so sánh `data.requestHash`; thay bằng dedup theo UUID Core outbox event + UNIQUE/transaction/lock/trạng thái, đối chiếu template/recipient normalize và metadata không credential (`{}` cho verify/reset; `{bookingId, seatLabels}` cho ticket theo thứ tự). Không thêm NOTIFICATION_REQUEST_HASH_KEY, không hash toàn payload. Giữ hash phục vụ xác thực API key/provider key nếu cần, không nhầm với requestHash. Cập nhật fixture và unit/API integration tests; N2 phối hợp migration dữ liệu cũ nếu có theo Database Contract, không tự xóa job đã gửi. Email QR canonical + mã chữ 4-4; không nhận Core credential key.

<a name="w2-n1-ac20"></a>

- [ ] **W2-N1-AC20** — **Demo mailbox/Mailpit, Customer verify/reset và QR email.** Các ca nghiệm thu trong cùng đầu ra:
  - Phương án email qua Free được chạy thử trên inbox demo.
  - Kiểm tra SMTP/Mailpit local nếu cần.
  - Admin tạo Staff/Manager trực tiếp với mật khẩu ban đầu, không email kích hoạt.
  - Inbox demo nhận đúng người, đúng QR, không gửi hai email trong ca event lặp.
  - verify/reset/ticket, không gửi mật khẩu ban đầu qua email.

<a name="w2-n1-ac21"></a>

- [ ] **W2-N1-AC21** — **Notification job/repository/service/delivery, README, retry/recovery và evidence.** N1 validate outbox/delivery/notification jobs theo schema/idempotency/retry, test lỗi cấu hình và không gửi trùng; N5 env/CI. DB-06: bỏ lease/fence/claimed_until; claim bằng transaction khóa hàng ngắn, request trùng processing trả 202; startup reset processing → pending giữ attempts/identity trước listen khi process cũ đã dừng, không advisory lock, 1+3 lượt gửi, backoff 5/30/120s, provider window 23h. Đồng bộ starter giới hạn 3 lượt tổng thành tối đa 4 lượt tổng; 202 không tính lượt gửi provider. Cùng ID/metadata replay; khác template/recipient/bookingId/seatLabels 409, không gửi. Test concurrent duplicate, restart/replay cùng ID và provider key, Core retry giữ nguyên payload (kể cả qrToken/actionUrl/bookingCode). Notification không phát hiện thay đổi chỉ ở credential; Core producer bảo đảm bất biến, không lưu hash toàn payload hoặc raw credential. N1 chịu trách nhiệm toàn bộ `services/notification/`, email provider SMTP/Resend/Mailpit, README, unit/API integration tests/evidence; bàn giao env key names, health/smoke/config mẫu cho N5. Notification chỉ nhận REST xác thực, không đọc Core DB hoặc nhận TICKET_SECRET/CORE_CREDENTIAL_KEY/Core outbox encryption key. N1 viết seed Notification jobs đúng schema/delivery/idempotency, không lưu raw credential; giao N2 tích hợp.


<a name="w2-n2"></a>

## N2 · Catalog, lịch chiếu, DB và soát vé

- **Task ID:** `W2-N2`
- **Nhánh:** `feat/catalog-showtimes-admin`
- **Được review bởi:**
  - [N1 · W2-N1](tuan-2.md#w2-n1) — role/scope của Catalog/Operations và phối hợp seed credential với Auth.
  - [N3 · W2-N3](tuan-2.md#w2-n3) — snapshot ghế, điều kiện mở bán, locking và fixture Booking/benchmark.

- **Chịu trách nhiệm review:**
  - [W2-N3](tuan-2.md#w2-n3) — hold/seat snapshot, transaction/locking và hủy đơn tác động kho ghế.
  - [W2-N5](tuan-2.md#w2-n5) — Supabase DB/seed/role trong Compose và mock Catalog/Operations.

- **Giới hạn review:** Chỉ review đúng phạm vi được phân công trên PR, không phải kiểm tra lại toàn bộ task của owner.

- **Task tuần 2:** N2 trực tiếp viết baseline DDL hoàn chỉnh theo Database Contract, chủ trì migration/role/seed entrypoint, viết seed Catalog/Showtimes/Pricing và benchmark, Catalog/Showtimes/Reporting, **API danh sách khán giả và check-in bằng qrToken nhập/dán**, DB schema/role isolation, tích hợp seed N1/N3/N4; viết script API và chuẩn bị phép đo list/seats, E2E/fixture nghiệp vụ vận hành.
- **Ranh giới FE/kiểm thử:** N2 chỉ review UI, không gen/sửa frontend; tự chuẩn bị fixture, README, unit/API integration tests, E2E thuộc luồng được giao và tự cập nhật AC evidence/PR của module.
- **Thứ tự DB / gate:** N2 trực tiếp viết baseline DDL hoàn chỉnh cả ba schema Core/Payment/Notification theo Database Contract (bảng/cột/kiểu, FK/CHECK/UNIQUE/exclusion/index, idempotency, outbox/retry, role isolation); SQL starter chỉ tham khảo, không phải nguồn chuẩn. N1/N3/N4 cung cấp yêu cầu và review DDL module, N2 duy nhất sửa baseline chung. N5 tạo Supabase, quản lý env/quyền và thực thi runner/SQL N2 bàn giao. Gate ngày 1–2: N2 kiểm DB trống, runner chạy lại no-op và role isolation; N5 nạp baseline đích local/CI/Supabase; N2 xác minh rồi bàn giao schema/fixture tối thiểu trước khi backend tích hợp DB. Seed đầy đủ ngày 3–5, unit/mock có thể làm song song. DB starter đã có dữ liệu cần migration nâng cấp có kiểm tra; không chạy đè hoặc tự reset dữ liệu cần giữ.
- **Phân chia seed:** N1 viết seed Auth/Users (Admin/Customer/Staff/Manager, email token/session nếu cần) và Notification jobs; N2 viết seed Catalog/Showtimes/Pricing (rạp/phòng/ghế/thể loại/phim/suất/giá/combo) và fixture benchmark; N3 viết seed Hold/Booking/Tickets, kho ghế, check-in state và Booking/Ticket outbox; N4 viết seed Payment/Refund/webhook events/delivery. N2 quản lý entrypoint seed chung, thứ tự phụ thuộc, ID/FK, tính nhất quán và idempotency; không viết thay seed nghiệp vụ. N5 chạy seed trên local/CI/demo Supabase. Seed module bàn giao qua file/đoạn script riêng; N2 duy nhất sửa entrypoint. Credential fixture dùng helper N1 và khóa test/demo từ env, không hardcode secret.

### File giao việc

- `services/api/src/modules/{catalog,showtimes,reporting}/README.md`, phần Core README do N1 tổng hợp; `database/perf-fixture/` — manifest/seed benchmark riêng theo runbook
- `services/api/src/modules/catalog/{routes,repository}.js`
- `services/api/src/modules/showtimes/{routes,service,repository}.js`
- `database/001_init_schema.sql`, `002_notification_delivery.sql`, `003_supabase_roles.sql` và baseline Knex theo service — N2 viết mới/đồng bộ DDL đích theo Database Contract; N5 tích hợp runner.
- `database/seed.sql` — N2 sở hữu entrypoint và thứ tự tích hợp; N1/N3/N4 viết seed module, N2 viết seed Catalog/Showtimes/Pricing và benchmark.
- `services/api/src/modules/operations/{routes,service,repository}.js` — N2 sở hữu attendee/check-in; giữ nguyên OpenAPI paths
- `packages/contracts/schemas/` — chỉ sửa shared Zod/route metadata thuộc module; **N5** sở hữu generator/registry và 3 OpenAPI JSON sinh

- `scripts/perf/api.mjs` và `packages/contracts/` schema Catalog/Showtimes/Reporting do N2 làm

### API hoặc màn hình

- CRUD /admin/{cinemas,auditoriums,seats,genres,movies,price-rules,combos};
- operations /operations/showtimes và /{showtimeId}/status;
- giữ các GET public đã có.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W2-N2](../ac-evidence.md#w2-n2-evidence)

> **Tuần 2:** Unit kiểm schema/logic/credential và trường hợp âm; API integration + DB test kiểm status, quyền, idempotency, transaction và lỗi. Một AC tương ứng một đầu ra, các assertion bên dưới vẫn là test case bắt buộc.

#### DB và công cụ

<a name="w2-n2-ac01"></a>

- [ ] **W2-N2-AC01** — **Fixture và script đo API performance.** Các ca nghiệm thu trong cùng đầu ra:
  - N2 tự dựng fixture benchmark có manifest ID/date/counts và trạng thái seat nhất quán, nhận rule ghế từ N3; DB test riêng, không thay seed demo và không giao N3 chạy benchmark.
  - N2 viết script API performance dùng chung `scripts/perf/api.mjs` đọc manifest/base URL, xuất JSON raw/median/p95 theo runbook; N2 dùng script đo cả API list/seats baseline/final, N3 chỉ tối ưu Booking query khi trượt, N5 tích hợp CI.

<a name="w2-n2-ac02"></a>

- [ ] **W2-N2-AC02** — **Catalog API smoke.** Smoke API danh sách, chưa chốt số đo cuối.

<a name="w2-n2-ac03"></a>

- [ ] **W2-N2-AC03** — **Database snapshot/constraint và index.** Các ca nghiệm thu trong cùng đầu ra:
  - Database Contract xác định segment_no, occupied_until, snapshot.
  - Snapshot kho, index/constraint, DB-04/07, API-01/08.

#### Catalog, lịch chiếu, report

<a name="w2-n2-ac04"></a>

- [ ] **W2-N2-AC04** — **Report DTO và groupBy/pagination.** Các ca nghiệm thu trong cùng đầu ra:
  - Report DTO groupKey/label/movieId/cinemaId/date, totals toàn bộ bộ lọc.
  - Một groupBy movie/cinema/day (default day), totals trước pagination.

<a name="w2-n2-ac05"></a>

- [ ] **W2-N2-AC05** — **CRUD catalog: public price/trailer và giá 0.** Các ca nghiệm thu trong cùng đầu ra:
  - Admin tạo được cấu hình rạp/phòng/ghế/phim/giá/combo/suất theo API-08 và catalog contract.
  - Giá khớp truy vấn public.
  - Trailer khớp truy vấn public.
  - Giá vé/combo 0 VND được lưu, trả đúng DTO và không bị loại khi suất mở bán; test DB/API.

<a name="w2-n2-ac06"></a>

- [ ] **W2-N2-AC06** — **Manager cinema scope trên Admin/report.** Các ca nghiệm thu trong cùng đầu ra:
  - Manager chỉ quản lý suất và tài nguyên được phép trong rạp mình; truy cập ngoài scope bị chặn.
  - Manager bị giới hạn rạp.

<a name="w2-n2-ac07"></a>

- [ ] **W2-N2-AC07** — **Occupied_until 15 phút và lịch conflict/concurrency.** Các ca nghiệm thu trong cùng đầu ra:
  - Hai lịch giao nhau cùng phòng trả 409.
  - Migration DB-08 kiểm khoảng chiếm phòng gồm 15 phút dọn: đúng biên thành công.
  - Tạo lịch cùng phòng sớm hơn biên occupied_until 1 giây trả 409.
  - Hai request tạo lịch xung đột song song: chỉ một hợp lệ.
  - ends_at bằng thời điểm phim kết thúc; occupied_until mới cộng 15 phút dọn.

<a name="w2-n2-ac08"></a>

- [ ] **W2-N2-AC08** — **Showtime open-sale inventory/lifecycle.** Các ca nghiệm thu trong cùng đầu ra:
  - Mở bán tạo đúng kho ghế.
  - Mở bán → started → completed đi đúng thứ tự.

<a name="w2-n2-ac09"></a>

- [ ] **W2-N2-AC09** — **Catalog filters/Zod/seed fixture API.** Các ca nghiệm thu trong cùng đầu ra:
  - Có seed suất tương lai và API test với DB riêng.
  - Filter kết hợp, giờ VN, quyền, input sai, xóa dữ liệu tham chiếu, QA-01/02 và Zod shared.

#### DB migration và Operations

<a name="w2-n2-ac10"></a>

- [ ] **W2-N2-AC10** — **Migration/schema runner, role isolation.** Các ca nghiệm thu trong cùng đầu ra:
  - N2 trực tiếp viết baseline DDL hoàn chỉnh cả ba schema theo Database Contract, không sao chép SQL starter làm đích; kiểm đủ bảng/cột/kiểu, FK/CHECK/UNIQUE/exclusion/index, occupied_until, idempotency, outbox/retry, role isolation. `tickets.ticket_public_code CHAR(5) NOT NULL UNIQUE` với CHECK alphabet `^[ABCDEFGHJKMNPQRTUVWXY346789]{5}$`; bỏ ticket hash/nonce/keyVersion. Bàn giao baseline/runner đã test DB trống ngày 1–2; không mark baseline khi DB starter chưa đạt schema đích.
  - N2 kiểm 3 runtime role trên DB test, runner chạy lại no-op, rollback migration mới trên DB test và seed idempotent; N5 tạo Supabase và thực thi SQL/runner N2 bàn giao, trả output đã che secret để N2 xác minh schema đích và role isolation trước khi tích hợp backend. Không cấp quyền workspace/schema thừa; DB test tách demo/cloud.

<a name="w2-n2-ac11"></a>

- [ ] **W2-N2-AC11** — **Seed Catalog/Showtimes/Pricing và tích hợp seed theo module.** N1 viết seed Auth/Users (Admin/Customer/Staff/Manager, email token/session nếu cần) và Notification jobs; N2 viết seed Catalog/Showtimes/Pricing (rạp/phòng/ghế/thể loại/phim/suất/giá/combo) và fixture benchmark; N3 viết seed Hold/Booking/Tickets, kho ghế, check-in state và Booking/Ticket outbox; N4 viết seed Payment/Refund/webhook events/delivery. N2 quản lý entrypoint seed chung, thứ tự phụ thuộc, ID/FK, tính nhất quán và idempotency; không viết thay seed nghiệp vụ. N5 chạy seed trên local/CI/demo Supabase. Seed module bàn giao qua file/đoạn script riêng; N2 duy nhất sửa entrypoint. Credential fixture dùng helper N1 và khóa test/demo từ env, không hardcode secret. N3 tạo Hold/Booking HMAC/SHA-256 với khóa cố định và Ticket public code 5 ký tự qua helper N1, chỉ lưu ticket_public_code UNIQUE; tái tạo canonical 8 ký tự khi cần. N2 kiểm FK/ID, kho ghế/booking/payment nhất quán, seed chạy lại idempotent; N5 chạy entrypoint sau migration.

<a name="w2-n2-ac12"></a>

- [ ] **W2-N2-AC12** — **Bảo vệ sửa/xóa/archive referenced assets.** Các ca nghiệm thu trong cùng đầu ra:
  - Chỉ suất draft đủ điều kiện được sửa/xóa; suất đã mở bán bị từ chối theo API-08.
  - Không hard-delete dữ liệu tham chiếu.
  - Chặn layout ảnh hưởng suất chưa kết thúc.

<a name="w2-n2-ac13"></a>

- [ ] **W2-N2-AC13** — **Reporting ngày chiếu timezone Việt Nam.** Các ca nghiệm thu trong cùng đầu ra:
  - Report lọc ngày Việt Nam, rạp, phim, nhóm theo chiều đã chốt.
  - Báo cáo lọc theo ngày chiếu tại Asia/Ho_Chi_Minh.

#### Report và check-in

<a name="w2-n2-ac14"></a>

- [ ] **W2-N2-AC14** — **Reporting net revenue/combo/refund/duplicate.** Các ca nghiệm thu trong cùng đầu ra:
  - Mẫu thu 2 đơn và hoàn 1 đơn đối chiếu đúng tiền/số vé/lấp đầy.
  - Không đếm lặp tiền vì join ghế/combo.
  - Báo cáo trả đúng doanh thu ròng tổng và tách vé/combo theo snapshot.

<a name="w2-n2-ac15"></a>

- [ ] **W2-N2-AC15** — **Reporting issued/void/active tickets.** Báo cáo trả số vé issued/void/active đúng trạng thái vé.

<a name="w2-n2-ac16"></a>

- [ ] **W2-N2-AC16** — **Reporting snapshot occupancy và couple seats.** Occupancy dùng sức chứa kho ghế snapshot; ghế đôi tính một vị trí.

<a name="w2-n2-ac17"></a>

- [ ] **W2-N2-AC17** — **Shared Zod/route metadata Catalog/Operations.** N2 tự viết shared Zod/route metadata Catalog/Showtimes/Reporting và unit validation, giao N5 generator; không sửa frontend.

<a name="w2-n2-ac18"></a>

- [ ] **W2-N2-AC18** — **Check-in API + attendees: HMAC, status và lỗi.** Các ca nghiệm thu trong cùng đầu ra:
  - N2 kiểm API check-in trên DB test: Staff/Manager nhập hoặc dán `qrToken` của vé khác rạp trả 404, không thay đổi ticket/check-in; sử dụng middleware phân quyền N1 và fixture QR N3. Kiểm cả mã sai format 422, mã không tồn tại 404 và rate limit 429 không mutation.
  - N2 kiểm API check-in trên DB test: gửi lại cùng `qrToken` của vé đã check-in trả 409, không tạo check-in thứ hai, giữ trạng thái ticket.
  - N2 sở hữu API `GET /operations/showtimes/{showtimeId}/attendees` và `POST /ticket-check-ins` (đúng path Core OpenAPI hiện có): kiểm Auth/scope từ N1, QR/booking state từ N3, cửa sổ thời gian, 404/409, một lần check-in; unit/API integration trên DB test, không sửa Booking implementation. Normalize trước public-code lookup và timing-safe HMAC signature verification, đúng 422/404/409/429, không thêm endpoint; giữ locking §3.1. Zod check-in nhận input thô string 8–64 ký tự, uppercase/bỏ dấu `-` và whitespace trước validate regex canonical; lowercase/4-4/whitespace hợp lệ không bị 422; raw sai hoặc canonical sai mới 422. Không dùng schema Ticket response/Notification cho input thô.

<a name="w2-n2-ac19"></a>

- [ ] **W2-N2-AC19** — **Review chéo theo phạm vi được giao.** N2 hoàn thành review các PR của task ở mục **Chịu trách nhiệm review**, chỉ trong phạm vi được giao; lưu link PR, GitHub Review/nhận xét cụ thể và commit SHA đã xem, ghi kết luận cùng link phản hồi/issue nếu cần. Không bắt reviewer kiểm tra toàn bộ công việc owner.

<a name="w2-n3"></a>

## N3 · Giữ ghế, đơn và QR

- **Task ID:** `W2-N3`
- **Nhánh:** `feat/booking-and-tickets`
- **Được review bởi:**
  - [N2 · W2-N2](tuan-2.md#w2-n2) — hold/seat snapshot, transaction/locking và hủy đơn tác động kho ghế.
  - [N4 · W2-N4](tuan-2.md#w2-n4) — callback Payment, refund/outbox vé, identity và event replay.

- **Chịu trách nhiệm review:**
  - [W2-N1](tuan-2.md#w2-n1) — quyền owner/scope, Ticket HMAC public-code, immutable ticket email payload/outbox, Notification dedup/retry interface; không chạy lại test N1.
  - [W2-N2](tuan-2.md#w2-n2) — snapshot ghế, điều kiện mở bán, locking và fixture Booking/benchmark.
  - [W2-N4](tuan-2.md#w2-n4) — payload Payment/refund, retry/event và hậu điều kiện Booking.

- **Giới hạn review:** Chỉ review đúng phạm vi được phân công trên PR, không phải kiểm tra lại toàn bộ task của owner.

- **Task tuần 2:** N3 làm hold/đổi ghế, booking, payment/cancel/refund state, phát hành/lookup vé/QR và outbox nghiệp vụ trong Core; **dùng credential helper N1**, API check-in và danh sách khán giả do N2, webhook transport do N4; cung cấp fixture/test case cho owner liên quan. N3 viết seed Hold/Booking/Tickets, kho ghế, check-in state và Booking/Ticket outbox bằng helper N1, giao N2 tích hợp.
- **Ranh giới FE/kiểm thử:** N3 chỉ review UI, không gen/sửa frontend; tự chuẩn bị fixture, README, unit/API integration tests, E2E thuộc luồng được giao và tự cập nhật AC evidence/PR của module.
- **Phụ thuộc:** phim/suất/seed từ N2, phân quyền từ N1, contract Payment từ N4; unit/transaction test triển khai song song, không chờ UI.

### File giao việc

- README Booking/Tickets (Credentials README do N1 sở hữu)
- `services/api/src/modules/booking/{routes,service,repository}.js`
- `services/api/src/modules/tickets/{routes,service,repository}.js` — chỉ ticket issuance/lookup, KHÔNG check-in/attendees (N2)
- Route exports Booking/Ticket cho N1 mount trong `services/api/src/app.js` (N3 không sửa file này)
- Seed module Booking/Tickets — N3 viết, giao N2; N3 review baseline Booking/Tickets do N2 viết; migration bổ sung sau baseline phối hợp N2, không tạo runner/baseline trùng.
- `packages/contracts/schemas/` — chỉ sửa shared Zod/route metadata thuộc module; **N5** sở hữu generator/registry và 3 OpenAPI JSON sinh

- `packages/contracts/schemas/` Hold/Booking/Ticket issuance/lookup và outbox test nghiệp vụ do N3; N5 generator/registry, N1 credential, N2 check-in schema

### API hoặc màn hình

- POST /showtimes/{showtimeId}/holds;
- PATCH /holds/{holdId};
- DELETE /holds/{holdId};
- POST /bookings, /bookings/lookup, /bookings/{bookingId}/cancellations;
- GET /me/bookings, /bookings/{bookingId}, /operations/bookings;
- POST /ticket-check-ins;
- GET /operations/showtimes/{showtimeId}/attendees;
- POST /operations/bookings/{bookingId}/cancellations.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W2-N3](../ac-evidence.md#w2-n3-evidence)

> Phạm vi T2: dùng gateway mock; test trên Core/DB test; tích hợp thật T3.

**Mức kiểm thử:** Unit kiểm pricing/seat rules/schema/credential; API integration + DB assertions kiểm giao dịch, quyền, status lỗi, locking và rollback. Gộp AC theo đầu ra, không bỏ assertion. Lưu suite và fixture Tuần 2 để chạy lại Tuần 3; N3 sở hữu Booking/Tickets, không sửa API check-in/frontend.

#### Hồ sơ, schema và credential

<a name="w2-n3-ac01"></a>

- [ ] **W2-N3-AC01** — README Booking/Tickets nêu endpoint, DB, lệnh unit/API integration test, fixture theo module; README Credentials do N1 sở hữu.

<a name="w2-n3-ac02"></a>

- [ ] **W2-N3-AC02** — **Shared Zod, OpenAPI, DTO Hold/Booking/Ticket.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - OpenAPI có X-Guest-Session, Idempotency-Key tạo hold, expectedVersion/holdVersion.
  - OpenAPI/shared schema khai báo paymentRequired đúng kiểu boolean theo booking DTO.
  - OpenAPI/shared schema khai báo DTO QR và trường nullable đúng contract.
  - N3 tự viết shared Zod/route metadata của Hold/Booking/Ticket issuance/lookup và unit validation; credential helper do N1, operations/check-in do N2; bàn giao generator N5. Ticket response dùng schema canonical 8 ký tự/nullable, khác Zod raw check-in của N2.

<a name="w2-n3-ac03"></a>

- [ ] **W2-N3-AC03** — N3 dùng helper N1 cho Hold/Booking purpose/UUID và Ticket publicCode+HMAC riêng; PATCH/replay giữ hold/TTL; ticket chỉ lưu ticket_public_code, không hash/UUID credential/nonce, QR canonical 8 ký tự từ public code và TICKET_SECRET; N3 không viết helper credential hoặc check-in N2.

#### Migration, hold và idempotency

<a name="w2-n3-ac04"></a>

- [ ] **W2-N3-AC04** — **Migration module Booking và idempotency.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - N3 cung cấp yêu cầu và review baseline Booking/Tickets/idempotency theo DB-02/05 (D02-B) do N2 viết; đủ cột idempotency từ ngày 1–2. Migration bổ sung theo runner chung phối hợp N2, không dùng trùng prefix 002.
  - N3 viết seed Hold/Booking/Tickets, kho ghế, check-in state và immutable outbox đúng invariant, credential từ helper N1; giao N2 tích hợp, test fixture riêng.

<a name="w2-n3-ac05"></a>

- [ ] **W2-N3-AC05** — **Idempotency scope, replay và concurrent.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Lặp request giữ ghế không tạo hold trùng.
  - Chỉ Hold giữ create_key/create_hash của seatIds ban đầu; UNIQUE actor/suất/key. Booking UNIQUE hold_id, Payment UNIQUE booking_id, Cancel theo trạng thái; bỏ generic hash/result/replay_until, không retention 7 ngày.
  - Test concurrent hold cùng actor/key/hash, booking cùng holdId, payment cùng bookingId và cancel cùng booking không tạo bản ghi trùng.
  - Hold active cùng actor/key/hash trả DTO hiện tại và đúng Guest token, khác hash 409, terminal không cấp token; booking pending/confirmed cùng holdId và snapshot khớp trả DTO hiện tại, khác payload 409; terminal 409. Payment/Cancel trả theo trạng thái và ID hiện tại.

<a name="w2-n3-ac06"></a>

- [ ] **W2-N3-AC06** — Guest gửi X-Guest-Session khi tạo hold; session được kiểm theo contract, không thay holdToken.

<a name="w2-n3-ac07"></a>

- [ ] **W2-N3-AC07** — Hold tối đa 8 vị trí ghế (ghế đôi tính một vị trí); vượt giới hạn bị từ chối theo API-02.

<a name="w2-n3-ac08"></a>

- [ ] **W2-N3-AC08** — **Quy tắc ghế lẻ: unit/API.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Ghế lẻ mới ở giữa bị chặn, mép hàng hợp lệ.
  - Unit ghế lẻ chặn ghế lẻ mới ở giữa segment, không chặn ghế sát mép.

<a name="w2-n3-ac09"></a>

- [ ] **W2-N3-AC09** — **Tranh chấp và atomic multi-seat hold.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Hai lệnh giữ cùng ghế chỉ một thành công.
  - Giữ nhiều ghế atomic: giữ đủ ghế hợp lệ, một ghế không khả dụng rollback toàn bộ.

<a name="w2-n3-ac10"></a>

- [ ] **W2-N3-AC10** — **Hold TTL/expiry, release và không hồi sinh.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Sau khi hold hết hạn, ghế được giải phóng và có thể giữ bằng hold mới trong transaction; hold cũ không được hồi sinh.
  - Test now >= expires_at: hold hết hạn không được chuyển thành booking hoặc đổi ghế; giải phóng ghế theo transaction.
  - Hold TTL 5 phút, không gia hạn khi đổi.

#### Checkout và pricing

<a name="w2-n3-ac11"></a>

- [ ] **W2-N3-AC11** — **Owner/scope của hold và booking.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Chủ đơn xem được, sai chủ bị chặn.
  - Test truy cập hold/booking của chủ khác trả 404 và không trả dữ liệu.

<a name="w2-n3-ac12"></a>

- [ ] **W2-N3-AC12** — **Server pricing và snapshot: unit/API.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Core tính tổng giá từ snapshot/giá server; không dùng tổng tiền do client cung cấp.
  - Unit pricing kiểm tính tổng giá vé và combo từ giá server, kể cả giá 0, theo contract.
  - Chốt giá khi tạo booking; giá 0 hợp lệ.

<a name="w2-n3-ac13"></a>

- [ ] **W2-N3-AC13** — **Combo đúng rạp và quantity.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Test combo khác rạp bị từ chối theo booking contract; không tạo booking sai.
  - Combo quantity nguyên dương, không cap nghiệp vụ.

<a name="w2-n3-ac14"></a>

- [ ] **W2-N3-AC14** — Thiếu tên, email hoặc điện thoại bắt buộc khiến tạo booking bị từ chối theo schema.

<a name="w2-n3-ac15"></a>

- [ ] **W2-N3-AC15** — Đặt vé guest và customer hoàn tất với cùng giá Core.

#### PATCH và payment

<a name="w2-n3-ac16"></a>

- [ ] **W2-N3-AC16** — **PATCH đổi ghế atomic và no-op.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - PATCH /holds/{holdId} đổi ghế thành công trước booking: atomic, khóa theo Database Contract, giữ hold ID/expiry.
  - PATCH no-op không gia hạn TTL.

<a name="w2-n3-ac17"></a>

- [ ] **W2-N3-AC17** — **PATCH conflict/state và rollback.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - PATCH thất bại rollback, giữ nguyên ghế cũ còn hiệu lực.
  - PATCH gặp ghế sold/held trả 409.
  - PATCH expired/converted trả 409; không đổi sau booking.

<a name="w2-n3-ac18"></a>

- [ ] **W2-N3-AC18** — **PATCH và quy tắc ghế lẻ.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - PATCH tạo ghế lẻ mới ở giữa hàng trả 409.
  - PATCH để ghế lẻ sát mép hợp lệ nếu không vi phạm quy tắc khác.

<a name="w2-n3-ac19"></a>

- [ ] **W2-N3-AC19** — **PATCH owner và input invalid.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - PATCH sai chủ trả 404.
  - PATCH input sai trả 422.

<a name="w2-n3-ac20"></a>

- [ ] **W2-N3-AC20** — Race PATCH với giữ/nhả/tạo booking giữ invariant kho ghế.

<a name="w2-n3-ac21"></a>

- [ ] **W2-N3-AC21** — **Payment fail terminal: nhả ghế, không vé.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Payment fail terminal nhả ghế.
  - Thanh toán lỗi không phát vé.

#### Ticket, hủy và bàn giao

<a name="w2-n3-ac22"></a>

- [ ] **W2-N3-AC22** — **Payment event identity, webhook đến sớm và replay.** Các ca integration trên DB test:
  - Khi `external_payment_id IS NULL`, gửi webhook hợp lệ **trước khi response tạo Payment về tới Core**; sau khi `attemptRef`, `bookingRef` và `amountVnd` khớp, Core bind `paymentId` vào `external_payment_id` rồi xử lý event, không từ chối do race.
  - Với `attemptRef`, `bookingRef` hoặc `amountVnd` không khớp, trả `409`, không bind ID, không ghi processed event/revenue và không đổi booking/ghế/vé.
  - Gửi lại event cùng `eventId`/payload không tạo vé hoặc thông báo lần hai; cùng `eventId` nhưng payload khác trả `409`.

<a name="w2-n3-ac23"></a>

- [ ] **W2-N3-AC23** — Guest/Customer có quyền xem lại qrToken khi booking confirmed và vé valid; checked_in/void không trả raw QR. API trả canonical 8 ký tự hoặc null; UI/email dạng 4-4 và QR chứa canonical.

<a name="w2-n3-ac24"></a>

- [ ] **W2-N3-AC24** — N3 test collision UNIQUE(ticket_public_code) bằng `INSERT ... ON CONFLICT (ticket_public_code) DO NOTHING RETURNING id` hoặc SAVEPOINT; mỗi lần trùng sinh public code khác, tối đa 10 lần thử tổng cộng (1+9), không nuốt constraint khác; hết rollback toàn booking/ticket issuance, không confirmed thiếu vé.

<a name="w2-n3-ac25"></a>

- [ ] **W2-N3-AC25** — **Booking free và outbox ticket_issued.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Booking có tổng tiền bằng 0 được xác nhận `confirmed`, phát vé/QR đúng contract và **không gọi Payment**; test Core thật với DB test, không tạo payment attempt. Snapshot ticket_issued không có raw qrToken, chỉ recipient/bookingId/ticketIds/seatLabels/tham chiếu bất biến; email retry tái tạo từ ticket_public_code/TICKET_SECRET.
  - N3 validate outbox phát vé và Booking/Tickets state trong Core: payload, recipient, rollback/replay không phát vé/email trùng; N4 chịu trách nhiệm Payment event/webhook transport; N1 chịu trách nhiệm Notification delivery. Outbox payload và idempotency result không chứa raw qrToken; cùng dedup key/replay khôi phục nguyên mã, không phát lại.

<a name="w2-n3-ac26"></a>

- [ ] **W2-N3-AC26** — Tra cứu Guest bằng booking code đúng định dạng nhưng không khớp trả `404`, không trả dữ liệu đơn.

<a name="w2-n3-ac27"></a>

- [ ] **W2-N3-AC27** — **Cancellation pending/free/confirmed và policy.** Bao gồm đầy đủ các assertion/ca kiểm thử trong cùng đầu ra nghiệm thu:
  - Hủy booking pending hợp lệ trả 200, nhả ghế ngay.
  - Hủy đơn theo contract với gateway mock.
  - Hủy hợp lệ cập nhật đơn/ghế.
  - Hủy confirmed quá sát giờ chiếu (dưới 120 phút) bị từ chối theo policy.
  - Hủy free đủ điều kiện 200 nhả ghế.

<a name="w2-n3-ac28"></a>

- [ ] **W2-N3-AC28** — N3 cung cấp API/fixture/test case SeatMap/hold/checkout/cancel, ba loại ghế, expiry, combo/tổng tiền cho N5; không chỉnh sửa frontend hoặc triển khai API check-in của N2.

#### Review chéo

<a name="w2-n3-ac29"></a>

- [ ] **W2-N3-AC29** — N3 hoàn thành review các PR của task ở mục **Chịu trách nhiệm review**, chỉ trong phạm vi được giao; lưu link PR, GitHub Review/nhận xét cụ thể và commit SHA đã xem, ghi kết luận cùng link phản hồi/issue nếu cần. Không bắt reviewer kiểm tra toàn bộ công việc owner.

<a name="w2-n4"></a>

## N4 · Payment, webhook receiver và frontend

- **Task ID:** `W2-N4`
- **Nhánh:** `feat/payment-notification`
- **Được review bởi:**
  - [N1 · W2-N1](tuan-2.md#w2-n1) — Payment webhook HMAC/service JWT/timestamp, bảo mật giao tiếp liên dịch vụ.
  - [N3 · W2-N3](tuan-2.md#w2-n3) — Payment/refund/outbox và frontend N4 về Booking price, state, cancel, Ticket contract.
  - [N5 · W2-N5](tuan-2.md#w2-n5) — frontend N4 về shared interface/lazy/router/theme/RTL/responsive/accessibility; mock Payment; Notification mock do N1.

- **Chịu trách nhiệm review:**
  - [W2-N1](tuan-2.md#w2-n1) — Notification REST authentication, service JWT/HMAC/API key và delivery contract; không test lại job nghiệp vụ.
  - [W2-N3](tuan-2.md#w2-n3) — callback Payment, refund/outbox vé, identity và event replay.
  - [W2-N5](tuan-2.md#w2-n5) — SeatMap→Checkout handoff, shared BookingContext, reducer, API client/router.

- **Giới hạn review:** Chỉ review đúng phạm vi được phân công trên PR, không phải kiểm tra lại toàn bộ task của owner.

- **Task tuần 2:** N4 làm Payment, webhook sender và **Core receiver transport** (HMAC raw body, service JWT/audience, retry), forward event hợp lệ cho Booking N3; đồng thời gen/sửa/tích hợp frontend Checkout/Payment/Bookings/Tickets theo feature N4. N4 viết seed Payment/Refund/webhook events/delivery, giao N2 tích hợp và review baseline DDL Payment.
- **Ranh giới FE/kiểm thử:** N4 trực tiếp gen/sửa, RTL/component test frontend feature mình sở hữu; tự chuẩn bị fixture, README, unit/API integration tests, E2E thuộc luồng được giao và tự cập nhật AC evidence/PR của module.
- **Bàn giao sớm:** N3 giao Booking/Ticket DTO/fixture N4/N5; N5 giao SeatMap/hold state và Booking Context, N4 giao exports frontend cho N5 router.

### File giao việc

- `services/payment/README.md`, README Payments/Refunds/Webhooks/Jobs
- `services/payment/src/modules/payments/{routes,service,repository}.js`
- `services/payment/src/modules/refunds/{routes,service}.js`
- `services/payment/src/modules/webhooks/service.js` — N4 sender/retry
- `services/api/src/modules/payment-events/{routes,transport}.js` — N4 Core receiver transport tại API path hiện có, forward sang Booking handler N3
- `services/payment/src/server.js`
- `packages/contracts/schemas/` Payment/Webhooks — N4; Notification — N1 tự sửa schema/route metadata; N5 sinh JSON bằng generator chung

- `packages/contracts/` schema Payment/webhook tests do N4; Notification tests do N1 làm
- `apps/web/src/features/{checkout,payment,bookings,tickets}/` và RTL/component tests thuộc N4; không sửa shared/router/API client/Booking Context/SeatMap của N5.

### API hoặc màn hình

- POST /internal/payments;
- POST /internal/payments/{paymentId}/simulations, /refunds;
- Mock Core webhook /internal/payment-events.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W2-N4](../ac-evidence.md#w2-n4-evidence)

> **Tuần 2:** Unit kiểm schema/logic/credential và trường hợp âm; API integration + DB test kiểm status, quyền, idempotency, transaction và lỗi. Một AC tương ứng một đầu ra, các assertion bên dưới vẫn là test case bắt buộc.

#### Contract và webhook

<a name="w2-n4-ac01"></a>

- [ ] **W2-N4-AC01** — **README Payment.** README Payment và mỗi module cập nhật lệnh test chạy được.

<a name="w2-n4-ac02"></a>

- [ ] **W2-N4-AC02** — **Worker tuần tự, retry tối đa 4 lượt và recovery.** Các ca nghiệm thu trong cùng đầu ra:
  - Sửa starter và kiểm thử worker/job: **1 lần đầu + tối đa 3 retry = 4 lượt tự động**; không vượt giới hạn DB-06 sau timeout/restart.
  - Một worker tuần tự mỗi queue, timeout hữu hạn; claim bằng transaction ngắn, không giữ connection/transaction qua REST/provider, không lease/fencing/advisory lock. Startup reset processing → pending trước listen/worker, giữ attempts/identity, process cũ đã dừng; test job hết số lượt không gửi thêm.

<a name="w2-n4-ac03"></a>

- [ ] **W2-N4-AC03** — **Payment event schema/identity/idempotency.** Các ca nghiệm thu trong cùng đầu ra:
  - Payment tạo đúng payload OpenAPI: eventId, attemptRef, paymentId, bookingRef, amountVnd, currency, occurredAt; refund có refundId/refundRef/reason.
  - Ngăn tạo bản ghi trùng cùng key, test success/fail/refund, gửi payload có eventId đúng.

<a name="w2-n4-ac04"></a>

- [ ] **W2-N4-AC04** — **Caller service JWT/API key/HMAC auth.** Các ca nghiệm thu trong cùng đầu ra:
  - API key, JWT service và HMAC trên timestamp + raw body đúng contract.
  - Caller nội bộ không hợp lệ bị từ chối theo service authentication contract.

#### Sender và retry

<a name="w2-n4-ac05"></a>

- [ ] **W2-N4-AC05** — **Payment Core mock 200/409 và delivery evidence.** Các ca nghiệm thu trong cùng đầu ra:
  - Core mock 200: delivery ghi sent.
  - Core mock 409 identity mismatch: ghi lỗi/cảnh báo, không delivered, không tự sửa amount/reference, không retry vô hạn.
  - Lưu assertion request nhận được, trạng thái delivery, số lần thử.

<a name="w2-n4-ac06"></a>

- [ ] **W2-N4-AC06** — **Payment timeout/5xx retry giữ eventId/refund identity.** Các ca nghiệm thu trong cùng đầu ra:
  - Core mock timeout/5xx: retry DB-06 giữ eventId, raw body, economic identity, ký timestamp mới; không tạo payment/refund mới.
  - Retry thử lại cùng event, tổng tiền và ID nhất quán.

<a name="w2-n4-ac07"></a>

- [ ] **W2-N4-AC07** — **Refund retry identity, duplicate/stale/restart.** Các ca nghiệm thu trong cùng đầu ra:
  - Refund tự động có fixture lỗi; lần đầu + tối đa 3 retry **giữ nguyên refundRef**, không tạo thêm refund, có assertion trạng thái và số lần thử. Hết retry refunds.status=failed, payment giữ succeeded, enqueue refund.failed cùng identity; restart/replay không mở lại refund, không reset counter, không có CLI/API retry vận hành.
  - Event fail hợp lệ, duplicate/stale và refund không tạo trùng, restart recovery.

#### Payment transport, schema và API tests

<a name="w2-n4-ac08"></a>

- [ ] **W2-N4-AC08** — **Raw-body HMAC/shared transport, event dedup.** Các ca nghiệm thu trong cùng đầu ra:
  - Shared serviceAuth/HMAC raw body, REST timeout, DB-06 retry recovery.
  - Webhook xác minh đúng body đã ký, chứng thực caller và dedup eventId.

<a name="w2-n4-ac09"></a>

- [ ] **W2-N4-AC09** — **Unit/schema/API integration signature/negative.** Signature/schema unit, API success/fail/refund Payment, key/payload trùng và sai. N4 viết seed Payment/Refund/webhook events/delivery, phối hợp N3 về ID/amount/state, giao N2 tích hợp; test fixture riêng không truy cập chéo schema runtime.

<a name="w2-n4-ac10"></a>

- [ ] **W2-N4-AC10** — **Shared Zod/metadata Payment/Webhooks.** N4 tự viết shared Zod/schema/route metadata Payment/Refunds/Webhooks và unit validation; N5 sở hữu generator/registry/Redocly/CI; N4 tự sửa lỗi schema nghiệp vụ.

#### Webhook adapter và review

<a name="w2-n4-ac11"></a>

- [ ] **W2-N4-AC11** — **Core receiver webhook transport adapter.** N4 triển khai **transport adapter** webhook receiver trong Core tại path API hiện có: service JWT/audience + API key theo contract, HMAC raw body/timestamp, schema/identity và xử lý lỗi/duplicate/timeout; chỉ chuyển event hợp lệ đến Booking handler N3. Không đổi endpoint/contract/kiến trúc.

#### Frontend Checkout/Payment/Bookings/Tickets — mock Tuần 2

N4 viết RTL/component tests, gen UI của mình và xuất route/component exports N5; N5 giữ API client/router/Booking Context/SeatMap. N3 review contract nghiệp vụ, không test lại toàn UI.

<a name="w2-n4-ac12"></a>

- [ ] **W2-N4-AC12** — **Checkout/Payment UI mock.** N4 trực tiếp gen/sửa `/checkout` (combo, contact, server total Guest/Customer), payment simulation & pending/processing/success/failed; dùng shared BookingContext/SeatMap N5 (`holdId`, `holdVersion`, TTL), không tự pricing/giữ ghế, 202 không tự coi success. Ca gốc: Với booking tổng 0, UI nhận confirmed/paymentRequired=false và bỏ qua màn payment. RTL/fixture mock validation/loading/409/free skip Payment/responsive.

<a name="w2-n4-ac13"></a>

- [ ] **W2-N4-AC13** — **Guest lookup/cancel UI mock.** N4 trực tiếp gen/sửa `/lookup` bookingCode, đơn/chi tiết/QR/cancel theo Core mock; không tự triển khai cancellation business. Ca gốc: UI hủy pending thành công, hiển thị kết quả và đồng bộ ghế đã nhả. RTL/fixture test 404/409/empty/loading/responsive.

<a name="w2-n4-ac14"></a>

- [ ] **W2-N4-AC14** — **Customer booking history/detail UI mock.** N4 gen `/me/bookings` và `/me/bookings/:bookingId`, list/detail/cancel Customer theo quyền, dùng N5 Auth/API client/router. Ca gốc: UI hủy booking free đủ điều kiện thành công, đồng bộ ghế đã nhả. RTL/fixture test 401/404/409/loading/empty/responsive.

<a name="w2-n4-ac15"></a>

- [ ] **W2-N4-AC15** — **Ticket QR/copy UI mock.** N4 gen Customer/Guest ticket UI từ Core, QR canonical, text 4-4 copy, không tự sinh credential/signature. Ca gốc: Trên UI vé/chi tiết đơn và tra cứu Guest/Customer **được phép xem** vé có booking `confirmed` và ticket `valid`, hiển thị **QR và chính `qrToken` dạng văn bản có thể sao chép** từ dữ liệu có sẵn; **không phát sinh credential mới**, không hiển thị token với vé `checked_in`/`void` hoặc người không có quyền. Kiểm mock/fixture Tuần 2, bảo vệ token khỏi log. Mã API canonical 8 ký tự; QR chứa đúng canonical, chữ hiển thị 4-4 và copy được. RTL test valid/confirmed, checked_in/void null, sai owner không lộ mã; responsive/empty/error.

#### Review chéo trên GitHub

<a name="w2-n4-ac16"></a>

- [ ] **W2-N4-AC16** — **Review chéo theo phạm vi được giao.** N4 hoàn thành review các PR của task ở mục **Chịu trách nhiệm review**, chỉ trong phạm vi được giao; lưu link PR, GitHub Review/nhận xét cụ thể và commit SHA đã xem, ghi kết luận cùng link phản hồi/issue nếu cần. Không bắt reviewer kiểm tra toàn bộ công việc owner.

<a name="w2-n5"></a>

## N5 · CI, môi trường test và khung E2E

- **Task ID:** `W2-N5`
- **Nhánh:** `chore/ci-and-e2e`
- **Được review bởi:**
  - [N4 · W2-N4](tuan-2.md#w2-n4) — SeatMap→Checkout interface, holdId/holdVersion/expiry/Booking Context.
  - [N1 · W2-N1](tuan-2.md#w2-n1) — UI Auth/Staff direct creation + login/refresh mock, OpenAPI generator/registry/Redocly/drift đối chiếu schema Auth và CI/secret. N1 đối chiếu build/origin và issue hiệu năng web, N4/N5 sửa theo feature/shared scope nếu trượt.
  - [N2 · W2-N2](tuan-2.md#w2-n2) — Supabase DB/seed/role trong Compose và mock Catalog/Operations.

- **Chịu trách nhiệm review:**
  - [W2-N1](tuan-2.md#w2-n1) — Notification schema/tooling/CI integration, env/health/smoke/deploy handoff và production build/evidence đo web; không kiểm thử lại Notification nghiệp vụ.
  - [W2-N4](tuan-2.md#w2-n4) — frontend N4 shared interface/router/RTL/responsive/a11y và mock integration; không review lại Payment/Notification nghiệp vụ.

- **Giới hạn review:** Chỉ review đúng phạm vi được phân công trên PR, không phải kiểm tra lại toàn bộ task của owner.

- **Task tuần 2:** N5 setup Supabase Free/env/secret, Compose, CI/CD, Playwright framework/shared helpers; **trực tiếp triển khai/duy trì OpenAPI generator, registry, Redocly lint và drift check** theo thiết kế Tuần 1, đồng thời gen/sửa frontend N5/shared; N4 gen/sửa feature Checkout/Payment/Bookings/Tickets và giao exports. N1–N4 tự viết shared Zod/route metadata/validation tests/fixture/README/API integration/evidence và tự sửa lỗi schema nghiệp vụ; N5 chỉ tích hợp công cụ/CI.
- **Màn hình gen UI Tuần 2 N5:** Auth/verify/reset/profile, Catalog, chọn rạp/suất, SeatMap/hold/PATCH/countdown, Admin/Operations/check-in mock và shared SPA. Checkout/Payment/Lookup/Bookings/Tickets thuộc N4.
- **Tiêu chí UI:** mỗi màn ghi route/component, thể hiện loading/error/empty/409/responsive; chạy mock/fixture theo contract, chưa nghiệm thu là API thật. Màn CRUD quản trị suất/rạp/phòng/giá, danh sách khán giả và dashboard doanh thu hoàn thiện trong Tuần 3; Tuần 2 có thể chuẩn bị skeleton UI quản trị nếu kịp, không bắt buộc.

### File giao việc

- `.github/workflows/verify.yml` — N5 triển khai generator/Redocly/drift check và tích hợp schema/test N1–N4; Lighthouse/CSR-SSR/bundle do N1 đo
- `packages/contracts/` generator/registry/scripts, Redocly config và `contracts/openapi.{core,payment,notification}.json` sinh tự động — N5 sở hữu công cụ/ba spec, N1–N4 sở hữu schemas theo module
- `docker-compose.yml`
- `README.md`
- `tests/e2e/` — Playwright framework/config/shared fixtures/helpers, smoke skeleton
- `apps/web/src/api/client.js`, `app/router.jsx`, shared components/hooks/context/reducer/design system và `features/{auth,catalog,profile,seatmap,admin,operations}/` — N5; N4 chỉ giao exports, không sửa shared code.

### API hoặc màn hình

- Kiểm tra ba /health và schema/seed;
- dựng Playwright shared framework/fixtures/smoke; N1 viết Auth, N2 Admin/Operations, **N4 viết Customer+Guest E2E**, N5 chỉ tích hợp runner/CI và tổng hợp evidence.
- Kiểm tra SPA do AI sinh gọi mock và Core ở các trang đã có.

### Nghiệm thu trước khi duyệt PR

[Bảng minh chứng và kết quả W2-N5](../ac-evidence.md#w2-n5-evidence)

#### Theo dõi tiến độ và evidence

<a name="w2-n5-ac01"></a>

- [ ] **W2-N5-AC01** — N5 **theo dõi tiến độ và evidence Tuần 2** ngay trong `ac-evidence.md`/`requirement-traceability.md`: link Task/AC, PR/SHA/CI, fixture/mock/API/DB/perf test từ owner N1–N4, trạng thái và issue/blocker; không lập bảng tiến độ khác hoặc làm lại test module.

#### Mock, cấu hình và secret

> Phạm vi / lưu ý: Không coi mock là bằng chứng nghiệp vụ.

<a name="w2-n5-ac02"></a>

- [ ] **W2-N5-AC02** — OpenAPI mock/fixture Tuần 2 kiểm PATCH/CORS/preflight, request/response/examples; UUID đúng schema và **nhất quán giữa các response liên quan**, có smoke assertion. Mock không chứng minh API thật.

<a name="w2-n5-ac03"></a>

- [ ] **W2-N5-AC03** — N5 quản lý env/secret Supabase, Compose, CI/cloud; kiểm tra ba placeholder Core do N1 bổ sung theo W2-N1-AC15 trong `.env.example`, config, log, **frontend build không lộ key/token/password thật**; mail sandbox/inbox demo không mở công khai. N1–N4 tự kiểm secret/validation nghiệp vụ của module mình.

#### OpenAPI tooling và CI

<a name="w2-n5-ac04"></a>

- [ ] **W2-N5-AC04** — N5 thiết lập **CI đầy đủ** từ clone sạch: `npm ci`, backend unit/API integration trên DB test, frontend build/RTL, Playwright smoke, script API perf N2, HMAC/outbox/webhook tests owner, OpenAPI generator/Redocly lint/drift N5 và Zod schema/validation tests N1–N4, npm audit/secret check; fail nonzero cho lỗi lint/test/build/spec drift, có log ca fail, artifacts, cách chạy lại. N5 sửa pipeline/tooling; owner sửa schema/logic module.

<a name="w2-n5-ac05"></a>

- [ ] **W2-N5-AC05** — N5 **triển khai/duy trì bộ OpenAPI tooling** tại `packages/contracts/`: generator và registry dùng chung nhận Zod schema + route metadata do N1–N4 cung cấp; lệnh tái lập sinh **đủ 3 spec OpenAPI 3.1 JSON** cho Swagger/mock; cấu hình **Redocly lint + drift check** so sánh file sinh với file commit, exit code nonzero khi lệch/sai và có minh chứng chạy pass/fail. N5 tích hợp vào CI/CD; **N1–N4 tự viết/sửa schema, route metadata và validation unit tests theo module, N5 không viết thay**. OpenAPI generator/Redocly/drift cập nhật qrToken canonical và 422/404/409/429. Spec và mock phải tách check-in request raw 8–64 ký tự khỏi Ticket response/Notification canonical 8 ký tự, có ví dụ input lowercase/dash/whitespace và lỗi 422.

#### Stack FE và test framework

<a name="w2-n5-ac06"></a>

- [ ] **W2-N5-AC06** — Tailwind4/shadcn, Query5, RHF/resolver/Zod4, Recharts, nâng React Router 8.x (lockfile, Node/React tương thích, smoke Data Router), lazy route, provider/reducer skeleton.

<a name="w2-n5-ac07"></a>

- [ ] **W2-N5-AC07** — Form/query/UI mẫu.

<a name="w2-n5-ac08"></a>

- [ ] **W2-N5-AC08** — N5 dựng Playwright config/runner/shared helpers, Compose/DB test và CI orchestration; N1/N2/N4 viết E2E theo luồng (N4 cả Customer/Guest), N1–N4 tự viết unit/API integration/fixtures; N5 RTL shared/feature N5, N4 RTL frontend feature N4, N5 chỉ tích hợp runner/CI.

#### Compose và vận hành

<a name="w2-n5-ac09"></a>

- [ ] **W2-N5-AC09** — N5 dựng **Dockerfile/Compose full stack** (SPA + Core, Payment, Notification Express + PostgreSQL) từ clone sạch; tự migrate/seed với N2, ba health 200 và smoke API, **test DB tách DB demo/cloud**, không ghi dữ liệu thật; lưu lệnh/log để chạy lại. N2 tự test schema/role; N1 chịu Core HTTP middleware; N5 chỉ điều phối Compose. N5 dùng baseline đích N2 viết, chạy runner/seed entrypoint chung local/CI/Supabase demo; không nạp starter cũ hay seed trước migration. N2 xác minh schema; N5 không viết thay DDL/seed nghiệp vụ. Core chạy một HTTP process/instance cho Map rate limiter N1, không cluster.

#### Mốc UI T2 (mock/fixture)

> Phạm vi / lưu ý: Admin tạo Staff/Manager có password và login trực tiếp, không activation hoặc check-in thật ở T2. Cùng component chuyển sang Core thật tại W3-N5.

<a name="w2-n5-ac10"></a>

- [ ] **W2-N5-AC10** — Form Admin tạo Staff/Manager với password ban đầu bắt buộc, email/fullName/role/cinemaId, validation/422/409/loading trên mock/fixture, không log/hiển thị password.

<a name="w2-n5-ac11"></a>

- [ ] **W2-N5-AC11** — **Mock luồng đăng nhập Staff/Manager vừa được Admin tạo.** N5 mô phỏng Admin tạo Staff/Manager bằng password → logout → login trực tiếp → điều hướng Staff/Manager theo role/cinema scope, lỗi locked/invalid credentials; không route/email kích hoạt. Dùng lại form W2-N5-AC10, không viết lại RTL validation của form tạo. N5 dựng mock form tự đổi mật khẩu cho mọi role active (menu tài khoản dùng chung, không giới hạn Customer) và Admin reset Staff/Manager; input masked, validation UTF-8, 401 INVALID_CREDENTIALS hiển thị lỗi form không auto-refresh, 403/404/422/429, self clear session/login lại, Admin giữ phiên; RTL/mock hai endpoint.

<a name="w2-n5-ac12"></a>

- [ ] **W2-N5-AC12** — N5 dựng **biểu mẫu soát vé cho Staff/Manager/Admin** nhận `qrToken` bằng **nhập hoặc dán văn bản**; với OpenAPI mock/fixture Tuần 2, submit đúng `POST /api/v1/ticket-check-ins` và body `{ qrToken }`, render trạng thái hợp lệ/lỗi (gồm 404/409), validation/loading/error theo mock. Lưu test/screenshot có nhãn **mock**, không tạo credential mới hoặc coi mock là API thật. Chỉ form nhập/dán, mã 4-4, validation canonical, copy/loading/success/error 422/404/409/429; không camera/scanner/fake camera. Mock form thử nhập/dán canonical, lowercase, dấu gạch và whitespace; giữ validation, loading, 422/404/409/429.

<a name="w2-n5-ac13"></a>

- [ ] **W2-N5-AC13** — Kiểm mock/fixture UI thuộc N5 (Auth/SeatMap/Catalog/Admin/Operations) validation/loading/empty/error/409; N4 tự test Checkout/Payment/Bookings/Tickets, không lặp suite.


#### SeatMap và tương tác giao diện

<a name="w2-n5-ac14"></a>

- [ ] **W2-N5-AC14** — Giữ ghế lỗi 409 phản hồi được.





<a name="w2-n5-ac15"></a>

- [ ] **W2-N5-AC15** — SeatMap polling 3 giây khi chọn ghế, dừng timer/polling khi rời màn, có test cleanup.

<a name="w2-n5-ac16"></a>

- [ ] **W2-N5-AC16** — UI không cho chọn quá 8 vị trí ghế trong một hold.

<a name="w2-n5-ac17"></a>

- [ ] **W2-N5-AC17** — UI phản ánh lỗi ghế lẻ mới giữa segment; không chặn ghế sát mép vì quy tắc ghế lẻ.

<a name="w2-n5-ac18"></a>

- [ ] **W2-N5-AC18** — Đổi ghế atomic thành công không reset countdown TTL.

<a name="w2-n5-ac19"></a>

- [ ] **W2-N5-AC19** — Lỗi đổi giữ nguyên lựa chọn cũ đã được server xác nhận.

#### Review chéo trên GitHub

<a name="w2-n5-ac20"></a>

- [ ] **W2-N5-AC20** — N5 hoàn thành review các PR của task ở mục **Chịu trách nhiệm review**, chỉ trong phạm vi được giao; lưu link PR, GitHub Review/nhận xét cụ thể và commit SHA đã xem, ghi kết luận cùng link phản hồi/issue nếu cần. Không bắt reviewer kiểm tra toàn bộ công việc owner.

## Điều kiện chốt tuần

- Project Supabase Free được tạo, schema/role và migration/seed chạy lại được, DB test tách biệt.
- Auth/Users, catalog/showtimes, hold/booking/QR, Payment/Notification hoạt động trên DB test, gateway/email mock và fixture phù hợp contract.
- N4 bàn giao route exports Checkout/Payment/Booking/Ticket mock (QR copy), N5 bàn giao shared SPA/SeatMap/Auth/Admin/Operations và form nhập/dán mã check-in, tích hợp exports N4; xử lý loading/error/404/409 bằng mock/fixture.
- CI/test/build chạy từ clone sạch; mock chưa thay thế kiểm thử API thật.
- AC và minh chứng cập nhật theo PR


### Ranh giới triển khai mã vé mới (không mở thêm scope)

- **N1** sở hữu Auth/Users, Core credential/Ticket HMAC helper `services/api/src/modules/credentials/crypto.js`, config validation, Core middleware/rate limit **và toàn bộ Notification Service** Tuần 2–3 (REST/schema/templates/delivery/retry/tests/deploy handoff); đo web và review N2/N3/N4/N5 đúng phạm vi. Trong riêng nghiệp vụ mã vé, N1 cung cấp helper cho N3 phát hành và N2 check-in.
- **N2** sở hữu baseline DDL theo Database Contract, migration runner phối hợp N5, seed entrypoint và seed Catalog/Showtimes/Pricing; N1/N3/N4 viết seed module, N5 thực thi môi trường. N2 sở hữu `operations/` check-in API/SQL và review N3 locking.
- **N3** sở hữu `booking/`, `tickets/` issuance/lookup/collision public-code và immutable Booking/Ticket Core outbox, không sửa Operations; review N2 transaction, N1 ticket payload/Notification dedup-retry interface và N4 Payment event/refund contract.
- **N4** sở hữu Payment Service và webhook sender/Core receiver transport/retry, E2E Customer/Guest và frontend `checkout/payment/lookup/bookings/tickets`, không sửa shared/SeatMap hoặc nhận Core key.
- **N5** sở hữu shared SPA/router/API client/Context/reducer/theme, feature `catalog/auth/profile/seatmap/admin/operations`, tooling/CI/env/cloud, duy nhất deploy. N4/N5 gen/sửa frontend đúng feature; N1–N3 không sửa.

**Soát vé:** chỉ dùng `POST /api/v1/ticket-check-ins` nhập/dán mã; không camera permission/stream/scanner/fallback/fake-camera/fixture hay test thiết bị. Giữ nguyên toàn bộ nghiệp vụ và transaction/locking khác.
