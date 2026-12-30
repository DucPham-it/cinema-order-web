# Kiến trúc nền tảng & Front-end (Tuần 1 · N5)

Tài liệu tóm tắt kiến trúc hệ thống, thiết kế Front-end, kế hoạch nền tảng Tuần 2 và các yêu cầu cốt lõi dành cho nhóm ([`W1-N5-AC01`](../notes/task-briefs/tuan-1.md#w1-n5-ac01), [`AC06`](../notes/task-briefs/tuan-1.md#w1-n5-ac06), [`AC18`](../notes/task-briefs/tuan-1.md#w1-n5-ac18), [`AC19`](../notes/task-briefs/tuan-1.md#w1-n5-ac19), [`AC22`](../notes/task-briefs/tuan-1.md#w1-n5-ac22)).

---

## 1. Kiến trúc SOA & Stack công nghệ (`TECH-01..11`)

```mermaid
flowchart LR
  User["Trình duyệt (Mobile / Desktop)"] --> Web["React SPA (Vite · Vercel)"]
  Web -->|"/api/v1 & /benchmark/ssr"| Core["Core API :3000 (Express 5)"]
  Core -->|"API Key + Ed25519 JWT"| Pay["Payment Service :3001"]
  Pay -->|"Webhook HMAC + timestamp"| Core
  Core -->|"API Key + Ed25519 JWT"| Notif["Notification Service :3002"]
  Core --> DbCore[("PostgreSQL 17 · cinema_core")]
  Pay --> DbPay[("PostgreSQL 17 · cinema_payment")]
  Notif --> DbNotif[("PostgreSQL 17 · cinema_notification")]
  Notif -->|"SMTP / Resend HTTPS"| Mail["Hộp thư người dùng"]
```

- **Cô lập dữ liệu (SOA):** 1 database PostgreSQL 17 chia **3 schema riêng**, 3 role runtime riêng không join chéo giữa các dịch vụ. Mọi giao tiếp liên dịch vụ đi qua REST xác thực.
- **Stack bắt buộc (`TECH-01..11`):**
  - **Front-end:** React 19 (`19.3.1`), Vite 7, JavaScript ES2023, React Router 8 Data Router (`8.5.3`), TanStack Query 5, Tailwind CSS 4 + shadcn/ui, `react-hook-form` + `zod` 4, `Context` + `useReducer`, Recharts.
  - **Back-end & DB:** Node.js `>= 22 LTS` (ES Module), Express 5 (MVC: `routes → service → repository`), PostgreSQL 17 + Knex 3, `zod` 4 dùng chung + `zod-to-openapi` + Swagger UI + Redocly CLI, `bcrypt`, `jose`, `cookie-parser`, `helmet`, `cors`, `express-rate-limit`.
  - **Kiểm thử & Hạ tầng:** Vitest, Supertest, React Testing Library, Playwright, Docker Compose, Vercel + Render + Supabase.

---

## 2. Kiến trúc Front-end (`W1-N5-AC18`, `REP-04`)

### 2.1. Cây Route (Data Router & Lazy Loading)

- **Public & Guest:**
  - `/` (Danh sách phim, tìm kiếm autocomplete) · `/movies/:movieId` (Chi tiết, trailer, lọc suất)
  - `/schedule` (lịch chiếu), `/cinema` (rạp), `/cinemas` chuyển đến `/cinema` và giữ query string.
  - `/book` và `/book/:movieId` (đặt nhanh). [QuickBook](../../apps/web/src/features/catalog/quick-book.jsx) chuyển đến sơ đồ ghế theo suất đã chọn.
  - Hai trang benchmark nằm ngoài cây route SPA. Vite phục vụ `/benchmark/csr/movies/:movieId` và Core render HTML cho `/benchmark/ssr/movies/:movieId`.
  - `/showtimes/:showtimeId/seats` (Chọn ghế & giữ ghế) · `/checkout` (Combo, thông tin, thanh toán giả lập)
  - `/lookup` (Tra cứu & hủy vé bằng mã đặt chỗ) · `/login`, `/register`, `/verify-email`, `/resend-verification`, `/forgot-password`, `/reset-password`
- **Tài khoản:** `/profile` và `/account/password`. Customer xem vé qua `/me/bookings` và `/me/bookings/:bookingId` của N4.
- **Staff, Manager, Admin:** `/operations/check-in` (nhập/dán mã vé), `/operations/showtimes` (lịch và khán giả). Chỉ Manager và Admin quản lý suất.
- **Manager và Admin:** `/operations/reports` (doanh thu, lấp đầy) và `/operations/bookings` (lọc, xem đơn). Core giới hạn Manager theo rạp.
- **Admin:** `/admin/catalog`, `/admin/users`, `/admin/users/new`, `/admin/users/password`. Hủy hỗ trợ nằm trong chi tiết đơn vận hành.

#### Các thành phần vận hành và luồng dữ liệu tuần 3

```mermaid
flowchart TD
  Router["Router / RequireSession"] --> Check["CheckInPage"]
  Router --> Work["Workspace / Outlet"]
  Work --> Show["Showtimes"]
  Work --> MA["Manager, Admin"]
  Work --> Catalog["Admin / CatalogAdmin"]
  Work --> Users["Admin / AdminUsers"]
  Router --> Create["Admin / StaffCreatePage"]
  Router --> Password["Admin / StaffPasswordPage"]
  Report --> Chart["SalesChart tải riêng khi có dữ liệu"]
  Report --> Query
  Users --> Query
  Catalog --> Query
  MA --> Report["SalesReport / bảng số liệu"]
  MA --> List["OperationsBookings / BookingList"]
  List --> Detail["Details"]
  List --> Query["TanStack Query"]
  Detail --> Query
  Detail -->|"Admin xác nhận lý do"| Cancel["POST cancellations"]
  Cancel -->|"200 / 202 / 409"| Refresh["Tải lại danh sách và chi tiết"]
  Refresh --> Query
  Query --> Client["API client / Core"]
  Cancel --> Client
```

Router tải từng màn theo nhu cầu. Workspace tạo lại cây con khi tài khoản, vai trò, rạp hoặc phiên đổi. Khóa truy vấn gồm phạm vi phiên, đường dẫn và tham số. Trang và bộ lọc đơn nằm trong component. Lý do hủy chỉ nằm trong form trước khi gửi. Khi kết quả chưa rõ, người dùng kiểm tra lại bằng GET. Core quyết định quyền, chính sách hủy và hoàn tiền. UI vận hành không hiển thị mã tra cứu hay QR.

> **Ghi chú:** N4 giao route/component exports cho N5 đăng ký lazy route Guest/Customer. N5 giữ router/build, N1 đo initial gzip <=250 KB và chuyển issue tối ưu đúng chunk owner.

### 2.2. Luồng Flux đặt vé & Nơi lưu từng loại State

```mermaid
flowchart LR
  UI["SeatMap N5 / Checkout N4"] -->|"dispatch action"| Red["bookingReducer (useReducer)"]
  Red -->|"hold hoặc yêu cầu đổi ghế đang đối soát"| Ctx["BookingContext"]
  UI -->|"POST/PATCH hold & polling 3s"| API["Core API"]
  API -->|"cập nhật ghế đã bán/giữ"| TQ["TanStack Query Cache"]
  TQ -->|"trạng thái kho ghế mới nhất"| UI
```

- **Quy tắc đồng bộ & giữ ghế:**
  - **Polling 3 giây:** Hook/shared lifecycle do N5 cung cấp cho SeatMap/Checkout N4 tiêu thụ, cleanup khi rời màn/mất focus, không nhân đôi polling.
  - **Đổi ghế không reset TTL:** SeatMap N5 giữ `PATCH /holds/{holdId}`; Checkout N4 dùng holdId/holdVersion/expiresAt shared, muốn đổi ghế điều hướng SeatMap, không gia hạn TTL.

| Loại State | Công cụ lưu | Ví dụ dữ liệu |
|---|---|---|
| **Server state** | TanStack Query 5 | Danh sách phim, lịch chiếu, trạng thái kho ghế (`refetchInterval: 3000`), lịch sử đơn, báo cáo |
| **URL state** | React Router (`searchParams`) | Từ khóa tìm kiếm `q`, trang `page`, bộ lọc rạp/ngày/format/khung giờ |
| **Flow / Auth state** | Context + `useReducer` | SessionContext giữ user, API client giữ access token trong RAM. BookingContext giữ hold hoặc change |
| **Local UI state** | `useState` / `react-hook-form` | Số lượng combo ở Checkout, bộ lọc đơn, lý do hủy, dữ liệu input & lỗi validation form |

---

### 2.3. Owner frontend, handoff và review Tuần 2–3

**Quy ước frontend Tuần 2–3:** N4 và N5 cùng gen/chỉnh sửa/tích hợp/kiểm thử frontend bằng AI theo feature trong **một React SPA**. N4 sở hữu `/checkout`, payment simulation/pending/processing/success/failed, `/lookup`, `/me/bookings`, `/me/bookings/:bookingId`, vé QR & mã chữ 4-4/copy, hủy Guest/Customer, RTL và E2E Customer/Guest; mock Tuần 2, API thật Tuần 3. N5 sở hữu React Router/route registry, API client, Auth Context, Booking Context/reducer, TanStack Query, theme/design system/shared components/hooks, Catalog/Auth/Profile/SeatMap/Admin/Operations, CI/Compose/Supabase/OpenAPI tooling và duy nhất deploy. N1–N3 không sửa frontend. N3 bàn giao contract/fixture và review state/pricing/cancellation/QR của N4. N5 bàn giao holdId/holdVersion/expiresAt, SeatMap/shared interface; N4 chỉ tiêu thụ và xuất route/component exports cho N5 mount; không nhân đôi client/context, không sửa chung file, không tạo logic hold/pricing/cancel/refund/QR. N1 tiếp tục đo web performance, N4 sửa chunk/component N4, N5 sửa shared/build/feature N5 và N1 đo lại. Các thư mục feature mới chỉ là định hướng khi triển khai, không refactor trong commit tài liệu. N5 sở hữu form tự đổi mật khẩu cho mọi User active trong menu tài khoản dùng chung và Admin reset Staff/Manager; self clear phiên/login lại, Admin giữ phiên, không auto-refresh khi INVALID_CREDENTIALS.

**Review hai chiều:** N5 review frontend N4 về router/shared API, lazy loading, design system, RTL/responsive/a11y; N3 review Booking/Ticket pricing/state/cancellation/refund; N4 review SeatMap→Checkout handoff N5; không review lại toàn bộ suite owner.

## 3. Thiết kế Nền tảng cho Tuần 2 (`W1-N5-AC06`, `AC19`)

### 3.1. Shared Zod & Sinh OpenAPI (`packages/contracts`)

**Owner triển khai Tuần 2–3:** N1 phụ trách Auth/Users, Core credential HMAC khóa cố định, HTTP middleware/rate limit, Auth outbox, toàn bộ Notification Service (API `POST /internal/notifications`, ba email template, schema/Zod, repository/job/delivery, dedup theo ID Core outbox ổn định/metadata không nhạy cảm, retry/recovery, unit/API tests và email demo), đồng thời đo Lighthouse/CSR-SSR/bundle trên production build N5. N2 phụ trách DB migration/seed/role, Operations/check-in và API performance; N3 phụ trách Booking/Ticket issuance/lookup/cancel/refund business và immutable Booking/Ticket outbox, giao payload/fixture vé N1; N4 phụ trách Payment Service, Core webhook transport/retry Payment, frontend Checkout/Payment/Lookup/Bookings/Tickets và E2E Customer/Guest. N5 phụ trách generator/registry/Redocly/drift/CI, Supabase/env/Compose/Playwright runner, shared SPA/router/API client/Context/reducer và frontend Catalog/Auth/Profile/SeatMap/Admin/Operations, **duy nhất** cấu hình secret và deploy ba backend Render cùng SPA Vercel. N4/N5 cùng gen/chỉnh sửa frontend theo feature; N1–N3 không sửa frontend. N1–N4 tự sửa schema/metadata/validation tests của module, N5 chỉ tích hợp tooling; N4 tối ưu feature N4, N5 tối ưu shared/build/feature N5 và giao build để N1 đo lại. Notification chỉ nhận REST xác thực, không truy cập Core DB hay giữ Core secrets; Core outbox retry vẫn thuộc producer. Không thay đổi kiến trúc hoặc API contract.

- **Cấu trúc và quyền sửa:** `packages/contracts/` chứa `schemas/` (**N1–N4 sở hữu schema theo module**), `registry/` (**N5 sở hữu registry chung nhận route metadata của N1–N4**) và `scripts/generate-openapi.mjs` (**N5**). N5 quản lý Redocly config và ba JSON sinh; N1–N4 tự viết path/status/examples/validation tests của module, không sửa công cụ chung.
- **Quy trình CI chống lệch (drift) — N5 sở hữu:**
  1. Chạy script sinh 3 file `contracts/openapi.{core,payment,notification}.json`.
  2. Chạy `redocly lint` kiểm tra chuẩn OpenAPI 3.1.
  3. N5 tích hợp `.github/workflows/verify.yml`: chạy sinh lại và `git diff --exit-code contracts/`; code/schema/route metadata lệch spec thì fail. N5 sửa lỗi công cụ/CI; **owner N1–N4 tự sửa schema nghiệp vụ**. Generator/registry/Redocly/drift có chung một AC nghiệm thu.

### 3.2. Giao diện HMAC khóa cố định & Outbox AES-256-GCM
Core sở hữu module `services/api/src/modules/credentials/crypto.js` (theo [Database Contract §3.2](database-contract.md)):
- **Ba nhóm khóa Core tách biệt:** khóa HMAC cố định Hold/Booking, khóa AES-256-GCM cố định riêng cho email-action outbox, và TICKET_SECRET riêng Core cho ticket; không còn QR lookup key.
  - `CORE_CREDENTIAL_KEY`: khóa HMAC ngẫu nhiên base64 decode đúng 32 byte, Core-only, cố định qua restart/deploy, chỉ cho Hold/Booking (43 ký tự base64url; SHA-256 hash trong DB). Validate startup/fail closed.
  - `TICKET_SECRET`: khóa Core-only base64 decode >=32 byte, startup validate/fail closed, giữ ổn định restart/deploy, không auto rotate; đổi secret làm vé cũ không hợp lệ; không chia sẻ Payment/Notification/frontend.
  - `CORE_OUTBOX_KEY`: khóa ngẫu nhiên base64 decode đúng 32 byte, Core-only, độc lập với các khóa khác; startup validate/fail closed, giữ ổn định khi còn job cần retry. Mã hóa AES-256-GCM cho `actionUrl` trong `outbox_events`, không keyring/version/auto rotation.
- **Interface hàm chính:**
  - `issueCredential("hold"|"booking", id)` dùng purpose/UUID với khóa cố định, trả `{ token, tokenHash }` (SHA-256 hash). Ticket dùng helper N1: `issueTicketPublicCode()` với 5 lần `crypto.randomInt(27)` (không Math.random), `deriveTicketQrToken(publicCode)` với HMAC-SHA256 bằng TICKET_SECRET, toàn digest unsigned modulo 27³ rồi 3 ký tự base27 MSB-first theo alphabet `ABCDEFGHJKMNPQRTUVWXY346789`, và `verifyTicketSignature(publicCode,signature)` dùng timingSafeEqual. N3 issuance và seed Ticket cùng helper; N2 tích hợp seed. Collision UNIQUE public code tối đa 10 lần thử tổng cộng; hết rollback.
  - `verifyCredential(...)` giữ cho Hold/Booking. Ticket lookup 5 ký tự public bằng `tickets.ticket_public_code` UNIQUE, verify 3 ký tự HMAC timing-safe; sai public/signature/scope cùng 404.
  - `normalizeQrTokenInput(raw)`: raw 8–64 ký tự, uppercase rồi xóa `-`/whitespace, validate `^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$` (422). Rate limit N1: 5 lỗi 422/404 trong 5 phút/account, request sau 429; success không reset, 409 không đếm, atomic chống race, giữ thêm IP limit. N1 dùng in-memory Map trong Core một HTTP process/instance (không cluster), key JWT.sub đã xác thực của Staff/Manager/Admin; cửa sổ cố định 5 phút bắt đầu từ lỗi 422/404 đầu tiên. Sau auth/role và IP limiter, tuần tự hóa toàn bộ check-in cùng account bằng mutex/queue, từ kiểm ngưỡng trước validate qrToken đến lookup/scope/transaction và cập nhật counter trước response; release trong finally. Sau 5 lỗi, mọi request tiếp theo 429 đến hết cửa sổ; success/409 không reset hay tăng đếm, lỗi khác không tính. Dọn entry/lock hết hạn khi không còn request đang chạy/chờ, không evict entry còn bị giới hạn. Giữ IP limiter; không Redis/bảng DB; 429 không mutate booking/ticket/check-in. Counter mất khi restart/redeploy, không chia sẻ giữa process/instance; giới hạn chấp nhận trong đồ án. N5 giữ một Core process/instance; nếu scale phải đổi sang shared atomic store trước.
  - `encryptOutboxAction(outboxId, template, actionUrl)` / `decryptOutboxAction(outboxId, template, envelope)` dùng CORE_OUTBOX_KEY, envelope `{iv,ciphertext,tag}` base64, IV ngẫu nhiên 12 byte mới mỗi lần mã hóa, tag 16 byte và AAD `cinema:email-action:v1:<outboxId>:<template>`; xác minh tag/AAD, lỗi fail closed.

### 3.3. Knex Migration, Seed đích & Nâng cấp Stack
- **Knex 3 theo service:** N2 viết baseline DDL hoàn chỉnh cả ba schema theo Database Contract ngày 1–2 Tuần 2 (N1/N3/N4 review module); N2/N5 phối hợp thư mục migration và bảng theo dõi riêng. Chỉ mark baseline khi DB đạt schema đích, không mark nhầm starter. DB đã có dữ liệu cần migration nâng cấp, không chạy đè; hỗ trợ down để kiểm rollback migration mới trên DB test.
- **Seed đích (idempotent):** N1 viết seed Auth/Users (Admin/Customer/Staff/Manager, email token/session nếu cần) và Notification jobs; N2 viết seed Catalog/Showtimes/Pricing (rạp/phòng/ghế/thể loại/phim/suất/giá/combo) và fixture benchmark; N3 viết seed Hold/Booking/Tickets, kho ghế, check-in state và Booking/Ticket outbox; N4 viết seed Payment/Refund/webhook events/delivery. N2 quản lý entrypoint seed chung, thứ tự phụ thuộc, ID/FK, tính nhất quán và idempotency; không viết thay seed nghiệp vụ. N5 chạy seed trên local/CI/demo Supabase. Seed module bàn giao qua file/đoạn script riêng; N2 duy nhất sửa entrypoint. Credential fixture dùng helper N1 và khóa test/demo từ env, không hardcode secret. N3 chỉ lưu ticket_public_code 5 ký tự UNIQUE. N5 chạy seed sau baseline đích, không nạp seed starter cũ.
- **React Router 8.x & CI/Test:** Đã nâng `react-router` lên `8.5.3` (yêu cầu Node `>= 22.22.0`, React `>= 19.2.7` — khớp `19.3.1` hiện có); ở Tuần 2 tiếp tục bổ sung lazy route, cài stack FE còn lại và mở rộng `.github/workflows/verify.yml` thêm `Vitest`, `Supertest`, `RTL`, `Playwright`, `Redocly`, `npm audit`.

---

## 4. Tóm tắt FR / BR & Đầu mối chốt với nhóm (`W1-N5-AC01`, `AC21`, `AC22`)

| Vai trò | User Story & Chức năng chính (FR) | Quy tắc nghiệp vụ cốt lõi (BR) |
|---|---|---|
| **Guest** | Tìm phim (autocomplete), xem sơ đồ ghế, chọn combo, thanh toán giả lập, nhận vé QR, tra cứu & hủy bằng mã | Giữ tối đa 8 ghế trong 5 phút; không tạo ghế lẻ giữa hàng; đơn 0đ bỏ qua Payment; hủy confirmed trước giờ chiếu `>= 120` phút |
| **Customer** | Đăng ký, xác thực email, đăng nhập, sửa hồ sơ, đặt vé tự điền thông tin, xem lịch sử & hủy đơn | Access token 15 phút (RAM), Refresh token 7 ngày (cookie `HttpOnly` xoay vòng); chỉ xem/hủy đơn của chính mình |
| **Staff** | Chọn suất của rạp mình, xem danh sách khán giả, soát vé bằng nhập/dán `qrToken` có sẵn trên vé điện tử QR | Chỉ thao tác đúng `cinema_id`; cửa sổ check-in `starts_at ± 30 phút` và `< ends_at`; mỗi vé chỉ soát 1 lần |
| **Manager** | Quyền của Staff + tạo/sửa suất `draft`, mở bán `on_sale`, chuyển `started`/`completed`, xem báo cáo rạp | Không xếp trùng phòng (kể cả **15 phút dọn phòng**); không hủy suất đã `on_sale`; báo cáo giới hạn trong rạp mình |
| **Admin** | Toàn quyền cấu hình rạp, phòng/sơ đồ ghế, thể loại, phim, giá, combo, nhân sự, hỗ trợ hủy đơn & thống kê | Không xóa dữ liệu đã phát sinh giao dịch; Admin tạo Staff/Manager trực tiếp bằng password ban đầu bcrypt, tài khoản active ngay; bảo vệ Admin hoạt động cuối cùng |

**4 điểm cần N1–N4 cùng xác nhận để đóng Tuần 1:**
1. Chốt phương pháp & URL đo hiệu năng trong [Runbook hiệu năng](../runbooks/performance.md) (N2/N3/N4).
2. Chốt ranh giới SOA và hợp đồng event giữa Core – Payment – Notification (N4).
3. Chốt dữ liệu suất `on_sale` & fixture mẫu từ DB seed dùng chung (N2/N3).
4. Rà lại phân công 3 tuần và lịch mở PR đầu tiên theo dependency của từng thành viên (N1–N4).

## Tích hợp tuần 3 · Phiên và trạng thái giữ ghế

```mermaid
flowchart TD
  Session[AppProviders] --> Guard[RequireSession]
  Guard -->|Staff, Manager, Admin| Workspace
  Guard -->|Staff, Manager, Admin| CheckInPage
  Workspace --> Showtimes
  Workspace -->|Admin hoặc Manager| Restricted["RequireSession"]
  Workspace -->|Admin| AdminOnly["CatalogAdmin / AdminUsers"]
  Restricted -->|/operations/reports| SalesReport
  Restricted -->|/operations/bookings| OperationsBookings
  SalesReport --> Query[Query theo user, role, rạp và phiên]
  OperationsBookings --> Query
  SeatMap -->|confirmed| Hold[Booking Context]
  Hold -->|changingSeats| Pending[Chờ xác nhận PATCH]
  Pending -->|confirmed| Hold
  Hold -->|hold đã xác nhận| Checkout[Checkout N4 giữ số lượng combo]
  Checkout -->|booked| Empty[Không còn hold]
  Hold -->|expired hoặc clear| Empty
  Pending -->|expired hoặc clear| Empty
  Session -->|logout| Empty
  Session -->|logoutRedirect| Home["CinemaShell về /"]
  Session -->|logout| Cache["Xóa Query cache và phiên giao diện"]
```

[AppProviders](../../apps/web/src/app/providers.jsx) giữ một Map trong RAM theo `showtimeId`. `showtimeBookingsReducer` gọi `bookingReducer` cho từng suất, xóa mục khi không còn hold hoặc yêu cầu đổi ghế, và xóa toàn bộ Map khi nhận `clear`. [CinemaShell](../../apps/web/src/app/cinema-shell.jsx) quản lý menu tài khoản và lựa chọn giao diện. `starlight-theme` lưu tùy chọn sáng/tối trong localStorage. Khi đăng xuất từ menu, SPA về trang chủ. Truy cập lại trang được bảo vệ sau đăng xuất sẽ chuyển tới `/login`.

Khi đổi ghế chưa có phản hồi, Checkout không nhận phiên bản hold chưa xác minh. Reducer đối chiếu đối tượng hold trước khi áp dụng sự kiện hết hạn hoặc đặt vé. Logout xóa dữ liệu truy vấn riêng tư và trạng thái giữ ghế ngay khi người dùng yêu cầu. Core quyết định phạm vi rạp. Giao diện Manager không gửi bộ lọc rạp và không hiện thao tác hủy của Admin.

## Tuần 3 · Điều hướng theo vai trò

```mermaid
flowchart TD
  Providers[AppProviders] --> Session[SessionContext]
  Session --> Shell[Layout / CinemaShell]
  Shell --> Header[Navigation]
  Header --> Public[Phim và tra cứu]
  Header -->|Customer| Customer[Vé của tôi]
  Shell -->|Admin, Manager, Staff| Links[WorkLinks]
  Links -->|Từ 64rem| Rail[Thanh bên trong khu vực làm việc]
  Links -->|Dưới 64rem| Menu[Menu thu gọn]
  Shell --> Outlet[Outlet]
  Outlet --> Guard[RequireSession]
  Guard -->|Đã đăng nhập| Profile[Hồ sơ và mật khẩu]
  Guard -->|Admin| Accounts[Tạo và reset nhân viên]
  Guard -->|Staff, Manager, Admin| CheckIn[CheckInPage]
  Guard -->|Staff, Manager, Admin| Work[Workspace]
  Work --> Show[Showtimes]
  Work -->|Admin| Catalog[CatalogAdmin]
  Work -->|Admin| Users[AdminUsers]
  Work -->|Manager, Admin| Report[SalesReport]
  Work -->|Manager, Admin| Orders[OperationsBookings]
  Report --> Totals[Metrics theo totals]
  Report --> Lazy[ChartBoundary / SalesChart theo trang]
  Report --> Table[Results / Pager]
  Orders --> Table
  Show --> Table
  Catalog --> Table
```

Menu dùng trạng thái cục bộ. Khi chuyển trang thành công từ Menu, giao diện đóng Menu và chuyển focus tới nội dung chính. Đổi tài khoản hoặc phiên tạo Navigation mới. Escape trả focus về Menu. Khi đổi kích thước, focus theo liên kết tương ứng nếu còn hiển thị, hoặc trở về nút Menu trên màn hình nhỏ. Đăng nhập đưa Admin tới tạo nhân viên, Staff và Manager tới soát vé, Customer về trang chủ. RequireSession kiểm tra truy cập trực tiếp cả khi không bấm menu. Core quyết định quyền và phạm vi rạp.

```mermaid
flowchart LR
  Pick[SeatMap chọn ghế] -->|POST hợp lệ| Confirmed[Booking Context có hold]
  Confirmed -->|changingSeats| Waiting[change giữ lựa chọn, hold ẩn khỏi Checkout]
  Waiting -->|PATCH hợp lệ| Confirmed
  Waiting -->|Timeout| Retry[Thử lại đúng lựa chọn và version]
  Retry --> Waiting
  Waiting -->|Thay hold| New[Giữ hold mới, bỏ phản hồi cũ]
  Waiting -->|Logout hoặc hết hạn| Clear[Xóa dữ liệu giữ ghế]
  Confirmed -->|Checkout N4| Combo[Checkout quản lý số lượng combo]
  Combo -->|booked đúng hold| Clear
```

Test [reducer và phiên](../../apps/web/src/app/providers.test.jsx) đối chiếu các action của Booking Context. Test [SeatMap](../../apps/web/src/features/seatmap/page.test.jsx) bao phủ phản hồi muộn và đổi phiên. Combo thuộc Checkout của N4, không tạo thêm nguồn trạng thái ở N5.

### Quyền hiển thị và chuyển trang khi đang chỉnh sửa

| Vai trò | Điểm vào | Màn hình nghiệp vụ của N5 |
|---|---|---|
| Guest | Trang chủ | Phim và SeatMap công khai |
| Customer | Trang chủ | Phim, SeatMap, hồ sơ và đổi mật khẩu |
| Staff | Soát vé | Suất chiếu và soát vé theo rạp |
| Manager | Soát vé | Suất chiếu, soát vé, đơn và doanh thu theo rạp |
| Admin | Tạo nhân viên | Vận hành, danh mục, quản lý người dùng, tạo và đặt lại mật khẩu nhân viên |

Bảng mô tả các màn hình chính. Mọi tài khoản đăng nhập đều có hồ sơ và đổi mật khẩu. Quyền sửa từng bản ghi còn phụ thuộc vào Core.

```mermaid
flowchart LR
  Link[Menu hoặc thanh bên] --> Block{usePanel}
  Block -->|Đang lưu| Stay[Giữ trang và dữ liệu]
  Block -->|Chưa lưu| Confirm{Bỏ thay đổi}
  Confirm -->|Không| Stay
  Confirm -->|Có| Route[Router chuyển trang]
  Block -->|Không thay đổi| Route
  Route -->|Đang mở Menu| Focus[Đóng Menu và focus main]
  Stay --> Edit[Sửa tiếp hoặc chờ kết quả]
```

Khi đăng nhập bằng tài khoản khác, AppProviders xóa hold và lựa chọn đang chờ PATCH. Các action hết hạn hoặc đặt vé của hold cũ không được xóa lựa chọn mới dù hai suất dùng cùng mã ghế. [Kiểm thử điều hướng](../../tests/e2e/n5-operations-routes.spec.js) và [kiểm thử phiên](../../apps/web/src/app/providers.test.jsx).

<a id="n5-users-state"></a>
### Quản lý người dùng và phiên sau #59

[CinemaShell](../../apps/web/src/app/cinema-shell.jsx) hiển thị liên kết theo vai trò. [RequireSession](../../apps/web/src/app/router.jsx) kiểm tra cả URL trực tiếp. Admin vào /admin/users/new sau đăng nhập và có thể chọn Người dùng để mở /admin/users.

~~~mermaid
flowchart TD
  Admin[Admin] --> Guard{RequireSession}
  Guard -->|Được phép| Workspace[Workspace]
  Workspace --> Users[AdminUsers]
  Users --> Query[Danh sách theo phiên và bộ lọc]
  Query --> Editor[UserEditor]
  Editor -->|Cập nhật quyền| Access[PUT access]
  Editor -->|Reset nhân viên| Reset[PUT password]
  Access -->|Thành công| Invalidate[Làm mới danh sách cùng phiên]
  Access -->|Tự khóa| Forget[forgetSession]
  Reset -->|Thành công| Keep[Giữ phiên Admin]
  Forget --> Clear[Xóa user và cache truy vấn]
  Forget --> Dispatch[BookingContext dispatch clear]
  Dispatch --> Reducer[showtimeBookingsReducer]
  Reducer --> Empty[Map rỗng cho mọi suất]
~~~

[AdminUsers](../../apps/web/src/features/admin/users.jsx) giữ bộ lọc và dòng đang sửa trong màn hình. Nút lưu bị chặn khi dữ liệu dòng đã thay đổi. Phản hồi của phiên trước được bỏ qua. Cache danh sách gắn với user, role, cinemaId và phiên. [AppProviders](../../apps/web/src/app/providers.jsx) quản lý phiên và tách lựa chọn ghế theo showtimeId. Reset mật khẩu nhân viên giữ phiên người thao tác. Khi tự đổi mật khẩu thành công, người dùng phải đăng nhập lại.

---

## Phụ lục A — Front-end cho tính năng Cộng đồng (Chờ duyệt)

> Xem tổng quan và danh sách điểm cần duyệt tại [Phụ lục Cộng đồng](phu-luc-cong-dong-bai-viet.md). Phần này mô tả tích hợp vào SPA hiện tại mà **không làm xáo trộn luồng đặt vé và E2E cũ**.

- **Route mới (Lazy Loading):**
  - `/community`: Bảng tin bài viết, bộ lọc theo phim (`?movieId=...`), form đăng bài (hiện khi đã đăng nhập), thẻ bài viết với 7 cảm xúc (`like`, `love`, `haha`, `wow`, `sad`, `angry`, `dizzy` 😵‍💫) và khung bình luận.
  - `/community/:postId` (tùy chọn): Xem chi tiết một bài viết và toàn bộ bình luận khi chia sẻ trực tiếp URL.
  - Trên trang `/movies/:movieId`: Có thể gắn thêm liên kết hoặc khu vực "Thảo luận về phim này" trỏ tới `/community?movieId=...`.
- **Quản lý State (tuân thủ Flux & TanStack Query của Mục 2.2):**
  - **Server state (TanStack Query 5):** `["community", "posts", { page, movieId, authorId }]`, `["community", "post", postId]`, `["community", "comments", postId, { page }]`. Khi tạo/sửa/xóa bài, thả cảm xúc hoặc bình luận thành công thì invalidate query tương ứng (có thể cập nhật lạc quan UI cho nút cảm xúc rồi đồng bộ lại từ response server).
  - **Session state:** Tái sử dụng `useSession()` từ `SessionContext` để kiểm tra `user` hiện tại (`user.id`, `user.role`) nhằm hiển thị/ẩn nút Đăng bài, Sửa, Xóa (chính chủ hoặc `admin`).
  - **Form & Validation:** Dùng `react-hook-form` + `@hookform/resolvers` + Zod 4 cho form đăng/sửa bài và form bình luận.
- **Ràng buộc tương thích UI/E2E hiện tại:**
  - Giữ nguyên cấu trúc và nhãn của các liên kết cũ trong thanh `Điều hướng chính` (`Hồ sơ`, `Đăng nhập`,...) để không ảnh hưởng selector của Playwright (`tests/e2e/n5-session.spec.js`, `n5-responsive.spec.js`).
  - Đảm bảo giao diện cộng đồng hỗ trợ responsive `360px / 768px / 1280px`, tương phản WCAG AA, và hiển thị `createdAt` theo `Asia/Ho_Chi_Minh`.

