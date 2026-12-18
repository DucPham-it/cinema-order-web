# Auth Module — Authentication & Authorization

**Auth policy:** Customer phải verify email trước login; Staff/Manager active do Admin tạo trực tiếp với password login/refresh ngay dù emailVerified=false/email_verified_at NULL; disabled/locked vẫn từ chối, giữ auth_version/rotation/revoke/role/cinema scope. Không activation token/link/TTL/endpoint/resend. Password bcrypt, từ 8 ký tự đến 72 byte UTF-8, Zod refinement; không lưu/log/trả password thô/hash, không gửi password qua email. Test create→login→refresh→scope→lock denied.

## 1. Chức năng

Auth Module thuộc Core API Service, chịu trách nhiệm xác thực người dùng, quản lý phiên đăng nhập và cung cấp thông tin định danh để kiểm tra quyền truy cập.

Module hỗ trợ:

- Đăng ký tài khoản Customer.
- Xác thực địa chỉ email.
- Đăng nhập và đăng xuất.
- Cấp và làm mới Access Token.
- Đặt lại mật khẩu.
- Admin tạo trực tiếp tài khoản Staff/Manager active với mật khẩu ban đầu được hash bằng bcrypt.
- Xác thực JWT và kiểm tra quyền theo vai trò, rạp và chủ sở hữu tài nguyên.
- Mã hóa và lưu sự kiện gửi email xác thực/đặt lại mật khẩu vào Auth outbox.
- Tự động xử lý Auth outbox, gửi yêu cầu đến Notification Service và hỗ trợ retry/recovery khi xảy ra lỗi.

### Trạng thái triển khai

**Đã triển khai hiện tại:**

- `readAccessConfig()` kiểm tra cấu hình JWT và `createAuthMiddleware()` cung cấp `authenticate`, `optionalAuthenticate`, `issueAccessToken`.
- Middleware `authorize()`, `cinemaScope()`, `assertCinemaScope()` và `scopeToCinema()` để kiểm soát role/cinema scope.
- JWT access authentication, kiểm tra `iss`, `aud`, `exp`, `auth_version` và trạng thái tài khoản hiện hành.
- Middleware kiểm tra Origin đối với Refresh/Logout.
- Core HTTP security, rate limiting và Check-in account limiter.
- Credential HMAC helpers cho Hold/Booking và Ticket.
- Đăng ký Customer, xác thực email, yêu cầu gửi lại email xác thực và đặt lại mật khẩu.
- Đăng nhập, refresh token rotation, phát hiện reuse, thu hồi refresh family và logout.
- Xác thực cho GET/PUT `/me` và PUT `/me/password` thuộc [Users Module](../users/README.md).
- Phân quyền Admin cho danh sách tài khoản, tạo Staff/Manager, cập nhật quyền và đặt lại mật khẩu nhân viên.
- Staff/Manager được Admin tạo trực tiếp ở trạng thái active, đăng nhập được mà không cần email verification dành cho Customer.
- Mã hóa email action bằng AES-256-GCM và ghi sự kiện `notification.send` vào `outbox_events`.
- Auth outbox worker xử lý các email `verify_email` và `reset_password`, kiểm tra token còn hợp lệ trước khi gửi, thực hiện retry và startup recovery.
- Notification client gọi REST API bằng `X-API-Key`, Service JWT Ed25519 và `Idempotency-Key`.
- Tích hợp JWT/role/cinema scope vào Showtime Operations.

**Giới hạn nghiệm thu:**

- Unit test và API test với mock không thay thế PostgreSQL integration test.
- Các luồng Auth có phụ thuộc PostgreSQL và Notification phải được kiểm tra trên môi trường tích hợp riêng.
- Khi thiếu `TEST_DATABASE_URL` hoặc `NOTIFICATION_TEST_DATABASE_URL`, những integration test tương ứng sẽ bị skip.
- Việc có implementation không đồng nghĩa toàn bộ E2E và nghiệm thu tích hợp đã hoàn tất.

Các quy tắc nghiệp vụ chi tiết tiếp tục tuân theo API Contract và Database Contract.

### 1.1. Các nhóm người dùng

Hệ thống có năm nhóm truy cập:

| Nhóm | Mô tả |
|---|---|
| Guest | Người dùng chưa đăng nhập; không phải role được lưu trong bảng `users`. |
| Customer | Khách hàng có tài khoản, được đặt vé và quản lý đơn của mình. |
| Staff | Nhân viên được phân công tại một rạp, có quyền đọc dữ liệu vận hành và soát vé trong phạm vi rạp đó. |
| Manager | Quản lý rạp, có quyền của Staff và quản lý suất chiếu, đơn, báo cáo trong phạm vi rạp được phân công. |
| Admin | Quản trị viên toàn hệ thống, có quyền quản lý tài khoản và các tài nguyên theo chính sách hệ thống. |

Guest và Customer được tham gia quy trình đặt vé. Staff, Manager và Admin không được đặt vé với tư cách tài khoản vận hành.

Staff và Manager bắt buộc có `cinema_id` hợp lệ.

### 1.2. User stories

**Guest**

- Là khách vãng lai, tôi muốn xem danh sách phim và lịch chiếu mà không cần đăng nhập.
- Tôi muốn đặt vé bằng phiên Guest và tra cứu đơn bằng mã đặt chỗ.

**Customer**

- Tôi muốn đăng ký và xác thực email để sử dụng tài khoản.
- Tôi muốn đăng nhập, chỉnh sửa hồ sơ và xem các đơn đặt vé của mình.
- Tôi muốn đặt lại mật khẩu khi quên mật khẩu.

**Staff**

- Tôi muốn xem danh sách suất chiếu và khán giả của rạp được phân công.
- Tôi muốn soát vé QR hợp lệ tại đúng rạp.

**Manager**

- Tôi muốn quản lý suất chiếu và xem báo cáo của rạp mình.
- Tôi không được truy cập dữ liệu vận hành thuộc rạp khác.

**Admin**

- Tôi muốn tạo tài khoản Staff/Manager và chỉ định rạp làm việc.
- Tôi muốn tạo Staff/Manager có mật khẩu ban đầu, thay đổi quyền hợp lệ hoặc khóa tài khoản mà không cần email kích hoạt.
- Tôi muốn hỗ trợ hủy đơn theo cùng chính sách hủy vé của hệ thống.

---

## 2. API và phân quyền

Tất cả endpoint sử dụng prefix `/api/v1`.

Nguồn đặc tả chính thức:

- `contracts/openapi.core.json`
- `docs/design/api-contract.md`
- `docs/design/yeu-cau-bat-buoc-va-nghiem-thu.md`

### 2.1. Authentication APIs

| Method | Endpoint | Chức năng | Quyền |
|---|---|---|---|
| POST | `/auth/register` | Đăng ký Customer | Public |
| POST | `/auth/email-verifications` | Xác thực email | Public + token |
| POST | `/auth/email-verification-requests` | Gửi lại email xác thực | Public |
| POST | `/auth/login` | Đăng nhập | Public |
| POST | `/auth/refresh` | Làm mới phiên đăng nhập | Refresh cookie |
| POST | `/auth/logout` | Đăng xuất | Refresh cookie |
| POST | `/auth/password-reset-requests` | Yêu cầu đặt lại mật khẩu | Public |
| POST | `/auth/password-resets` | Đặt mật khẩu mới | Public + token |

### 2.2. User & Admin APIs

| Method | Endpoint | Chức năng | Quyền |
|---|---|---|---|
| GET | `/me` | Đọc hồ sơ bản thân | Authenticated User |
| PUT | `/me` | Cập nhật hồ sơ bản thân | Authenticated User |
| PUT | `/me/password` | Tự đổi mật khẩu bằng currentPassword/newPassword | User active |
| GET | `/admin/users` | Danh sách tài khoản | Admin |
| POST | `/admin/users` | Admin tạo Staff/Manager active, request có `password` bắt buộc | Admin |
| PUT | `/admin/users/{userId}/access` | Quản lý quyền, trạng thái và rạp được phân công | Admin |
| PUT | `/admin/users/{userId}/password` | Đặt lại mật khẩu Staff/Manager (newPassword) | Admin |

Request body, response schema, validation, status code và error code chi tiết phải tuân theo OpenAPI.

### 2.3. Ma trận phân quyền

Ký hiệu:

- `Public`: Không yêu cầu đăng nhập.
- `Own`: Chỉ tài nguyên của chính người dùng.
- `Cinema`: Chỉ rạp được phân công.
- `All`: Toàn hệ thống.
- `—`: Không có quyền.

| Hành động | Guest | Customer | Staff | Manager | Admin |
|---|---|---|---|---|---|
| Xem danh mục phim | Public | Public | Public | Public | Public |
| Giữ ghế và đặt vé | Có | Có | — | — | — |
| Xem lịch sử đặt vé cá nhân | — | Own | — | — | — |
| Tra cứu đơn Guest bằng mã | Có mã | Có mã | Có mã | Có mã | Có mã |
| Xem danh sách suất vận hành | — | — | Cinema (GET) | Cinema | All |
| Xem danh sách khán giả | — | — | Cinema | Cinema | All |
| Soát vé QR | — | — | Cinema | Cinema | All |
| Tạo và quản lý suất chiếu | — | — | — | Cinema | All |
| Xem báo cáo doanh thu | — | — | — | Cinema | All |
| Quản lý tài khoản | — | — | — | — | All |
| Hủy đơn hỗ trợ | — | — | — | — | All, theo policy |
| Xem/sửa hồ sơ cá nhân | — | Own | Own | Own | Own |
| Tự đổi mật khẩu | — | Own | Own | Own | Own |
| Reset mật khẩu Staff/Manager | — | — | — | — | All (chỉ Staff/Manager) |
| Hủy đơn của mình | Có mã | Own | — | — | — |
| Xem đơn vận hành | — | — | — | Cinema | All |
| Quản lý phim, rạp, phòng, giá | — | — | — | — | All |

Việc sở hữu mã Guest không tự động cấp quyền đọc lịch sử đặt vé của tài khoản Customer.

Những thao tác Public có credential, như tra cứu đơn Guest, vẫn yêu cầu credential hợp lệ theo endpoint.



### 2.4. Phân quyền phía server

Việc xác thực và kiểm tra quyền phải được thực hiện ở Core API, không dựa vào việc frontend ẩn hoặc hiển thị nút.

Các lớp kiểm tra dự kiến:

1. `authenticate`: Xác thực Access JWT, kiểm tra chữ ký, hạn và thông tin định danh.
2. `authorize`: Kiểm tra vai trò có quyền truy cập endpoint.
3. `scopeToCinema`: Giới hạn tài nguyên vận hành theo rạp được phân công.
4. `checkOwnership`: Kiểm tra quyền sở hữu đơn đặt vé hoặc tài nguyên liên quan.

Core phải kiểm tra trạng thái tài khoản, `auth_version` và quyền hiện hành từ server. Không tin tưởng `role`, `cinemaId` hoặc `userId` do client tự khai báo để cấp quyền.

**Nguyên tắc phạm vi rạp**

- Staff chỉ được GET các suất và dữ liệu vận hành được phép của rạp mình.
- Staff không được tạo, sửa hoặc xóa suất chiếu.
- Manager chỉ quản lý suất, đơn và báo cáo thuộc rạp được phân công.
- Admin có phạm vi toàn hệ thống nhưng vẫn phải tuân thủ các quy tắc nghiệp vụ.

**Nguyên tắc sở hữu đơn**

- Customer chỉ được xem hoặc thao tác đơn thuộc tài khoản mình.
- Guest chứng minh quyền qua mã đặt chỗ/hold credential theo từng endpoint.
- Không trả thông tin về sự tồn tại của đơn cho người không có quyền.
- Admin hỗ trợ hủy đơn theo cùng chính sách hủy thông thường, không được bỏ qua điều kiện thời hạn hoặc trạng thái vé.

### 2.5. HTTP status và lỗi bảo mật

| HTTP | Ý nghĩa | Ví dụ |
|---|---|---|
| 400 | JSON không hợp lệ | Request body sai cú pháp |
| 401 | Xác thực thiếu hoặc không hợp lệ | Sai thông tin login, JWT không hợp lệ |
| 403 | Không đủ quyền hoặc trạng thái tài khoản không cho phép | Customer truy cập Admin API; Customer chưa verify email hoặc tài khoản bị khóa |
| 404 | Tài nguyên không tồn tại hoặc được che giấu vì sai chủ/phạm vi | Customer đọc đơn của người khác |
| 409 | Xung đột nghiệp vụ | Token xác thực đã dùng, chuyển role không hợp lệ |
| 422 | Dữ liệu không hợp lệ | Email sai định dạng, password không đạt yêu cầu |
| 429 | Vượt giới hạn request | Quá nhiều lần thử đăng nhập |
| 500 | Lỗi hệ thống | Lỗi nội bộ, không lộ stack hoặc thông tin DB |

Lỗi `401`, `403` và `404` phải được áp dụng nhất quán với Booking/Tickets và Operations theo OpenAPI.

---

## 3. Dữ liệu và vòng đời xác thực

### 3.1. Database ownership

Auth Module sử dụng 3 bảng: users, refresh_sessions, email_tokens thuộc schema `cinema_core`, outbox_events dùng chung của Core Service

| Bảng | Mục đích |
|---|---|
| `users` | Thông tin tài khoản, mật khẩu hash, role, rạp, trạng thái và phiên bản xác thực |
| `refresh_sessions` | Quản lý refresh token, token family, hạn và trạng thái đã sử dụng/thu hồi |
| `email_tokens` | Quản lý token xác thực email và đặt lại mật khẩu Customer; không có token Staff activation |
| `outbox_events` | Lưu sự kiện yêu cầu gửi email, bảo vệ action URL và hỗ trợ retry liên dịch vụ. Đây là bảng dùng chung của Core.

Các bảng và ràng buộc tham chiếu `docs/design/database-contract.md`.

**users**

Các trường liên quan:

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

Quy tắc:

- Email phải duy nhất sau khi chuẩn hóa.
- Staff/Manager bắt buộc thuộc một rạp.
- Customer/Admin không thuộc phạm vi rạp qua `cinema_id`.
- Không chuyển Customer thành tài khoản vận hành.
- Bảo vệ Admin đang hoạt động cuối cùng.
- Mật khẩu chỉ được lưu dưới dạng hash.

**refresh_sessions**

Lưu:

- `user_id`
- `family_id`
- `token_hash`
- `expires_at`
- `used_at`
- `revoked_at`

Refresh token thô không được lưu trực tiếp vào database.

**email_tokens**

Gồm các mục đích:

- `verify_email`
- `reset_password`

Token được tạo ngẫu nhiên, lưu hash, có thời hạn và chỉ dùng thành công một lần.

### 3.2. Chính sách mật khẩu

- Mật khẩu tối thiểu 8 ký tự.
- Giới hạn tối đa 72 byte UTF-8 khi xử lý với bcrypt.
- Mật khẩu được hash bằng bcrypt.
- Không trả mật khẩu hoặc `password_hash` qua API.
- Không gửi mật khẩu nhân viên trong email.
- Khi reset mật khẩu thành công, tăng `auth_version` và thu hồi các refresh family của tài khoản.

### 3.3. Vòng đời Access Token

Access Token sử dụng JWT ký bằng HS256.

Chính sách:

| Thuộc tính | Giá trị |
|---|---|
| Thời hạn | 15 phút |
| Vị trí lưu ở frontend | Memory |
| Thuật toán | HS256 |
| Truyền đến Core | `Authorization: Bearer <token>` |

Khi xác thực JWT, server cần kiểm tra:

- Chữ ký.
- Thuật toán cho phép.
- `iss` và `aud`.
- `exp`.
- Định danh tài khoản.
- `auth_version`.
- Trạng thái tài khoản và quyền hiện hành.

Không lưu Access Token trong `localStorage`.

- Khóa ký JWT được lấy từ biến môi trường, có độ dài tối thiểu 32 byte.
- Không hardcode hoặc commit khóa ký vào Git.
- Chỉ chấp nhận thuật toán HS256 theo contract.

### 3.4. Vòng đời Refresh Token

- Refresh token được sinh bằng randomBytes(32), biểu diễn dưới dạng base64url và lưu hash SHA-256.
- Refresh rotation phải thực hiện trong transaction.
- Max-Age của cookie sau rotation không vượt quá thời gian còn lại của refresh family.
- Tài khoản disabled/locked hoặc **Customer** chưa xác thực email không được refresh (HTTP 401). **Staff/Manager active** do Admin tạo trực tiếp được refresh khi `emailVerified=false` (`email_verified_at IS NULL`); giữ `auth_version`, refresh rotation/reuse revoke và role/cinema scope.

Chính sách:

- Refresh family có thời hạn tuyệt đối 7 ngày.
- Mỗi lần refresh hợp lệ phải xoay vòng token.
- Token cũ được giữ trạng thái `used_at` để phát hiện sử dụng lại.
- Nếu phát hiện token đã dùng bị sử dụng lại, thu hồi toàn bộ family và trả `401`.
- Không gia hạn thời hạn tuyệt đối của family khi rotate.
- Logout thu hồi refresh family hiện tại.
- Reset password hoặc khóa tài khoản thu hồi các refresh session liên quan.

Refresh token được truyền bằng cookie:

```http
Set-Cookie: refresh_token=<token>; Path=/api/v1/auth; HttpOnly; Secure; SameSite=Strict
```

Đối với cloud, sử dụng HTTPS và same-origin routing.

Các request `/auth/refresh` và `/auth/logout` phải kiểm tra header `Origin` khớp cấu hình `WEB_ORIGIN`.

Origin không hợp lệ trả `403`.

### 3.5. Luồng đăng nhập

1. Client gửi email và password đến `POST /auth/login`.
2. Core chuẩn hóa email và tìm tài khoản.
3. Core kiểm tra password bằng bcrypt.
4. Core kiểm tra tài khoản không disabled/locked; chỉ **Customer** bắt buộc đã xác thực email. Staff/Manager active được Admin tạo trực tiếp vẫn đăng nhập dù `emailVerified=false`, không giả lập verified=true.
5. Core cấp Access JWT hạn 15 phút.
6. Core tạo refresh session và trả refresh cookie.
7. Response chỉ trả các trường User an toàn.

Các trường hợp:

- Sai email/password: `401 INVALID_CREDENTIALS`.
- **Customer** chưa xác thực email hoặc tài khoản disabled/locked: `403 ACCOUNT_NOT_ACTIVE`; **Staff/Manager active** chưa xác thực email được đăng nhập và sử dụng phiên bình thường theo role/cinema scope.
- Đăng nhập thành công: HTTP `200`, có Access JWT, User DTO và `Set-Cookie`.

Ví dụ thành công:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "accessToken": "mock_access_token",
    "expiresIn": 900,
    "user": {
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
}
```

Ví dụ login sai:

```json
{
  "success": false,
  "statusCode": 401,
  "message": "Sai thông tin đăng nhập",
  "error": {
    "code": "INVALID_CREDENTIALS",
    "details": []
  },
  "requestId": "req_demo"
}
```

Response JSON không được chứa `password_hash`, refresh token, token hash hoặc các secret cấu hình.

### 3.6. Luồng refresh và logout

**Refresh**

1. Client gửi `POST /auth/refresh` kèm refresh cookie và Origin hợp lệ.
2. Core xác minh hash, family, trạng thái và hạn token.
3. Core đánh dấu token cũ đã sử dụng.
4. Core cấp refresh token mới thuộc cùng family.
5. Core trả Access JWT mới và `Set-Cookie`.

**Logout**

1. Client gửi `POST /auth/logout` với cookie và Origin hợp lệ.
2. Core thu hồi refresh family.
3. Core trả HTTP `200` và cookie xóa phiên.
4. Client xóa Access JWT khỏi memory và chuyển sang trạng thái chưa đăng nhập.
5. Token refresh cũ không còn dùng được.

Cookie xóa phiên:

```http
Set-Cookie: refresh_token=; Path=/api/v1/auth; Max-Age=0; HttpOnly; Secure; SameSite=Strict
```

Access JWT đã cấp trước logout có thể còn hiệu lực đến `exp` (tối đa 15 phút). Logout không mặc nhiên khiến mọi access JWT cũ trả `401` ngay lập tức.

### 3.7. Xác thực email và đặt lại mật khẩu

| Token | Thời hạn | Sử dụng |
|---|---|---|
| `verify_email` | 24 giờ | Một lần |
| `reset_password` | 30 phút | Một lần |

**Xác thực email**

- Customer đăng ký qua `/auth/register`.
- Core tạo token xác thực và bản ghi outbox trong cùng transaction.
- Notification gửi email chứa liên kết xác thực.
- Customer gọi `/auth/email-verifications` với token hợp lệ.
- Core đánh dấu token đã dùng và xác thực email.

**Đặt lại mật khẩu**

- Client gửi email tới `/auth/password-reset-requests`.
- Core trả response chấp nhận yêu cầu mà không tiết lộ email có tài khoản hay không.
- Notification gửi link reset.
- Người dùng gửi token và mật khẩu mới tới `/auth/password-resets`.
- Core kiểm tra token, cập nhật password hash, tăng `auth_version` và thu hồi refresh family.

Token sai, hết hạn hoặc đã sử dụng bị từ chối theo OpenAPI.

**Gửi lại email xác thực**

- Client gọi POST /auth/email-verification-requests.
- Luôn trả HTTP 202 để tránh dò tìm tài khoản.
- Chỉ gửi email cho Customer chưa xác thực.
- Token mới có hạn 24 giờ.
- Vô hiệu hóa token xác thực cũ.
- Tạo token và outbox trong cùng transaction.

### 3.8. Admin tạo Staff/Manager trực tiếp

Chỉ **Admin** được tạo tài khoản vận hành; không có luồng kích hoạt email, token `activate_staff`, endpoint activation/resend, TTL kích hoạt hoặc trạng thái chờ kích hoạt riêng cho nhân viên.

**Endpoint:** `POST /admin/users`.

**Body bắt buộc** (có thể kèm `phone`):

```json
{
  "email": "staff@example.test",
  "fullName": "Nhân viên",
  "role": "staff",
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "password": "demo-staff-pass-123"
}
```

Core xác thực Admin, kiểm tra email hợp lệ và **UNIQUE**, họ tên, role chỉ `staff`/`manager`, `cinemaId` thuộc rạp active, password ít nhất 8 ký tự và tối đa 72 byte UTF-8 theo policy hiện tại; hash mật khẩu ban đầu bằng **bcrypt**, tạo user **active** trong DB và trả HTTP 201 User DTO an toàn. Không lưu mật khẩu thô, không ghi vào log, gửi email hoặc trả `password`/`password_hash` trong response. `email_verified_at` giữ NULL khi chưa xác thực thực tế; Staff/Manager được **đăng nhập ngay** và không bị chặn bởi bước xác minh email dành riêng cho Customer. Không bắt buộc đổi password ngay, không thêm endpoint mới.

Ca nghiệm thu: tạo hợp lệ rồi logout và login bằng Staff/Manager mới; kiểm tra đúng role/cinema scope, hash bcrypt không lộ; duplicate email 409, password/role/cinema không hợp lệ 422/409 theo API contract, non-admin 403, tài khoản disabled không login; không chuyển Customer thành Staff/Manager.

**Quản lý quyền sau khi tạo:**

`PUT /admin/users/{userId}/access`

Chỉ Admin được chuyển **Staff ↔ Manager** theo chính sách đã chốt, thay rạp phù hợp hoặc khóa/mở khóa tài khoản; không chuyển Customer/Admin thành tài khoản vận hành hoặc ngược lại. Bảo vệ Admin active cuối cùng trong transaction. Thay đổi role, cinemaId hoặc disabled tăng `auth_version` và thu hồi refresh sessions liên quan.

### 3.8.1. Đổi mật khẩu và Admin đặt lại mật khẩu

`PUT /me/password`: User active (Customer/Staff/Manager/Admin) tự đổi mật khẩu với currentPassword/newPassword. Kiểm bcrypt mật khẩu hiện tại dưới user lock; sai 401 INVALID_CREDENTIALS. Thành công 200 data.updated=true, clear refresh cookie như logout; client xóa access/session/cache, yêu cầu login lại. Không tự refresh/retry khi INVALID_CREDENTIALS. Mật khẩu mới tối thiểu 8 ký tự, tối đa 72 byte UTF-8, Zod refinement và bcrypt. Transaction khóa user, kiểm lại quyền/trạng thái và auth_version của caller; cập nhật password_hash, auth_version++, revoke mọi refresh family của target, vô hiệu reset_password token chưa dùng nếu có. Khóa user thống nhất với refresh/email reset để phiên cũ không hồi sinh. JWT cũ bị từ chối ngay theo auth_version. Không đổi role/cinema scope/email_verified_at/disabled_at, không gửi email, không log/trả password/hash. Không thêm bảng/cột/template. Customer verify/reset email giữ nguyên.

`PUT /admin/users/{userId}/password`: Chỉ Admin active đặt lại mật khẩu Staff/Manager theo userId với newPassword, không cần mật khẩu hiện tại của target. Target Customer/Admin trả 403 FORBIDDEN, không tồn tại 404 NOT_FOUND. Target disabled có thể reset nhưng không tự mở khóa. Thành công 200 data.updated=true, không clear phiên Admin. Mật khẩu mới tối thiểu 8 ký tự, tối đa 72 byte UTF-8, Zod refinement và bcrypt. Transaction khóa user, kiểm lại quyền/trạng thái và auth_version của caller; cập nhật password_hash, auth_version++, revoke mọi refresh family của target, vô hiệu reset_password token chưa dùng nếu có. Khóa user thống nhất với refresh/email reset để phiên cũ không hồi sinh. JWT cũ bị từ chối ngay theo auth_version. Không đổi role/cinema scope/email_verified_at/disabled_at, không gửi email, không log/trả password/hash. Không thêm bảng/cột/template. Customer verify/reset email giữ nguyên.

N1 backend/test/E2E, N5 form mock T2 và API thật T3.

### 3.9. Tích hợp Notification Service

Auth chỉ sử dụng Notification Service cho **Customer** verification `verify_email` và password reset `reset_password`. Auth/Core tạo token ngẫu nhiên, lưu hash, bảo vệ actionUrl trong outbox bằng AES-256-GCM với CORE_OUTBOX_KEY ngẫu nhiên (base64 decode đúng 32 byte, Core-only, độc lập với các khóa khác), envelope `{iv,ciphertext,tag}` base64, IV mới 12 byte mỗi lần mã hóa, tag 16 byte, AAD `cinema:email-action:v1:<outboxId>:<template>`, không keyring/version/rotation. Validate khóa lúc startup, giữ cố định qua restart/deploy khi còn job cần retry, giải mã xác minh tag/AAD, lỗi không gửi email; retry cùng link, xóa envelope khi sent/expired, không log secret/token/plaintext. Auth/Core quản lý expiry/replay; Notification nhận qua REST xác thực để gửi thư. Không gửi email kích hoạt Staff/Manager. Notification còn template `ticket_issued` do Booking/Tickets Core phát hành, không phải Auth.
**Xác thực giao tiếp Core → Notification**

Core gửi `POST /api/v1/internal/notifications` với ba header:

- `X-API-Key`: Sử dụng `CORE_TO_NOTIFICATION_API_KEY`.
- `Authorization: Bearer <service_jwt>`: JWT do Core ký bằng private key Ed25519.
- `Idempotency-Key`: UUID của sự kiện Auth outbox.

Các claim Service JWT:

| Claim | Giá trị |
|---|---|
| `iss` | `SERVICE_TOKEN_ISSUER`, mặc định `cinema-services` |
| `aud` | `cinema-notification` |
| `scope` | `notifications:send` |
| `iat`, `exp` | Thời hạn tối đa 60 giây |

Notification xác minh chữ ký bằng public key tương ứng của Core và so sánh API key theo thời gian cố định.

**Phân biệt hai loại JWT:**

- **User Access JWT:** HS256, `JWT_ISSUER` mặc định `cinema-core`, `JWT_AUDIENCE` mặc định `cinema-web`, thời hạn 15 phút.
- **Service JWT:** Ed25519/EdDSA, `SERVICE_TOKEN_ISSUER` mặc định `cinema-services`, audience `cinema-notification`, thời hạn tối đa 60 giây.

Hai loại JWT có mục đích, cấu hình và thuật toán ký khác nhau; không sử dụng thay thế cho nhau.
Đối chiếu request/response và payload ở [Notification OpenAPI](../../../../../contracts/openapi.notification.json).

## 4. Kiểm thử

### 4.1. Tuần 1 — Smoke Mock API

Chạy mock server từ thư mục gốc repository:

```bash
npm ci
npm run mock
```

Mock Core API sử dụng địa chỉ `http://localhost:4010/api/v1`.

**Đăng nhập thành công**

```bash
curl -i -X POST http://localhost:4010/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"linh@example.test","password":"demo-pass-123"}'
```

Kết quả kỳ vọng:

- HTTP 200.
- Success envelope đúng OpenAPI.
- Có accessToken, expiresIn và User DTO.
- Có header Set-Cookie đúng đặc tả.
- Không chứa password hash hoặc refresh token trong JSON.

**Đăng nhập thất bại**

```bash
curl -i -X POST "http://localhost:4010/api/v1/auth/login?__status=401" \
  -H "Content-Type: application/json" \
  -d '{"email":"linh@example.test","password":"wrong-password"}'
```

Kết quả kỳ vọng:

- HTTP 401.
- Error code `INVALID_CREDENTIALS`.
- Error envelope đúng OpenAPI.

Mock chỉ trả response mẫu từ OpenAPI, không thực hiện xác thực, kiểm tra mật khẩu hoặc phân quyền thực tế.

Mock API chỉ phục vụ kiểm tra contract, response mẫu và lỗi HTTP giả lập. Mock không xác thực JWT thật, không kiểm tra mật khẩu, không thực hiện transaction và không truy vấn PostgreSQL.

Auth Module hiện đã có implementation và các bộ kiểm thử riêng cho schema, logic nghiệp vụ, phân quyền, session, HTTP security và PostgreSQL integration.

Các bài smoke mock trong mục này được giữ lại làm minh chứng kiểm thử contract Tuần 1, không thay thế các bài kiểm thử Auth API thật ở Tuần 2.


Kết quả nghiệm thu theo dõi tại [Bảng minh chứng AC](../../../../../docs/notes/ac-evidence.md)



### 4.2. Kiểm thử Auth Middleware và Security

Chạy từ thư mục gốc repository:

```bash
npm test
```

Chạy riêng từng bộ test:

```bash
# JWT, HTTP security và middleware
npx vitest run test/core-security.test.js

# Giới hạn check-in theo tài khoản
npx vitest run test/check-in-limiter.test.js

# Phân quyền và cinema scope
npx vitest run test/showtimes.scope.test.js

# Credential HMAC và cấu hình secret
npx vitest run services/api/test/credentials.test.js

# Shared Zod schema, Auth/Users route metadata
npx vitest run services/api/test/auth-users-schema.test.js

# Login và Profile API với mock repository
npx vitest run services/api/test/auth-login-profile.test.js

# Quyền quản lý tài khoản Admin
npx vitest run services/api/test/users-admin.test.js

# Mã hóa email action và outbox
npx vitest run services/api/test/auth-email-actions.test.js

# PostgreSQL integration
npx vitest run --no-file-parallelism services/api/test/auth-postgres.integration.test.js
```

**Kiểm tra contract và coverage:**

```bash
npm run contracts:check
npm run contracts:lint
npm run coverage:api
npm run coverage:check
```

**Chạy toàn bộ kiểm thử repository:**

```bash
npm test
```

**Các trường hợp đã kiểm thử:**

- JWT thật được xác minh qua Core Router.
- JWT sai issuer/audience, hết hạn hoặc sai `auth_version` bị từ chối.
- Customer không có quyền gọi API vận hành.
- Staff/Manager chỉ được truy cập Showtime theo cinema scope.
- Staff chưa verify email vẫn được xác thực JWT nếu tài khoản active.
- Tài khoản disabled và Customer chưa verify bị từ chối.
- Origin không hợp lệ bị từ chối.
- HTTP 413/429 và IP limiter hoạt động.
- Check-in account limiter đếm lỗi 404/422, khóa sau 5 lần sai trong 5 phút.
- Concurrent requests cùng tài khoản được xử lý tuần tự.
- Credential HMAC và cấu hình các khóa bí mật được kiểm thử.

**Phạm vi và giới hạn kiểm thử:**

- Unit test kiểm tra shared Zod schema, validation, credentials và logic nghiệp vụ Auth/Users.
- API test sử dụng Supertest và mock repository để kiểm tra HTTP status, authentication, authorization và response.
- PostgreSQL integration test kiểm tra transaction, refresh rotation, session revocation, email verification, password reset, quản lý tài khoản và các trường hợp cạnh tranh.
- Một số integration test Auth outbox yêu cầu đồng thời `TEST_DATABASE_URL` và `NOTIFICATION_TEST_DATABASE_URL`.
- Database test phải là PostgreSQL local riêng, tên database kết thúc bằng `_test`.
- Khi thiếu cấu hình database test, các bài kiểm thử phụ thuộc database sẽ bị skip và không được xem là đã nghiệm thu thành công.
- Kết quả PASS/SKIP phải được ghi nhận theo lần chạy thực tế.

Check-in account limiter đã được tích hợp vào
Check-in endpoint thuộc Operations Module tại PR #29.

PR #29 đã merge vào main. Việc mount Operations
Router vào Core API và kiểm thử tích hợp PostgreSQL
được thực hiện tại PR #34, hiện đang chờ merge.
### 4.3. Worker Auth outbox → Notification

Khi khởi động Core bằng `node --env-file=.env.core --watch services/api/src/server.js` (local) hoặc `npm start` (với biến môi trường đã được cấu hình), Auth outbox worker được khởi tạo và chạy cùng Core Service.

Core thực hiện startup recovery trước khi mở HTTP listener. Worker bắt đầu xử lý sau khi HTTP server đã sẵn sàng và dừng khi Core thực hiện graceful shutdown. Worker chỉ nhận `notification.send` của
`verify_email` và `reset_password`. Trước khi mở HTTP listener, Core đưa các job Auth
`processing` về `pending`, giữ UUID, payload, lịch chạy và số lượt đã ghi nhận.
Chạy một process Core và dừng process cũ trước khi khởi động process mới.

- Core cần `NOTIFICATION_BASE_URL` kết thúc bằng `/api/v1`, ví dụ
  `http://localhost:3002/api/v1` khi chạy local hoặc URL HTTPS khi triển khai.
- Đặt `CORE_TO_NOTIFICATION_API_KEY` và `SERVICE_TOKEN_ISSUER` khớp giữa hai dịch vụ.
  Core đọc khóa Ed25519 từ `CORE_SERVICE_PRIVATE_KEY` hoặc `CORE_SERVICE_PRIVATE_KEY_FILE`.
  Notification dùng khóa công khai tương ứng và `MAIL_ACTION_ORIGIN` trùng origin của `WEB_ORIGIN`.
- Giữ `CORE_OUTBOX_KEY` cố định qua restart để giải mã cùng link. Core gửi UUID outbox
  làm `Idempotency-Key`, dùng JWT EdDSA 60 giây và giới hạn thời gian request ở 15 giây.
- Trước mỗi lần gọi Notification, worker kiểm tra token theo ID và mục đích trong
  `email_tokens`. Token đã dùng, bị thay thế hoặc hết hạn sẽ dừng job với mã
  `AUTH_OUTBOX_TOKEN_INACTIVE` nếu job chưa bị chặn bởi TTL của outbox.
- Kiểm tra token chạy trong transaction claim. Lỗi truy vấn giữ job ở `pending`
  với số lượt cũ để worker thử lại ở vòng tiếp theo.
- Resend và lần gửi đang chạy của cùng địa chỉ được xử lý tuần tự trong Core.
  Nếu worker đã gọi Notification, thao tác resend đợi lời gọi hoàn tất rồi mới
  vô hiệu hóa token cũ. Nhà cung cấp vẫn có thể chuyển thư đã nhận tới inbox muộn.
- HTTP 200 xác nhận `sent`. HTTP 202 hẹn kiểm tra lại cùng UUID theo `Retry-After`
  hoặc sau 5 giây và hoàn lại lượt claim. Lỗi tạm thời được thử lại sau 5, 30 và
  120 giây. Worker dừng khi hết TTL của link, qua cửa sổ 23 giờ hoặc gặp lỗi terminal
  như HTTP 409. Job terminal được xóa envelope và log chỉ dùng mã lỗi nội bộ với UUID.

Schema do N2 quản lý cần có `dedup_key` và `last_error_code` trong
`cinema_core.outbox_events`, `auth_version` trong `cinema_core.users` và
`last_error_code` trong `cinema_notification.notification_jobs` theo Database Contract.

Đặt `TEST_DATABASE_URL` và `NOTIFICATION_TEST_DATABASE_URL` trỏ tới PostgreSQL test local
có tên kết thúc bằng `_test`. Lệnh bên dưới và `npm test` chạy tuần tự theo file
vì test recovery của Notification cập nhật toàn bảng job trong DB test dùng chung.

```bash
npx vitest run --no-file-parallelism services/api/test/auth-email-actions.test.js services/api/test/auth-postgres.integration.test.js services/notification/test
```

### 4.4. Seed Users và Auth

Sau khi nạp schema Core theo Database Contract và hai rạp demo số 1, 2, chạy
[`seed-users.sql`](../../../../../database/seed-users.sql) trước
[`seed-auth.sql`](../../../../../database/seed-auth.sql). N2 có thể dùng hai file này
thay các dữ liệu Users và Auth tương ứng trong seed starter.

Đặt `CORE_DATABASE_URL` trỏ tới DB demo/test và `N1_SEED_PASSWORD` là mật khẩu
demo riêng. Lệnh PowerShell dưới đây tạo bcrypt hash bằng helper Auth rồi truyền
hash qua cấu hình phiên PostgreSQL.

```powershell
$demoHash = @'
import { passwordSchema } from "./packages/contracts/schemas/users.js";
import { hashPassword } from "./services/api/src/modules/auth/password.js";
const result = passwordSchema.safeParse(process.env.N1_SEED_PASSWORD);
if (!result.success) throw new Error("Set a valid demo password in N1_SEED_PASSWORD");
process.stdout.write(await hashPassword(result.data));
'@ | node --input-type=module
if ($LASTEXITCODE -ne 0) { throw "Could not generate the demo password hash" }

$previousPgOptions = $env:PGOPTIONS
try {
  $env:PGOPTIONS = "$previousPgOptions -c cinema_seed.user_password_hash=$demoHash".Trim()
  psql "$env:CORE_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f database/seed-users.sql -f database/seed-auth.sql
} finally {
  $env:PGOPTIONS = $previousPgOptions
}
```

Seed Auth tạo lịch sử refresh đã thu hồi và email verify/reset đã kết thúc.
Hai job outbox có cùng UUID với fixture trong
[`seed-notification.sql`](../../../../../database/seed-notification.sql).
Chạy lại giữ nguyên dữ liệu đã seed.
