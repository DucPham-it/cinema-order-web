# Kiến trúc nền tảng & Front-end (Tuần 1 · N5)

Tài liệu tóm tắt kiến trúc hệ thống, thiết kế Front-end, kế hoạch nền tảng Tuần 2 và các yêu cầu cốt lõi dành cho nhóm ([`W1-N5-AC01`](../notes/task-briefs/tuan-1.md#w1-n5-ac01), [`AC06`](../notes/task-briefs/tuan-1.md#w1-n5-ac06), [`AC18`](../notes/task-briefs/tuan-1.md#w1-n5-ac18), [`AC19`](../notes/task-briefs/tuan-1.md#w1-n5-ac19), [`AC22`](../notes/task-briefs/tuan-1.md#w1-n5-ac22)).

---

## 1. Kiến trúc SOA & Stack công nghệ (`TECH-01..11`)

```mermaid
flowchart LR
  User["Trình duyệt (Mobile / Desktop)"] --> Web["React SPA (Vite · Vercel)"]
  Web -->|"/api/v1 & /share"| Core["Core API :3000 (Express 5)"]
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
  - `/showtimes/:showtimeId/seats` (Chọn ghế & giữ ghế) · `/checkout` (Combo, thông tin, thanh toán giả lập)
  - `/lookup` (Tra cứu & hủy vé bằng mã đặt chỗ) · `/login`, `/register`, `/verify-email`, `/reset-password`, `/activate-staff`
- **Customer (`customer`):** `/me` (Hồ sơ) · `/me/bookings` & `/me/bookings/:bookingId` (Lịch sử & chi tiết vé QR)
- **Vận hành (`staff` / `manager`):** `/ops/check-in` (Soát vé bằng biểu mẫu nhập/dán `qrToken`) · `/ops/showtimes` (Mở bán/bắt đầu/kết thúc suất & danh sách khán giả)
- **Quản trị (`manager` / `admin`):** `/admin/reports` (Doanh thu & lấp đầy Recharts) · `/admin/*` (Cụm rạp, phòng/sơ đồ ghế, phim, giá, combo, người dùng, hỗ trợ hủy đơn)

> **Ghi chú:** Các route ngoài màn hình chính được tách bundle bằng `lazy` ở Tuần 2 để giữ bundle tải ban đầu `<= 250 KB` (gzip).

### 2.2. Luồng Flux đặt vé & Nơi lưu từng loại State

```mermaid
flowchart LR
  UI["SeatMap / ComboPicker"] -->|"dispatch action"| Red["bookingReducer (useReducer)"]
  Red -->|"state ghế, combo, hold"| Ctx["BookingContext"]
  UI -->|"POST/PATCH hold & polling 3s"| API["Core API"]
  API -->|"cập nhật ghế đã bán/giữ"| TQ["TanStack Query Cache"]
  TQ -->|"trạng thái kho ghế mới nhất"| UI
```

- **Quy tắc đồng bộ & giữ ghế:**
  - **Polling 3 giây:** Chỉ chạy trên màn chọn ghế và checkout; tự dừng khi rời màn hoặc mất tiêu điểm; lùi nhịp khi lỗi.
  - **Đổi ghế không reset TTL:** `PATCH /holds/{holdId}` gửi kèm `expectedVersion`; giữ nguyên `expiresAt` 5 phút ban đầu, lỗi `409` vẫn giữ danh sách ghế cũ.

| Loại State | Công cụ lưu | Ví dụ dữ liệu |
|---|---|---|
| **Server state** | TanStack Query 5 | Danh sách phim, lịch chiếu, trạng thái kho ghế (`refetchInterval: 3000`), lịch sử đơn, báo cáo |
| **URL state** | React Router (`searchParams`) | Từ khóa tìm kiếm `q`, trang `page`, bộ lọc rạp/ngày/format/khung giờ |
| **Flow / Auth state** | Context + `useReducer` | Access token (chỉ giữ trong RAM), user hiện tại, `holdId`, `holdVersion`, `holdToken`, `comboIds` |
| **Local UI state** | `useState` / `react-hook-form` | Mở/đóng trailer, modal xác nhận hủy, dữ liệu input & lỗi validation form |

---

## 3. Thiết kế Nền tảng cho Tuần 2 (`W1-N5-AC06`, `AC19`)

### 3.1. Shared Zod & Sinh OpenAPI (`packages/contracts`)

**Owner triển khai Tuần 2–3:** N1 làm Core credential HMAC helper/keyring/rotation, request ID/compression/body limit/rate limit và schema/validation Auth–Users; N2 làm schema/role DB, credential seed bằng helper N1, API attendees/check-in và đo performance API list/seats; N3 giữ Booking/Ticket issuance/lookup/cancel/refund business và tối ưu query ghế khi chậm; N4 làm Payment/Notification, Core webhook transport, E2E Customer/Guest và đo Lighthouse/CSR-SSR/bundle trên build N5. N5 **triển khai/duy trì OpenAPI generator/registry/Redocly lint/drift check đã thiết kế từ Tuần 1**, tích hợp CI/CD và giữ Supabase/env/Compose, Playwright framework, **trực tiếp deploy cả Core API, Payment và Notification lên Render Free và SPA lên Vercel** (duy nhất có quyền workspace) và độc quyền gen/chỉnh sửa/tối ưu frontend. N1–N4 **tự viết/sửa shared Zod schema, route metadata và validation tests của module**, tự sửa lỗi schema khi lint/drift phát hiện, N5 không viết thay; đồng thời bàn giao cấu hình, health/smoke tests; N2 cung cấp SQL test role/schema cloud để N5 chạy khi cần quyền. Không thay kiến trúc/contract.

- **Cấu trúc và quyền sửa:** `packages/contracts/` chứa `schemas/` (**N1–N4 sở hữu schema theo module**), `registry/` (**N5 sở hữu registry chung nhận route metadata của N1–N4**) và `scripts/generate-openapi.mjs` (**N5**). N5 quản lý Redocly config và ba JSON sinh; N1–N4 tự viết path/status/examples/validation tests của module, không sửa công cụ chung.
- **Quy trình CI chống lệch (drift) — N5 sở hữu:**
  1. Chạy script sinh 3 file `contracts/openapi.{core,payment,notification}.json`.
  2. Chạy `redocly lint` kiểm tra chuẩn OpenAPI 3.1.
  3. N5 tích hợp `.github/workflows/verify.yml`: chạy sinh lại và `git diff --exit-code contracts/`; code/schema/route metadata lệch spec thì fail. N5 sửa lỗi công cụ/CI; **owner N1–N4 tự sửa schema nghiệp vụ**. Generator/registry/Redocly/drift có chung một AC nghiệm thu.

### 3.2. Giao diện Keyring HMAC & Outbox AES-256-GCM
Core sở hữu module `services/api/src/modules/credentials/crypto.js` (theo [Database Contract §3.2](database-contract.md)):
- **Ba nhóm khóa Core tách biệt:** credential/outbox dùng keyring versioned, QR lookup dùng khóa riêng ổn định không xoay cùng keyring; kiểm tra lúc startup:
  - `CORE_CREDENTIAL_*`: HMAC cấp `hold` (`X-Hold-Token`), `booking` (`X-Booking-Code`) và `ticket` (`qrToken`) theo purpose riêng.
  - `CORE_QR_LOOKUP_KEY`: HMAC-SHA256 lookup ticket độc lập; thay khóa phải backfill hash nhất quán.
  - `CORE_OUTBOX_*`: dùng mã hóa AES-256-GCM cho `actionUrl` trong `outbox_events`.
- **Interface hàm chính:**
  - `issueCredential(purpose, id, keyVersion?, options?) → { token, tokenHash, keyVersion, qrNonce? }`: hold/booking giữ cách gọi cũ, base64url 43 ký tự + SHA-256; ticket dùng **`issueCredential("ticket", ticketUuid, keyVersion, { qrNonce })`**, `qrNonce` integer >=0 (phát mới 0; tái tạo phải dùng đúng `tickets.qr_nonce`) và hash HMAC lookup riêng. N2/N3 dùng chung interface; collision tăng nonce, không đổi UUID/version.
  - `verifyCredential(purpose, id, token, expectedHash, keyVersion) → boolean` (`timingSafeEqual`) cho hold/booking; ticket check-in tra hash indexed sau normalization khi chưa có ticket UUID.
  - `normalizeQrTokenInput(raw) → canonical | validation error`: raw 8–64 ký tự, uppercase/xóa `-`/whitespace rồi validate `^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}# Kiến trúc nền tảng & Front-end (Tuần 1 · N5)

Tài liệu tóm tắt kiến trúc hệ thống, thiết kế Front-end, kế hoạch nền tảng Tuần 2 và các yêu cầu cốt lõi dành cho nhóm ([`W1-N5-AC01`](../notes/task-briefs/tuan-1.md#w1-n5-ac01), [`AC06`](../notes/task-briefs/tuan-1.md#w1-n5-ac06), [`AC18`](../notes/task-briefs/tuan-1.md#w1-n5-ac18), [`AC19`](../notes/task-briefs/tuan-1.md#w1-n5-ac19), [`AC22`](../notes/task-briefs/tuan-1.md#w1-n5-ac22)).

---

## 1. Kiến trúc SOA & Stack công nghệ (`TECH-01..11`)

```mermaid
flowchart LR
  User["Trình duyệt (Mobile / Desktop)"] --> Web["React SPA (Vite · Vercel)"]
  Web -->|"/api/v1 & /share"| Core["Core API :3000 (Express 5)"]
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
  - `/showtimes/:showtimeId/seats` (Chọn ghế & giữ ghế) · `/checkout` (Combo, thông tin, thanh toán giả lập)
  - `/lookup` (Tra cứu & hủy vé bằng mã đặt chỗ) · `/login`, `/register`, `/verify-email`, `/reset-password`, `/activate-staff`
- **Customer (`customer`):** `/me` (Hồ sơ) · `/me/bookings` & `/me/bookings/:bookingId` (Lịch sử & chi tiết vé QR)
- **Vận hành (`staff` / `manager`):** `/ops/check-in` (Soát vé bằng biểu mẫu nhập/dán `qrToken`) · `/ops/showtimes` (Mở bán/bắt đầu/kết thúc suất & danh sách khán giả)
- **Quản trị (`manager` / `admin`):** `/admin/reports` (Doanh thu & lấp đầy Recharts) · `/admin/*` (Cụm rạp, phòng/sơ đồ ghế, phim, giá, combo, người dùng, hỗ trợ hủy đơn)

> **Ghi chú:** Các route ngoài màn hình chính được tách bundle bằng `lazy` ở Tuần 2 để giữ bundle tải ban đầu `<= 250 KB` (gzip).

### 2.2. Luồng Flux đặt vé & Nơi lưu từng loại State

```mermaid
flowchart LR
  UI["SeatMap / ComboPicker"] -->|"dispatch action"| Red["bookingReducer (useReducer)"]
  Red -->|"state ghế, combo, hold"| Ctx["BookingContext"]
  UI -->|"POST/PATCH hold & polling 3s"| API["Core API"]
  API -->|"cập nhật ghế đã bán/giữ"| TQ["TanStack Query Cache"]
  TQ -->|"trạng thái kho ghế mới nhất"| UI
```

- **Quy tắc đồng bộ & giữ ghế:**
  - **Polling 3 giây:** Chỉ chạy trên màn chọn ghế và checkout; tự dừng khi rời màn hoặc mất tiêu điểm; lùi nhịp khi lỗi.
  - **Đổi ghế không reset TTL:** `PATCH /holds/{holdId}` gửi kèm `expectedVersion`; giữ nguyên `expiresAt` 5 phút ban đầu, lỗi `409` vẫn giữ danh sách ghế cũ.

| Loại State | Công cụ lưu | Ví dụ dữ liệu |
|---|---|---|
| **Server state** | TanStack Query 5 | Danh sách phim, lịch chiếu, trạng thái kho ghế (`refetchInterval: 3000`), lịch sử đơn, báo cáo |
| **URL state** | React Router (`searchParams`) | Từ khóa tìm kiếm `q`, trang `page`, bộ lọc rạp/ngày/format/khung giờ |
| **Flow / Auth state** | Context + `useReducer` | Access token (chỉ giữ trong RAM), user hiện tại, `holdId`, `holdVersion`, `holdToken`, `comboIds` |
| **Local UI state** | `useState` / `react-hook-form` | Mở/đóng trailer, modal xác nhận hủy, dữ liệu input & lỗi validation form |

---

## 3. Thiết kế Nền tảng cho Tuần 2 (`W1-N5-AC06`, `AC19`)

### 3.1. Shared Zod & Sinh OpenAPI (`packages/contracts`)

**Owner triển khai Tuần 2–3:** N1 làm Core credential HMAC helper/keyring/rotation, request ID/compression/body limit/rate limit và schema/validation Auth–Users; N2 làm schema/role DB, credential seed bằng helper N1, API attendees/check-in và đo performance API list/seats; N3 giữ Booking/Ticket issuance/lookup/cancel/refund business và tối ưu query ghế khi chậm; N4 làm Payment/Notification, Core webhook transport, E2E Customer/Guest và đo Lighthouse/CSR-SSR/bundle trên build N5. N5 **triển khai/duy trì OpenAPI generator/registry/Redocly lint/drift check đã thiết kế từ Tuần 1**, tích hợp CI/CD và giữ Supabase/env/Compose, Playwright framework, **trực tiếp deploy cả Core API, Payment và Notification lên Render Free và SPA lên Vercel** (duy nhất có quyền workspace) và độc quyền gen/chỉnh sửa/tối ưu frontend. N1–N4 **tự viết/sửa shared Zod schema, route metadata và validation tests của module**, tự sửa lỗi schema khi lint/drift phát hiện, N5 không viết thay; đồng thời bàn giao cấu hình, health/smoke tests; N2 cung cấp SQL test role/schema cloud để N5 chạy khi cần quyền. Không thay kiến trúc/contract.

- **Cấu trúc và quyền sửa:** `packages/contracts/` chứa `schemas/` (**N1–N4 sở hữu schema theo module**), `registry/` (**N5 sở hữu registry chung nhận route metadata của N1–N4**) và `scripts/generate-openapi.mjs` (**N5**). N5 quản lý Redocly config và ba JSON sinh; N1–N4 tự viết path/status/examples/validation tests của module, không sửa công cụ chung.
- **Quy trình CI chống lệch (drift) — N5 sở hữu:**
  1. Chạy script sinh 3 file `contracts/openapi.{core,payment,notification}.json`.
  2. Chạy `redocly lint` kiểm tra chuẩn OpenAPI 3.1.
  3. N5 tích hợp `.github/workflows/verify.yml`: chạy sinh lại và `git diff --exit-code contracts/`; code/schema/route metadata lệch spec thì fail. N5 sửa lỗi công cụ/CI; **owner N1–N4 tự sửa schema nghiệp vụ**. Generator/registry/Redocly/drift có chung một AC nghiệm thu.

### 3.2. Giao diện Keyring HMAC & Outbox AES-256-GCM
Core sở hữu module `services/api/src/modules/credentials/crypto.js` (theo [Database Contract §3.2](database-contract.md)):
- **Ba nhóm khóa Core tách biệt:** credential/outbox dùng keyring versioned, QR lookup dùng khóa riêng ổn định không xoay cùng keyring; kiểm tra lúc startup:
  - `CORE_CREDENTIAL_*`: HMAC cấp `hold` (`X-Hold-Token`), `booking` (`X-Booking-Code`) và `ticket` (`qrToken`) theo purpose riêng.
  - `CORE_QR_LOOKUP_KEY`: HMAC-SHA256 lookup ticket độc lập; thay khóa phải backfill hash nhất quán.
  - `CORE_OUTBOX_*`: dùng mã hóa AES-256-GCM cho `actionUrl` trong `outbox_events`.
- **Interface hàm chính:**
  - `issueCredential(purpose, id, keyVersion?, options?) → { token, tokenHash, keyVersion, qrNonce? }`: hold/booking giữ cách gọi cũ, base64url 43 ký tự + SHA-256; ticket dùng **`issueCredential("ticket", ticketUuid, keyVersion, { qrNonce })`**, `qrNonce` integer >=0 (phát mới 0; tái tạo phải dùng đúng `tickets.qr_nonce`) và hash HMAC lookup riêng. N2/N3 dùng chung interface; collision tăng nonce, không đổi UUID/version.
  - `verifyCredential(purpose, id, token, expectedHash, keyVersion) → boolean` (`timingSafeEqual`) cho hold/booking; ticket check-in tra hash indexed sau normalization khi chưa có ticket UUID.
 (422); `hashQrLookup(canonical) → HMAC-SHA256 hex` với Core lookup key.
  - `encryptOutboxAction(outboxId, template, actionUrl)` / `decryptOutboxAction(outboxId, template, envelope)`.

### 3.3. Knex Migration, Seed đích & Nâng cấp Stack
- **Knex 3 theo service:** Mỗi dịch vụ có thư mục `migrations/` và bảng theo dõi riêng; baseline kiểm tra nếu DB đã init từ `001_init_schema.sql` thì đánh dấu đã chạy thay vì chạy đè, đồng thời hỗ trợ `down` để test rollback trên DB kiểm thử.
- **Seed đích (idempotent):** N2 tạo/kiểm thử dữ liệu mẫu đa dạng (2 rạp, nhiều hàng/segment ghế, đủ trạng thái paid/free/fail/refund/check-in); token Guest/QR demo dùng helper N1: hold/booking như cũ, ticket qua `issueCredential("ticket", ticketUuid, credential_key_version, { qrNonce })` để lưu hash/version/`qr_nonce` không raw mã, N5 chỉ chạy seed trong Compose/CI.
- **React Router 8.x & CI/Test:** Đã nâng `react-router` lên `8.5.3` (yêu cầu Node `>= 22.22.0`, React `>= 19.2.7` — khớp `19.3.1` hiện có); ở Tuần 2 tiếp tục bổ sung lazy route, cài stack FE còn lại và mở rộng `.github/workflows/verify.yml` thêm `Vitest`, `Supertest`, `RTL`, `Playwright`, `Redocly`, `npm audit`.

---

## 4. Tóm tắt FR / BR & Đầu mối chốt với nhóm (`W1-N5-AC01`, `AC21`, `AC22`)

| Vai trò | User Story & Chức năng chính (FR) | Quy tắc nghiệp vụ cốt lõi (BR) |
|---|---|---|
| **Guest** | Tìm phim (autocomplete), xem sơ đồ ghế, chọn combo, thanh toán giả lập, nhận vé QR, tra cứu & hủy bằng mã | Giữ tối đa 8 ghế trong 5 phút; không tạo ghế lẻ giữa hàng; đơn 0đ bỏ qua Payment; hủy confirmed trước giờ chiếu `>= 120` phút |
| **Customer** | Đăng ký, xác thực email, đăng nhập, sửa hồ sơ, đặt vé tự điền thông tin, xem lịch sử & hủy đơn | Access token 15 phút (RAM), Refresh token 7 ngày (cookie `HttpOnly` xoay vòng); chỉ xem/hủy đơn của chính mình |
| **Staff** | Chọn suất của rạp mình, xem danh sách khán giả, soát vé bằng nhập/dán `qrToken` có sẵn trên vé điện tử QR | Chỉ thao tác đúng `cinema_id`; cửa sổ check-in `starts_at ± 30 phút` và `< ends_at`; mỗi vé chỉ soát 1 lần |
| **Manager** | Quyền của Staff + tạo/sửa suất `draft`, mở bán `on_sale`, chuyển `started`/`completed`, xem báo cáo rạp | Không xếp trùng phòng (kể cả **15 phút dọn phòng**); không hủy suất đã `on_sale`; báo cáo giới hạn trong rạp mình |
| **Admin** | Toàn quyền cấu hình rạp, phòng/sơ đồ ghế, thể loại, phim, giá, combo, nhân sự, hỗ trợ hủy đơn & thống kê | Không xóa dữ liệu đã phát sinh giao dịch; tạo Staff/Manager qua link kích hoạt 24h; bảo vệ Admin hoạt động cuối cùng |

**4 điểm cần N1–N4 cùng xác nhận để đóng Tuần 1:**
1. Chốt phương pháp & URL đo hiệu năng trong [Runbook hiệu năng](../runbooks/performance.md) (N2/N3/N4).
2. Chốt ranh giới SOA và hợp đồng event giữa Core – Payment – Notification (N4).
3. Chốt dữ liệu suất `on_sale` & fixture mẫu từ DB seed dùng chung (N2/N3).
4. Rà lại phân công 3 tuần và lịch mở PR đầu tiên theo dependency của từng thành viên (N1–N4).
