# Users Module — User Profile & Account Management

**Auth policy:** Customer phải verify email trước login; Staff/Manager active do Admin tạo trực tiếp với password login/refresh ngay dù emailVerified=false/email_verified_at NULL; disabled/locked vẫn từ chối, giữ auth_version/rotation/revoke/role/cinema scope. Không activation token/link/TTL/endpoint/resend. Password bcrypt, từ 8 ký tự đến 72 byte UTF-8, Zod refinement; không lưu/log/trả password thô/hash, không gửi password qua email. Test create→login→refresh→scope→lock denied.

## 1. Tổng quan

Users Module thuộc Core API Service, chịu trách nhiệm quản lý thông tin hồ sơ người dùng và quyền truy cập đối với dữ liệu tài khoản.

Module hỗ trợ:

- Xem thông tin hồ sơ của người dùng đã đăng nhập.
- Cập nhật họ tên và số điện thoại cá nhân.
- Tự đổi mật khẩu và đăng xuất khỏi mọi phiên của tài khoản.
- Cho phép Admin xem danh sách tài khoản trong hệ thống.
- Cho phép Admin tạo tài khoản Staff/Manager.
- Cho phép Admin quản lý vai trò, rạp được phân công và trạng thái tài khoản.
- Admin trực tiếp tạo Staff/Manager active với password ban đầu; không gửi activation email.

Users Module phối hợp với Auth Module để xác thực danh tính, kiểm tra quyền truy cập và quản lý trạng thái đăng nhập.

### 1.1. Phạm vi truy cập

Hệ thống sử dụng bốn vai trò tài khoản:

| Vai trò | Quyền đối với Users Module |
|---|---|
| Customer | Xem và cập nhật hồ sơ của chính mình. |
| Staff | Xem và cập nhật hồ sơ của chính mình. |
| Manager | Xem và cập nhật hồ sơ của chính mình. |
| Admin | Xem, cập nhật hồ sơ cá nhân và quản lý tài khoản toàn hệ thống. |

Guest là người dùng chưa đăng nhập, không phải role trong database và không được truy cập API `/me`.

Các API quản lý tài khoản thuộc `/admin/users` chỉ dành cho Admin.

---

## 2. Dữ liệu hồ sơ người dùng

### 2.1. User DTO

Users Module sử dụng schema `User` được định nghĩa trong `contracts/openapi.core.json`.

Các trường được phép trả về qua API:

| Trường | Kiểu dữ liệu | Mô tả |
|---|---|---|
| `id` | UUID | Mã định danh tài khoản. |
| `fullName` | String | Họ tên người dùng. |
| `email` | String | Email đăng nhập, duy nhất trong hệ thống. |
| `phone` | String hoặc null | Số điện thoại liên hệ. |
| `role` | Enum | `customer`, `staff`, `manager`, `admin`. |
| `cinemaId` | UUID hoặc null | Rạp được phân công cho Staff/Manager. |
| `emailVerified` | Boolean | Trạng thái xác thực email. |
| `disabled` | Boolean | Trạng thái tài khoản bị khóa. |

Các trường nội bộ như `password_hash`, `auth_version` và dữ liệu refresh session không được trả về trong User DTO.

### 2.2. Quyền đọc và chỉnh sửa trường dữ liệu

| Trường | Người dùng xem hồ sơ của mình | Người dùng tự sửa | Admin quản lý | Ghi chú |
|---|---|---|---|---|
| `id` | Có | Không | Chỉ đọc | Do hệ thống tạo. |
| `fullName` | Có | Có | Cung cấp khi tạo Staff/Manager | Không chỉnh qua API quản lý quyền. |
| `email` | Có | Không | Cung cấp khi tạo Staff/Manager | Không đổi qua `/me`. |
| `phone` | Có | Có | Có thể cung cấp khi tạo Staff/Manager | Cho phép `null`. |
| `role` | Có | Không | Có, theo quy tắc chuyển vai trò | Không cho Customer tự nâng quyền. |
| `cinemaId` | Có | Không | Có, với tài khoản vận hành | Rạp phải đang hoạt động. |
| `emailVerified` | Có | Không | Không sửa trực tiếp qua API quản lý quyền | Chỉ Customer xác thực qua quy trình verify email; không tự gán verified khi Admin tạo Staff/Manager. |
| `disabled` | Có | Không | Có | Không được khóa Admin đang hoạt động cuối cùng. |

Quyền quản lý của Admin phải tuân thủ endpoint tương ứng. Không phải mọi trường trong User DTO đều được Admin tự do chỉnh sửa.

### 2.3. Quy tắc cập nhật hồ sơ cá nhân

Người dùng đã đăng nhập được chỉnh sửa:

- `fullName`: Chuỗi từ 1 đến 100 ký tự.
- `phone`: Số điện thoại gồm 8–15 chữ số, có thể có dấu `+` ở đầu hoặc nhận giá trị `null`.

Người dùng không được tự thay đổi:

- `id`
- `email`
- `role`
- `cinemaId`
- `emailVerified`
- `disabled`

API `PUT /me` chỉ nhận hai trường `fullName` và `phone`.

Số điện thoại trong hồ sơ được phép để trống (`null`), nhưng quy trình checkout yêu cầu có số điện thoại liên hệ.

---

## 3. API

Tất cả endpoint sử dụng prefix `/api/v1`.

### 3.1. Danh sách API

| Method | Endpoint | Chức năng | Quyền |
|---|---|---|---|
| GET | `/me` | Đọc hồ sơ bản thân | User đã đăng nhập |
| PUT | `/me` | Cập nhật hồ sơ bản thân | User đã đăng nhập |
| PUT | `/me/password` | Tự đổi mật khẩu bằng currentPassword/newPassword | User active |
| GET | `/admin/users` | Xem danh sách tài khoản | Admin |
| POST | `/admin/users` | Tạo tài khoản Staff/Manager | Admin |
| PUT | `/admin/users/{userId}/access` | Cập nhật vai trò, rạp và trạng thái tài khoản | Admin |
| PUT | `/admin/users/{userId}/password` | Đặt lại mật khẩu Staff/Manager (newPassword) | Admin |

Các endpoint và response chi tiết được định nghĩa trong Core OpenAPI Contract.

### 3.2. GET `/me` — Xem hồ sơ

Trả về thông tin hồ sơ của tài khoản đang đăng nhập.

Yêu cầu Access Token hợp lệ trong header:

```http
Authorization: Bearer <access_token>
```

Ví dụ response HTTP 200:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000001",
    "fullName": "Nguyễn Linh",
    "email": "linh@example.test",
    "phone": "0900000000",
    "role": "customer",
    "cinemaId": null,
    "emailVerified": true,
    "disabled": false
  }
}
```

API chỉ trả về hồ sơ của người dùng hiện tại, không cho phép truyền `userId` tùy ý để xem hồ sơ của người khác.

Thông tin `fullName`, `email` và `phone` có thể được frontend sử dụng để điền sẵn thông tin khi checkout.

### 3.3. PUT `/me` — Cập nhật hồ sơ

Cho phép người dùng đã đăng nhập cập nhật họ tên và số điện thoại.

Ví dụ request:

```json
{
  "fullName": "Nguyễn Linh",
  "phone": "0900000000"
}
```

Quy tắc:

- Bắt buộc gửi `fullName` và `phone`.
- `phone` được phép null
- Không cho cập nhật email hoặc role thông qua endpoint này.
- Không cho thay đổi `cinemaId` hoặc `disabled`.
- Dữ liệu phải được kiểm tra theo OpenAPI Schema.
- Thành công trả HTTP 200 với User DTO đã cập nhật.

### 3.4. GET `/admin/users` — Danh sách tài khoản

Chỉ Admin được truy cập.

API hỗ trợ:

- Lọc theo `role`.
- Lọc theo `cinemaId`.
- Phân trang bằng `page` và `pageSize`.

Giá trị mặc định:

- `page = 1`
- `pageSize = 20`

Giá trị giới hạn:
- `page`: 1 tới 1000000
- `pageSize`: 1 tới 100
Kết quả trả về gồm:

- `items`: Danh sách User DTO.
- `pagination`: Thông tin phân trang.

Danh sách được sắp xếp theo thời điểm tạo giảm dần, sau đó theo `id`.

### 3.5. POST `/admin/users` — Admin tạo Staff/Manager trực tiếp

Chỉ Admin được tạo tài khoản Staff/Manager trong rạp active. Body bắt buộc gồm `email`, `fullName`, `role` là `staff` hoặc `manager`, `cinemaId` và **`password` ban đầu**; `phone` là tùy chọn, có thể null.

```json
{
  "email": "staff@example.test",
  "fullName": "Nhân viên",
  "role": "staff",
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "password": "demo-staff-pass-123"
}
```

Core xác thực quyền Admin, email unique, role/rạp hợp lệ và password theo policy (ít nhất 8 ký tự, tối đa 72 byte UTF-8); **bcrypt hash** password và tạo tài khoản **active ngay**, trả HTTP 201 User DTO an toàn, có thể login trực tiếp đúng scope. Không tạo token, link, email activation hoặc endpoint resend. `email_verified_at` không được tự đánh dấu verified khi chưa thực sự xác minh; login Staff/Manager không phụ thuộc email verification Customer. Không lưu mật khẩu thô, log, gửi email hoặc trả password/password_hash.

Kiểm thử: 201 và login ngay, đúng role/cinema scope, bcrypt/hash không lộ; email trùng 409, password/role/cinemaId không hợp lệ 422/409 tùy contract, non-admin 403, tài khoản disabled không login. Giữ nguyên cấm chuyển Customer thành vận hành.

### 3.6. PUT `/admin/users/{userId}/access` — Quản lý quyền

Chỉ Admin được cập nhật vai trò, rạp được phân công hoặc trạng thái tài khoản.

Ví dụ request:

```json
{
  "role": "manager",
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "disabled": false
}
```

Quy tắc:

- Customer và Admin không được thay đổi role
- Chỉ cho phép chuyển đổi giữa Manager và Staff
- Customer và Admin phải có `cinemaId = null`.
- Staff và Manager phải được gán vào rạp đang hoạt động.
- Khi Admin tự khóa, Core khóa các hàng Admin đang hoạt động theo thứ tự `id` trong cùng transaction. Nếu chỉ còn một Admin hoạt động, API trả `409 LAST_ADMIN`.
- Khi thay đổi role, rạp hoặc trạng thái khóa, Core tăng `auth_version` và thu hồi refresh session liên quan.
- Gửi lại đúng quyền, rạp và trạng thái hiện tại trả về User DTO và giữ nguyên các phiên.

Các thay đổi quyền phải được kiểm tra tại server, không tin tưởng dữ liệu quyền do frontend tự khai báo.

---

### 3.7. PUT `/me/password` và PUT `/admin/users/{userId}/password`

User active (Customer/Staff/Manager/Admin) tự đổi mật khẩu với currentPassword/newPassword. Kiểm bcrypt mật khẩu hiện tại dưới user lock; sai 401 INVALID_CREDENTIALS. Thành công 200 data.updated=true, clear refresh cookie như logout; client xóa access/session/cache, yêu cầu login lại. Không tự refresh/retry khi INVALID_CREDENTIALS. Mật khẩu mới tối thiểu 8 ký tự, tối đa 72 byte UTF-8, Zod refinement và bcrypt. Transaction khóa user, kiểm lại quyền/trạng thái và auth_version của caller; cập nhật password_hash, auth_version++, revoke mọi refresh family của target, vô hiệu reset_password token chưa dùng nếu có. Khóa user thống nhất với refresh/email reset để phiên cũ không hồi sinh. JWT cũ bị từ chối ngay theo auth_version. Không đổi role/cinema scope/email_verified_at/disabled_at, không gửi email, không log/trả password/hash. Không thêm bảng/cột/template. Customer verify/reset email giữ nguyên.

Chỉ Admin active đặt lại mật khẩu Staff/Manager theo userId với newPassword, không cần mật khẩu hiện tại của target. Target Customer/Admin trả 403 FORBIDDEN, không tồn tại 404 NOT_FOUND. Target disabled có thể reset nhưng không tự mở khóa. Thành công 200 data.updated=true, không clear phiên Admin. Mật khẩu mới tối thiểu 8 ký tự, tối đa 72 byte UTF-8, Zod refinement và bcrypt. Transaction khóa user, kiểm lại quyền/trạng thái và auth_version của caller; cập nhật password_hash, auth_version++, revoke mọi refresh family của target, vô hiệu reset_password token chưa dùng nếu có. Khóa user thống nhất với refresh/email reset để phiên cũ không hồi sinh. JWT cũ bị từ chối ngay theo auth_version. Không đổi role/cinema scope/email_verified_at/disabled_at, không gửi email, không log/trả password/hash. Không thêm bảng/cột/template. Customer verify/reset email giữ nguyên.

N1 backend/test/E2E; N5 UI.

## 4. Quy tắc dữ liệu và bảo mật

### 4.1. Database ownership

Users Module quản lý dữ liệu tài khoản trong bảng `users` thuộc schema `cinema_core`.

Các trường chính trong database:

- `id`
- `email`
- `password_hash`
- `full_name`
- `phone`
- `role`
- `cinema_id`
- `email_verified_at`
- `disabled_at`
- `auth_version`
- `created_at`

Các trường được ánh xạ từ database sang User DTO. Ví dụ:

| Database | User DTO |
|---|---|
| `full_name` | `fullName` |
| `cinema_id` | `cinemaId` |
| `email_verified_at` | `emailVerified` |
| `disabled_at` | `disabled` |

`password_hash`, `auth_version` và `created_at` là dữ liệu nội bộ, không thuộc User DTO hiện tại.

Email phải được chuẩn hóa bằng cách loại bỏ khoảng trắng ở hai đầu và chuyển sang chữ thường trước khi sử dụng cho tra cứu và kiểm tra trùng lặp.

### 4.2. Phân quyền

Core API chịu trách nhiệm xác thực và kiểm tra quyền ở server.

Các trường hợp:

| Tình huống | HTTP |
|---|---|
| Không có hoặc có Access Token không hợp lệ | 401 |
| Customer/Staff/Manager gọi API dành riêng cho Admin | 403 |
| Không tìm thấy tài khoản theo `userId` | 404 |
| Chuyển role không hợp lệ | 409 |
| Cố khóa Admin đang hoạt động cuối cùng | 409 |
| Email đã tồn tại khi tạo Staff/Manager | 409 |
| Dữ liệu request không hợp lệ | 422 |

Các mã lỗi chi tiết phải tuân theo Core OpenAPI Contract.

### 4.3. Bảo vệ dữ liệu người dùng

- Không trả mật khẩu, password hash hoặc token bí mật trong response.
- Không cho người dùng tự thay đổi role, rạp hoặc trạng thái khóa.
- Chỉ Admin được truy cập các API quản lý tài khoản.
- Thay đổi quyền phải làm mất hiệu lực refresh session theo chính sách Auth.
- Không sử dụng `userId`, `role` hoặc `cinemaId` do client tự khai báo làm căn cứ cấp quyền.
- Không được làm mất Admin hoạt động cuối cùng của hệ thống.

---

## 5. Kiểm thử

### 5.1. Tuần 1 — Smoke Mock API

Các API của Users Module được kiểm tra thông qua mock server dựa trên OpenAPI Contract.

Khởi chạy mock từ thư mục gốc repository:

```bash
npm run mock
```

Core mock chạy tại `http://localhost:4010/api/v1`.

Các trường hợp cần kiểm tra:

| API | Trường hợp | Kết quả kỳ vọng |
|---|---|---|
| `GET /me` | Đọc hồ sơ thành công | HTTP 200, trả User DTO |
| `PUT /me` | Cập nhật hồ sơ thành công | HTTP 200, trả User DTO |
| `GET /admin/users` | Lấy danh sách tài khoản | HTTP 200, có `items` và `pagination` |
| `GET /me?__status=401` | Giả lập lỗi xác thực | HTTP 401 |
| `GET /admin/users?__status=403` | Giả lập lỗi phân quyền | HTTP 403 |

Kiểm tra response không chứa mật khẩu, `password_hash`, refresh token hoặc dữ liệu xác thực nội bộ.
Mock chỉ trả response mẫu từ OpenAPI, không thực hiện
xác thực JWT, kiểm tra phân quyền, validation hoặc cập nhật dữ liệu thực tế trong database.


### 5.2. Kiểm thử hồ sơ và quản trị tài khoản

Từ thư mục gốc, chạy kiểm thử xác thực, phân quyền, giới hạn yêu cầu và xử lý dữ liệu hồ sơ.

```bash
npx vitest run test/core-security.test.js
npx vitest run services/api/test/auth-login-profile.test.js services/api/test/users-admin.test.js
```

Để chạy kiểm thử tích hợp, đặt `TEST_DATABASE_URL` trỏ đến PostgreSQL local riêng có tên DB kết thúc bằng `_test` và schema Core theo [Database Contract](../../../../../docs/design/database-contract.md). Các test tự tạo và dọn dữ liệu, không cần seed. Nếu thiếu biến này, Vitest bỏ qua các test PostgreSQL.

```bash
npx vitest run services/api/test/auth-postgres.integration.test.js
```

Các test kiểm tra cập nhật hồ sơ vẫn giữ phiên, đổi mật khẩu thu hồi mọi phiên và link reset cũ, rollback khi giao dịch lỗi và xử lý đồng thời với refresh hoặc reset qua email.

Nhóm `Admin users` kiểm tra phân trang, lọc theo vai trò và rạp, tạo nhân viên và đăng nhập ngay, email trùng, đổi quyền, khóa và mở khóa. Các ca chạy đồng thời kiểm tra bảo vệ Admin cuối cùng và thu hồi phiên khi reset mật khẩu trùng lúc refresh. Reset mật khẩu cho nhân viên đang bị khóa vẫn giữ trạng thái khóa và phiên của Admin.
