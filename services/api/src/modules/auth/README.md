
# Auth Module — Authentication & Authorization

Auth Module thuộc Core API Service, chịu trách nhiệm xác thực người dùng, quản lý phiên đăng nhập, bảo vệ thông tin định danh và kiểm soát quyền truy cập trong hệ thống Cinema Order Web.

## 1. Chức năng

- Đăng ký tài khoản Customer bằng email và mật khẩu.
- Xác thực email và gửi lại email xác thực.
- Đăng ký và đăng nhập Customer bằng Google.
- Đăng nhập và đăng xuất.
- Cấp Access Token và Refresh Token.
- Refresh Token rotation và phát hiện token reuse.
- Đặt lại mật khẩu và thay đổi mật khẩu.
- Quản lý phiên đăng nhập.
- Xác thực JWT và phân quyền theo role, cinema scope và ownership.
- Admin tạo trực tiếp tài khoản Staff/Manager.
- Admin quản lý quyền, trạng thái và mật khẩu của Staff/Manager.
- Tích hợp Notification Service thông qua Auth Outbox.
- Bảo vệ API bằng Origin validation, rate limiting và nonce challenge.

### 1.1. Các nhóm người dùng

| Nhóm | Mô tả |
|---|---|
| Guest | Người dùng chưa đăng nhập, không phải role trong database. |
| Customer | Khách hàng có tài khoản, được đặt vé và quản lý đơn của mình. |
| Staff | Nhân viên thực hiện các nghiệp vụ vận hành và soát vé tại rạp được phân công. |
| Manager | Quản lý suất chiếu, đơn đặt vé và báo cáo trong phạm vi rạp được phân công. |
| Admin | Quản trị viên có quyền quản lý tài khoản và tài nguyên toàn hệ thống. |

Guest và Customer được tham gia quy trình đặt vé.

Staff, Manager và Admin không được đặt vé với tư cách tài khoản vận hành.

Staff và Manager bắt buộc có `cinema_id` hợp lệ.

### 1.2. Chính sách xác thực

- Customer đăng nhập bằng mật khẩu phải xác thực email trước khi sử dụng tài khoản.
- Customer đăng nhập bằng Google được xác thực email sau khi Core xác minh Google ID Token và quyền xác thực email của Google.
- Staff/Manager được Admin tạo trực tiếp ở trạng thái active, không cần xác thực email trước khi đăng nhập.
- Tài khoản bị khóa không được đăng nhập hoặc refresh session.
- Google Sign-In chỉ dành cho Customer.
- Không hỗ trợ đăng nhập Google cho Staff, Manager và Admin.
- Không tự động liên kết Google với tài khoản đã tồn tại chỉ dựa trên email trùng.
- Không lưu hoặc trả mật khẩu thô, password hash, refresh token hoặc secret trong response JSON.
- Không sử dụng activation token hoặc email kích hoạt cho Staff/Manager.

---

## 2. Kiến trúc

Auth Module thuộc Core Service và sử dụng các thành phần:

| Thành phần | Trách nhiệm |
|---|---|
| `routes.js` | Định nghĩa HTTP endpoints. |
| `service.js` | Xử lý nghiệp vụ xác thực và quản lý phiên. |
| `repository.js` | Truy vấn PostgreSQL và quản lý transaction. |
| `middleware.js` | Xác thực JWT, Origin và phân quyền. |
| `cookies.js` | Quản lý refresh cookie và Google challenge cookie. |
| `google.js` | Xác minh Google ID Token. |
| `password.js` | Hash và kiểm tra mật khẩu bằng bcrypt. |
| `email-actions.js` | Tạo email action và mã hóa payload outbox. |
| `outbox-repository.js` | Quản lý các bản ghi Auth Outbox. |
| `outbox-worker.js` | Xử lý gửi email, retry và recovery. |
| `notification-client.js` | Giao tiếp với Notification Service. |
| `email-action-queue.js` | Điều phối các thao tác email theo recipient. |

Công nghệ sử dụng:

- Node.js.
- Express.js.
- PostgreSQL.
- Knex.js.
- Zod.
- bcrypt.
- jose.
- google-auth-library.
- Google Identity Services.
- @react-oauth/google.
- Vitest.
- Supertest.

---

## 3. API và phân quyền

Tất cả endpoint sử dụng prefix `/api/v1`.

Nguồn đặc tả:

- `contracts/openapi.core.json`
- `docs/design/api-contract.md`
- `docs/design/database-contract.md`

### 3.1. Authentication APIs

| Method | Endpoint | Chức năng | Quyền |
|---|---|---|---|
| POST | `/auth/register` | Đăng ký Customer | Public |
| POST | `/auth/email-verifications` | Xác thực email | Public + token |
| POST | `/auth/email-verification-requests` | Gửi lại email xác thực | Public |
| POST | `/auth/login` | Đăng nhập bằng mật khẩu | Public |
| POST | `/auth/google/challenge` | Cấp Google nonce challenge | Public + Origin |
| POST | `/auth/google` | Đăng ký hoặc đăng nhập bằng Google | Public + Origin + challenge cookie |
| POST | `/auth/refresh` | Làm mới phiên đăng nhập | Refresh cookie + Origin |
| POST | `/auth/logout` | Đăng xuất | Refresh cookie + Origin |
| POST | `/auth/password-reset-requests` | Yêu cầu đặt lại mật khẩu | Public |
| POST | `/auth/password-resets` | Đặt mật khẩu mới | Public + token |

### 3.2. User & Admin APIs

| Method | Endpoint | Chức năng | Quyền |
|---|---|---|---|
| GET | `/me` | Xem hồ sơ cá nhân | Authenticated User |
| PUT | `/me` | Cập nhật hồ sơ cá nhân | Authenticated User |
| PUT | `/me/password` | Thay đổi mật khẩu | Authenticated User |
| GET | `/admin/users` | Xem danh sách tài khoản | Admin |
| POST | `/admin/users` | Tạo Staff/Manager | Admin |
| PUT | `/admin/users/{userId}/access` | Quản lý quyền và trạng thái | Admin |
| PUT | `/admin/users/{userId}/password` | Đặt lại mật khẩu Staff/Manager | Admin |

### 3.3. Ma trận phân quyền

| Chức năng | Guest | Customer | Staff | Manager | Admin |
|---|---|---|---|---|---|
| Xem phim và lịch chiếu | Có | Có | Có | Có | Có |
| Đăng nhập Google | Có | Có | Không | Không | Không |
| Giữ ghế và đặt vé | Có | Có | Không | Không | Không |
| Xem lịch sử đặt vé cá nhân | Không | Own | Không | Không | Không |
| Tra cứu đơn bằng mã đặt chỗ | Có mã | Có mã | Có mã | Có mã | Có mã |
| Xem suất chiếu vận hành | Không | Không | Cinema | Cinema | All |
| Xem danh sách khán giả | Không | Không | Cinema | Cinema | All |
| Soát vé | Không | Không | Cinema | Cinema | All |
| Quản lý suất chiếu | Không | Không | Không | Cinema | All |
| Xem báo cáo doanh thu | Không | Không | Không | Cinema | All |
| Quản lý tài khoản | Không | Không | Không | Không | All |
| Cập nhật hồ sơ cá nhân | Không | Own | Own | Own | Own |
| Thay đổi mật khẩu | Không | Own | Own | Own | Own |
| Reset mật khẩu Staff/Manager | Không | Không | Không | Không | All |

Trong đó:

- `Own`: Chỉ tài nguyên thuộc chính người dùng.
- `Cinema`: Chỉ tài nguyên thuộc rạp được phân công.
- `All`: Phạm vi toàn hệ thống.

### 3.4. Phân quyền phía server

Core API sử dụng:

- `authenticate`: Xác thực Access JWT.
- `optionalAuthenticate`: Xác thực khi request có Access JWT.
- `authorize`: Kiểm tra role.
- `cinemaScope`: Xác định phạm vi rạp.
- `assertCinemaScope`: Kiểm tra tài nguyên thuộc phạm vi rạp.
- `scopeToCinema`: Giới hạn truy vấn theo rạp.

Core phải kiểm tra role, trạng thái tài khoản, auth_version và cinema scope từ dữ liệu phía server.

Không tin tưởng role, userId hoặc cinemaId do frontend tự khai báo để cấp quyền.

---

## 4. Database

Auth Module sử dụng các bảng thuộc schema `cinema_core`.

| Bảng | Mục đích |
|---|---|
| `users` | Lưu tài khoản và thông tin xác thực. |
| `refresh_sessions` | Quản lý refresh token family và rotation. |
| `email_tokens` | Lưu token xác thực email và đặt lại mật khẩu. |
| `google_login_challenges` | Quản lý nonce challenge dùng một lần. |
| `outbox_events` | Lưu sự kiện gửi email và hỗ trợ retry. |

### 4.1. Bảng users

Các trường liên quan:

| Trường | Kiểu dữ liệu | Mô tả |
|---|---|---|
| id | UUID | Khóa chính. |
| email | TEXT | Email duy nhất đã chuẩn hóa. |
| password_hash | TEXT | Mật khẩu được hash bằng bcrypt. |
| full_name | TEXT | Họ tên người dùng. |
| phone | TEXT | Số điện thoại, có thể NULL. |
| role | TEXT | customer, staff, manager hoặc admin. |
| cinema_id | UUID | Rạp được phân công. |
| email_verified_at | TIMESTAMPTZ | Thời điểm xác thực email. |
| disabled_at | TIMESTAMPTZ | Thời điểm khóa tài khoản. |
| auth_version | INTEGER | Phiên bản xác thực. |
| created_at | TIMESTAMPTZ | Thời điểm tạo tài khoản. |
| google_sub | TEXT | Định danh Google, có thể NULL. |

Ràng buộc:

- Email là UNIQUE và được chuẩn hóa.
- `google_sub` là UNIQUE.
- `google_sub` chỉ được khác NULL đối với Customer.
- Staff/Manager bắt buộc có cinema_id.
- Customer/Admin không có cinema_id.
- Password hash không được NULL.
- auth_version tối thiểu bằng 1.

### 4.2. Bảng refresh_sessions

Các trường chính:

- `id`
- `user_id`
- `family_id`
- `token_hash`
- `expires_at`
- `used_at`
- `revoked_at`

Refresh token thô không được lưu trực tiếp trong database.

### 4.3. Bảng email_tokens

Hỗ trợ hai mục đích:

| Purpose | Thời hạn |
|---|---|
| verify_email | 24 giờ |
| reset_password | 30 phút |

Token được tạo ngẫu nhiên, lưu dưới dạng hash và chỉ được sử dụng thành công một lần.

Không sử dụng purpose `activate_staff`.

### 4.4. Bảng google_login_challenges

| Trường | Kiểu dữ liệu | Ràng buộc |
|---|---|---|
| nonce_hash | TEXT | PRIMARY KEY, SHA-256 dạng 64 ký tự hex |
| expires_at | TIMESTAMPTZ | NOT NULL, có index |

Quy tắc:

- Challenge có thời hạn 5 phút.
- Challenge chỉ được consume một lần.
- Không lưu challenge token thô trong database.
- Challenge còn hạn được consume nguyên tử bằng transaction.
- Challenge hết hạn được dọn dẹp khi cấp challenge mới.
- Challenge đã consume không được khôi phục nếu bước đăng nhập tiếp theo thất bại.
- Role `cinema_core_app` có quyền SELECT, INSERT và DELETE trên bảng.

### 4.5. Google OAuth migrations

| Migration | Nội dung |
|---|---|
| `006_google_auth.sql` | Bổ sung google_sub và các ràng buộc UNIQUE, Customer-only. |
| `007_google_login_challenges.sql` | Tạo bảng challenge, index và cấp quyền runtime. |

Hai migration được bổ sung vào `database/migrate-w3.mjs` theo thứ tự sau migration 005.

Migration runner Week 3 chỉ được sử dụng trên database test cô lập. Production migration cần được N2/N5 phối hợp thực hiện.

---

## 5. Quản lý mật khẩu

- Mật khẩu tối thiểu 8 ký tự.
- Mật khẩu tối đa 72 byte UTF-8.
- Validation bằng Zod.
- Hash bằng bcrypt.
- Không lưu hoặc ghi log mật khẩu thô.
- Không trả password_hash qua API.
- Không gửi mật khẩu Staff/Manager qua email.

Customer được tạo bằng Google có password hash của một mật khẩu ngẫu nhiên không được cung cấp cho người dùng.

Customer có thể thiết lập mật khẩu thông qua chức năng quên mật khẩu hiện có.

Khi đổi hoặc đặt lại mật khẩu:

1. Cập nhật password_hash.
2. Tăng auth_version.
3. Thu hồi toàn bộ refresh token family của tài khoản.
4. Vô hiệu hóa reset token cũ chưa sử dụng.
5. Yêu cầu đăng nhập lại.

Các thao tác được thực hiện trong transaction.

---

## 6. Access Token

Access Token sử dụng JWT.

| Thuộc tính | Giá trị |
|---|---|
| Thuật toán | HS256 |
| Thời hạn | 900 giây |
| Issuer mặc định | cinema-core |
| Audience mặc định | cinema-web |
| Vị trí lưu frontend | Memory |
| Header | Authorization: Bearer token |

Core kiểm tra:

- Chữ ký.
- Thuật toán.
- Issuer.
- Audience.
- Expiration.
- User ID.
- auth_version.
- Trạng thái tài khoản.
- Role và cinema scope.

Không lưu Access Token vào localStorage.

Access Token của Google không được sử dụng để thay thế Access JWT của hệ thống.

---

## 7. Refresh Token

Refresh Token được sinh bằng 32 byte ngẫu nhiên, mã hóa base64url và lưu hash SHA-256 trong database.

### 7.1. Chính sách

- Refresh family có thời hạn tuyệt đối 7 ngày.
- Refresh token được rotate sau mỗi lần sử dụng thành công.
- Không gia hạn thời điểm hết hạn tuyệt đối của family.
- Token cũ được đánh dấu used_at.
- Reuse token cũ làm thu hồi toàn bộ family.
- Refresh rotation được thực hiện trong transaction.
- Tài khoản bị khóa không được refresh.

### 7.2. Refresh Cookie

```http
Set-Cookie: refresh_token=<token>; Path=/api/v1/auth; HttpOnly; Secure; SameSite=Strict
```

Refresh token không được trả trong response JSON.

Refresh và Logout yêu cầu Origin khớp WEB_ORIGIN.

---

## 8. Đăng nhập bằng email và mật khẩu

Endpoint:

```http
POST /api/v1/auth/login
```

Request:

```json
{
  "email": "customer@example.test",
  "password": "example-password"
}
```

Quy trình:

1. Validate request.
2. Chuẩn hóa email.
3. Tìm tài khoản.
4. Kiểm tra mật khẩu bằng bcrypt.
5. Kiểm tra trạng thái và chính sách xác thực email.
6. Cấp Access JWT.
7. Tạo refresh session.
8. Trả refresh cookie và User DTO.

Response thành công:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "accessToken": "<access-token>",
    "expiresIn": 900,
    "user": {
      "id": "00000000-0000-4000-8000-000000000001",
      "fullName": "Customer",
      "email": "customer@example.test",
      "phone": null,
      "role": "customer",
      "cinemaId": null,
      "emailVerified": true,
      "disabled": false
    }
  }
}
```

Staff/Manager active do Admin tạo không bị chặn bởi bước xác thực email dành cho Customer.

---

## 9. Đăng ký và đăng nhập bằng Google

Google Sign-In sử dụng Google Identity Services kết hợp với Google ID Token verification tại Core API.

Chức năng chỉ hỗ trợ Customer và sử dụng chung hệ thống quản lý phiên với đăng nhập bằng mật khẩu.

Không yêu cầu Google Client Secret trong luồng xác thực Google ID Token hiện tại.

### 9.1. Luồng tổng quát

```mermaid
sequenceDiagram
    actor User
    participant Web as Frontend
    participant Core as Core API
    participant Google
    participant DB as PostgreSQL

    User->>Web: Mở trang đăng nhập
    Web->>Core: POST /auth/google/challenge
    Core->>DB: Lưu nonce hash và expiry
    Core-->>Web: Nonce + challenge cookie
    User->>Web: Chọn đăng nhập Google
    Web->>Google: Google Sign-In với nonce
    Google-->>Web: Google ID Token
    Web->>Core: POST /auth/google + credential
    Core->>Google: Xác minh Google ID Token
    Core->>DB: Consume challenge
    Core->>DB: Tìm hoặc tạo Customer
    Core->>DB: Tạo refresh session
    Core-->>Web: Access JWT + Refresh Cookie
    Web-->>User: Đăng nhập thành công
```

### 9.2. Cấp Google Challenge

Endpoint:

```http
POST /api/v1/auth/google/challenge
```

Quy trình:

1. Kiểm tra Origin.
2. Kiểm tra rate limit.
3. Sinh challenge token bằng 32 byte ngẫu nhiên.
4. Tạo nonce bằng SHA-256 của challenge token.
5. Lưu nonce hash và thời hạn vào PostgreSQL.
6. Thiết lập challenge cookie.
7. Trả nonce cho frontend.

Response thành công:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "nonce": "<sha256-hex>",
    "expiresIn": 300
  }
}
```

Challenge cookie:

```http
Set-Cookie: __Host-google_login_challenge=<token>; Path=/; Max-Age=300; HttpOnly; Secure; SameSite=Strict
```

Frontend không cần đọc challenge token từ cookie.

Frontend sử dụng nonce được trả về khi khởi tạo Google Sign-In.

### 9.3. Xác thực Google ID Token

Endpoint:

```http
POST /api/v1/auth/google
```

Request:

```json
{
  "credential": "<google-id-token>"
}
```

Core sử dụng `google-auth-library` để xác minh Google ID Token.

Các thông tin được kiểm tra:

- Chữ ký của Google.
- Issuer.
- Audience khớp GOOGLE_CLIENT_ID.
- Expiration.
- Google subject (`sub`).
- Email.
- email_verified.
- Nonce.

Chỉ chấp nhận email mà Google có thẩm quyền xác minh:

- Địa chỉ Gmail.
- Tài khoản Google Workspace có claim hd phù hợp.

Không tự động tin cậy địa chỉ email bên thứ ba chỉ dựa trên email_verified.

### 9.4. Chống replay

Sau khi xác minh Google ID Token:

1. Core đọc challenge cookie.
2. Tính SHA-256 từ challenge token.
3. Đối chiếu kết quả với nonce trong Google ID Token.
4. Consume challenge còn hạn trong database.
5. Từ chối nếu challenge không tồn tại, hết hạn, đã sử dụng hoặc không khớp.

Challenge được consume nguyên tử.

Hai request sử dụng cùng challenge không thể cùng thành công.

Challenge không được khôi phục nếu các bước đăng nhập tiếp theo thất bại.

Frontend phải yêu cầu challenge mới khi thử lại.

### 9.5. Tạo Customer mới

Nếu google_sub chưa tồn tại:

1. Kiểm tra email chưa được sử dụng.
2. Tạo Customer mới.
3. Lưu google_sub từ Google ID Token.
4. Lưu email đã chuẩn hóa.
5. Lưu full_name.
6. Tạo bcrypt password hash của giá trị ngẫu nhiên.
7. Đánh dấu email_verified_at.
8. Tạo phiên đăng nhập.

Customer mới không cần thực hiện lại luồng gửi email xác thực.

### 9.6. Đăng nhập Customer đã tồn tại

Nếu google_sub đã tồn tại:

- Tìm tài khoản theo google_sub.
- Kiểm tra role là Customer.
- Kiểm tra tài khoản không bị khóa.
- Tạo phiên đăng nhập mới.

Không tạo trùng Customer sau mỗi lần đăng nhập Google.

### 9.7. Xử lý email trùng

Nếu email đã được sử dụng bởi tài khoản khác nhưng chưa liên kết với google_sub tương ứng:

- Không tự động liên kết tài khoản.
- Không ghi đè google_sub.
- Không ghi đè mật khẩu.
- Không cấp phiên đăng nhập.
- Trả HTTP 409 đối với xung đột Customer.

Tài khoản vận hành không được đăng nhập Google và bị từ chối theo chính sách phân quyền.

### 9.8. Quản lý phiên sau Google Login

Sau khi Google Login thành công:

- Access Token được Core phát hành.
- Refresh Token được Core phát hành.
- Session được lưu trong refresh_sessions.
- Refresh Token rotation hoạt động như login mật khẩu.
- Logout hoạt động như login mật khẩu.
- auth_version và session revocation được giữ nguyên.

Không lưu Google ID Token, Google Access Token hoặc Google Refresh Token vào database.

### 9.9. Rate limiting

- Google Challenge sử dụng rate limiter riêng.
- Google Login sử dụng chung login limiter với đăng nhập mật khẩu.
- Hai endpoint yêu cầu Origin hợp lệ.
- Request vượt giới hạn bị trả HTTP 429.

---

## 10. Refresh và Logout

### 10.1. Refresh

```http
POST /api/v1/auth/refresh
```

Quy trình:

1. Kiểm tra Origin và refresh cookie.
2. Hash refresh token.
3. Tìm refresh session.
4. Kiểm tra thời hạn và trạng thái.
5. Kiểm tra người dùng.
6. Phát hiện token reuse.
7. Rotate refresh token.
8. Cấp Access JWT mới.
9. Trả refresh cookie mới.

Nếu phát hiện token reuse, Core thu hồi toàn bộ refresh family.

### 10.2. Logout

```http
POST /api/v1/auth/logout
```

Quy trình:

1. Kiểm tra Origin và refresh cookie.
2. Thu hồi refresh family hiện tại.
3. Xóa refresh cookie.
4. Frontend xóa Access Token và trạng thái phiên.

Access JWT đã cấp trước logout có thể còn hiệu lực đến expiration, tối đa 15 phút.

---

## 11. Email Verification và Password Reset

### 11.1. Đăng ký Customer

```http
POST /api/v1/auth/register
```

Core:

- Validate thông tin đăng ký.
- Hash mật khẩu.
- Tạo Customer chưa xác thực email.
- Tạo verify_email token.
- Tạo Auth Outbox event trong cùng transaction.

### 11.2. Xác thực email

```http
POST /api/v1/auth/email-verifications
```

Token hợp lệ được sử dụng để cập nhật email_verified_at và đánh dấu token đã sử dụng.

### 11.3. Gửi lại email xác thực

```http
POST /api/v1/auth/email-verification-requests
```

- Trả HTTP 202.
- Chỉ gửi email cho Customer hợp lệ chưa xác thực.
- Vô hiệu hóa token cũ.
- Tạo token mới có thời hạn 24 giờ.
- Tạo outbox event trong cùng transaction.

### 11.4. Yêu cầu đặt lại mật khẩu

```http
POST /api/v1/auth/password-reset-requests
```

- Không tiết lộ sự tồn tại của tài khoản.
- Chỉ tạo reset token cho Customer đủ điều kiện.
- Token có thời hạn 30 phút.
- Gửi email thông qua Notification Service.

### 11.5. Đặt lại mật khẩu

```http
POST /api/v1/auth/password-resets
```

Khi token hợp lệ:

- Cập nhật password_hash.
- Đánh dấu token đã sử dụng.
- Tăng auth_version.
- Thu hồi toàn bộ refresh family.

Quy trình được thực hiện nguyên tử bằng transaction.

---

## 12. Admin quản lý Staff và Manager

### 12.1. Tạo tài khoản

```http
POST /api/v1/admin/users
```

Request mẫu:

```json
{
  "email": "staff@example.test",
  "fullName": "Nhân viên",
  "role": "staff",
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "password": "example-password"
}
```

- Chỉ Admin được thực hiện.
- Role chỉ được là staff hoặc manager.
- Cinema ID phải hợp lệ và thuộc rạp active.
- Mật khẩu phải đạt chính sách bảo mật.
- Tài khoản được tạo ở trạng thái active.
- Không sử dụng activation token.
- Không gửi mật khẩu qua email.
- Không cần xác thực email trước login.

### 12.2. Quản lý quyền

```http
PUT /api/v1/admin/users/{userId}/access
```

Admin có thể:

- Chuyển Staff thành Manager và ngược lại.
- Thay đổi rạp được phân công.
- Khóa hoặc mở khóa tài khoản theo chính sách.

Không chuyển Customer thành tài khoản vận hành hoặc ngược lại.

Bảo vệ Admin active cuối cùng.

Thay đổi role, cinema scope hoặc trạng thái bảo mật làm tăng auth_version và thu hồi session liên quan.

### 12.3. Admin đặt lại mật khẩu

```http
PUT /api/v1/admin/users/{userId}/password
```

- Chỉ hỗ trợ Staff/Manager.
- Không cần mật khẩu hiện tại của target.
- Không tự động mở khóa tài khoản.
- Không làm mất phiên của Admin thực hiện thao tác.
- Tăng auth_version và thu hồi session của target.

### 12.4. Người dùng đổi mật khẩu

```http
PUT /api/v1/me/password
```

- Yêu cầu mật khẩu hiện tại.
- Kiểm tra bcrypt.
- Validate mật khẩu mới.
- Cập nhật password_hash trong transaction.
- Tăng auth_version.
- Thu hồi refresh family.
- Vô hiệu reset token cũ.
- Yêu cầu đăng nhập lại.

---

## 13. Tích hợp Notification Service

Auth Module sử dụng Notification Service cho:

| Template | Mục đích |
|---|---|
| verify_email | Xác thực email Customer |
| reset_password | Đặt lại mật khẩu Customer |

Template ticket_issued thuộc Booking/Ticket Module.

### 13.1. Auth Outbox

Khi tạo email token, Core tạo outbox event trong cùng transaction.

Email action URL được mã hóa bằng AES-256-GCM với CORE_OUTBOX_KEY.

Cấu hình mã hóa:

- Key base64 decode đúng 32 byte.
- IV ngẫu nhiên 12 byte.
- Authentication tag 16 byte.
- AAD: cinema:email-action:v1:<outboxId>:<template>.
- Không lưu token thô hoặc action URL plaintext.
- Không ghi secret vào log.
- Giữ nguyên CORE_OUTBOX_KEY khi còn job cần retry.

### 13.2. Core-to-Notification authentication

Core gửi request:

```http
POST /api/v1/internal/notifications
```

Headers:

```http
X-API-Key: <core-notification-api-key>
Authorization: Bearer <service-jwt>
Idempotency-Key: <outbox-event-id>
```

Service JWT sử dụng:

- Ed25519 / EdDSA.
- Issuer mặc định cinema-services.
- Audience cinema-notification.
- Scope notifications:send.
- Thời hạn tối đa 60 giây.

Service JWT và User Access JWT không được sử dụng thay thế cho nhau.

### 13.3. Retry và recovery

Auth Outbox Worker:

- Khôi phục processing job về pending khi Core khởi động.
- Kiểm tra email token còn hiệu lực trước khi gửi.
- Xử lý claim job trong transaction.
- Giữ nguyên job khi truy vấn token gặp lỗi.
- Retry các lỗi tạm thời sau 5, 30 và 120 giây.
- Sử dụng cùng Idempotency-Key khi retry.
- Xử lý HTTP 202 bằng cách kiểm tra lại job theo Retry-After.
- Dừng khi token hết hạn hoặc vượt replay window 23 giờ.
- Xóa encrypted envelope khi job kết thúc.
- Không log token, plaintext URL hoặc secret.

Chỉ chạy một Core Worker trên cấu hình triển khai hiện tại.

Dừng Core và Notification Service đang chạy trước khi thực hiện PostgreSQL integration test trên database test tương ứng.

---

## 14. HTTP Status

| Status | Ý nghĩa |
|---|---|
| 200 | Thực hiện thành công. |
| 201 | Tạo tài khoản nhân viên thành công. |
| 202 | Chấp nhận yêu cầu đăng ký hoặc gửi email. |
| 400 | JSON hoặc request không hợp lệ. |
| 401 | Thông tin xác thực, token hoặc challenge không hợp lệ. |
| 403 | Không đủ quyền, Origin không hợp lệ hoặc tài khoản không active. |
| 404 | Tài nguyên không tồn tại. |
| 409 | Xung đột nghiệp vụ hoặc email đã được sử dụng. |
| 413 | Request body vượt giới hạn. |
| 422 | Validation thất bại. |
| 429 | Vượt rate limit. |
| 500 | Lỗi nội bộ. |

Các endpoint sử dụng HTTP status, response envelope và error code theo OpenAPI.

Không trả stack trace hoặc thông tin database trong response lỗi.

---

## 15. Cấu hình môi trường

### 15.1. Core API

Bổ sung vào file `.env`:

```env
GOOGLE_CLIENT_ID=
```

Google Client ID phải là OAuth Client ID loại Web application.

Các cấu hình Auth và Notification liên quan:

| Biến | Mục đích |
|---|---|
| GOOGLE_CLIENT_ID | Google OAuth Web Client ID |
| WEB_ORIGIN | Origin frontend hợp lệ |
| JWT_ACCESS_SECRET | Khóa ký Access JWT |
| JWT_ISSUER | JWT issuer |
| JWT_AUDIENCE | JWT audience |
| CORE_DATABASE_URL | Kết nối PostgreSQL Core |
| CORE_OUTBOX_KEY | Khóa mã hóa Auth Outbox |
| CORE_TO_NOTIFICATION_API_KEY | API key Core-to-Notification |
| CORE_SERVICE_PRIVATE_KEY | Private key ký Service JWT |
| NOTIFICATION_BASE_URL | Địa chỉ Notification API |

Các secret phải được cấu hình riêng theo môi trường và không commit vào repository.

### 15.2. Frontend

Bổ sung vào `apps/web/.env`:

```env
VITE_GOOGLE_CLIENT_ID=
```

Giá trị phải khớp với GOOGLE_CLIENT_ID của Core.

Nếu không cấu hình VITE_GOOGLE_CLIENT_ID:

- Không hiển thị Google Sign-In.
- Đăng nhập bằng email và mật khẩu vẫn hoạt động.

Không đưa Google Client Secret, token, mật khẩu hoặc private key vào biến VITE_*.

### 15.3. Google Cloud

1. Tạo Google Cloud Project.
2. Cấu hình Google Auth Platform.
3. Cấu hình Branding và Audience.
4. Tạo OAuth Client ID loại Web application.
5. Thêm Authorized JavaScript origins.
6. Sao chép Client ID vào cấu hình Core và Frontend.

Ví dụ môi trường local:

```text
http://localhost
http://localhost:5173
```

Môi trường production sử dụng origin HTTPS thực tế của frontend.

Không cần Google Client Secret cho luồng Google ID Token hiện tại.

---

## 16. Chạy local

Cài dependencies:

```bash
npm ci
npm --prefix apps/web ci
```

Khởi động PostgreSQL:

```bash
docker compose up -d db
```

Chuẩn bị database đã áp dụng đầy đủ migration theo hướng dẫn của N2.

Khởi động Core API:

```bash
npm run dev:api
```

Khởi động frontend tại terminal khác:

```bash
npm --prefix apps/web run dev
```

Nếu kiểm tra các chức năng gửi email hoặc thanh toán, khởi động thêm các service liên quan theo cấu hình local.

Frontend gọi Core API thông qua same-origin proxy.

---

## 17. Kiểm thử

### 17.1. Backend unit test

```bash
npx vitest run services/api/test/auth-google.test.js
```

Phạm vi:

- Tạo Customer lần đầu bằng Google.
- Đăng nhập lại Customer đã tồn tại.
- Google ID Token không hợp lệ.
- Email chưa được Google xác thực.
- Email trùng tài khoản cũ.
- Tài khoản Staff/Manager/Admin.
- Tài khoản bị khóa.
- Challenge thiếu, hết hạn hoặc không phù hợp.
- Challenge đã được sử dụng.
- Origin validation.
- HTTP rate limiting.
- Quản lý refresh session.

Google verifier được giả lập trong unit test.

### 17.2. Contract test

```bash
npx vitest run services/api/test/auth-users-schema.test.js
```

Kiểm tra:

- Zod schema.
- Auth và Users metadata.
- Số lượng Auth route.
- HTTP response status.
- Operation ID.
- OpenAPI security metadata.
- Không trùng method/path.

### 17.3. Frontend test

```bash
npm --prefix apps/web run test -- src/features/auth/google-login.test.jsx
```

Phạm vi:

- Hiển thị Google Sign-In khi có cấu hình.
- Ẩn Google Sign-In khi không có cấu hình.
- Cấp nonce challenge.
- Không gửi request challenge trùng không cần thiết.
- Xử lý Google Login thành công.
- Xử lý challenge lỗi và thử lại.
- Xử lý email trùng.
- Xử lý lỗi Google SDK.
- Không ảnh hưởng luồng đăng nhập mật khẩu.

### 17.4. PostgreSQL integration test

Database test phải:

- Được chạy local.
- Có tên kết thúc bằng `_test`.
- Được áp dụng đầy đủ migration.
- Tách biệt với database development và production.

Ví dụ chuẩn bị database mới trên Windows PowerShell:

```powershell
docker compose up -d db

docker compose exec -T db createdb -U cinema_local cinema_google_test

$env:NODE_ENV = "test"

$env:DATABASE_URL = "postgresql://cinema_local:cinema_local@127.0.0.1:15432/cinema_google_test"

$env:TEST_DATABASE_URL = $env:DATABASE_URL

node database/migrate-w3.mjs
```

Chỉ tạo database nếu chưa tồn tại. Không chạy lại toàn bộ migration trên database đã có schema nhưng chưa có lịch sử migration tương ứng.

Chạy Google OAuth integration:

```bash
npx vitest run services/api/test/auth-google.postgres.test.js
```

Phạm vi:

- Tạo Customer và refresh session trên PostgreSQL thật.
- UNIQUE constraint của google_sub.
- Không tạo trùng Customer.
- Concurrent Google Login.
- Consume challenge nguyên tử.
- Chống replay.
- Xử lý email trùng.
- Refresh và Logout.
- Từ chối tài khoản bị khóa.

Google verifier được giả lập trong integration test; database và transaction là thật.

### 17.5. Auth regression integration

Chuẩn bị thêm Notification database test đã áp dụng migration và cấu hình:

```env
TEST_DATABASE_URL=
NOTIFICATION_TEST_DATABASE_URL=
```

Sau đó chạy:

```bash
npx vitest run --no-file-parallelism services/api/test/auth-postgres.integration.test.js
```

Kiểm tra các chức năng Auth hiện có không bị ảnh hưởng bởi Google OAuth.

Các test phụ thuộc database bị SKIP khi thiếu cấu hình không được tính là PASS.

### 17.6. Regression toàn hệ thống

```bash
npm run contracts:generate
npm run contracts:check
npm run contracts:lint

npm test
npm run test:web

npm --prefix apps/web run build

npm run check:secrets
git diff --check
```

### 17.7. Manual Google Sign-In

- [ ] Hiển thị nút đăng nhập Google.
- [ ] Cấp challenge thành công.
- [ ] Đăng nhập Google lần đầu.
- [ ] Tạo đúng một Customer.
- [ ] Đăng nhập lại cùng Google account.
- [ ] Không tạo Customer trùng.
- [ ] Tải lại trang vẫn giữ phiên hợp lệ.
- [ ] Đăng xuất thành công.
- [ ] Đăng nhập mật khẩu vẫn hoạt động.
- [ ] Email trùng tài khoản cũ bị từ chối.
- [ ] Tài khoản bị khóa không được đăng nhập.
- [ ] Không hiển thị token hoặc secret trong log.

---

## 18. Triển khai Production

### 18.1. Database — N2/N5

Áp dụng các migration theo thứ tự sau migration 005:

1. `database/006_google_auth.sql`
2. `database/007_google_login_challenges.sql`

Kiểm tra:

- Cột users.google_sub.
- UNIQUE constraint.
- Customer-only CHECK constraint.
- Bảng google_login_challenges.
- Index expires_at.
- Quyền truy cập của cinema_core_app.

Không chạy trực tiếp migration runner dành cho test trên Supabase.

Không chạy lại migration cũ đã được áp dụng.

### 18.2. Render Core — N5

Cập nhật environment variable:

```env
GOOGLE_CLIENT_ID=
```

Đồng thời bảo đảm WEB_ORIGIN khớp origin frontend production.

Deploy Core sau khi database migration thành công.

### 18.3. Vercel Frontend — N5

Cập nhật environment variable:

```env
VITE_GOOGLE_CLIENT_ID=
```

Giá trị phải khớp GOOGLE_CLIENT_ID của Core.

Rebuild và redeploy frontend.

Giữ nguyên same-origin API routing qua `/api/v1`.

### 18.4. Google Cloud

Thêm domain frontend production vào Authorized JavaScript origins.

Không cấu hình origin chứa path hoặc query string.

Kiểm tra Audience và test users theo trạng thái của ứng dụng.

### 18.5. Kiểm tra sau triển khai

- [ ] Database migration thành công.
- [ ] Core Health Check thành công.
- [ ] Google Challenge trả HTTP 200.
- [ ] Google Login trả HTTP 200.
- [ ] Customer được lưu đúng trong database.
- [ ] Refresh Token hoạt động.
- [ ] Logout hoạt động.
- [ ] Đăng nhập mật khẩu vẫn hoạt động.
- [ ] Email verification và password reset vẫn hoạt động.
- [ ] Không có secret trong frontend bundle hoặc log.

---

## 19. Bảo mật

- Xác minh Google ID Token tại Backend.
- Kiểm tra audience và issuer.
- Không tin tưởng dữ liệu tài khoản do frontend khai báo.
- Sử dụng google_sub làm định danh Google ổn định.
- Không tự động account linking theo email.
- Sử dụng nonce challenge dùng một lần.
- Sử dụng transaction để chống replay và race condition.
- Sử dụng HttpOnly, Secure và SameSite=Strict cookies.
- Kiểm tra Origin.
- Áp dụng rate limiting.
- Hash mật khẩu bằng bcrypt.
- Hash refresh token bằng SHA-256.
- Áp dụng refresh token rotation.
- Thu hồi refresh family khi phát hiện reuse.
- Kiểm tra auth_version và trạng thái tài khoản.
- Phân quyền theo role, cinema scope và ownership.
- Mã hóa email action trong Auth Outbox.
- Không lưu Access Token vào localStorage.
- Không lưu Google ID Token trong database.
- Không ghi credential, token hoặc secret vào log.
- Không commit file môi trường chứa secret.

---

## 20. Trạng thái triển khai

### Đã triển khai

- [x] Đăng ký Customer.
- [x] Xác thực email.
- [x] Đăng nhập bằng mật khẩu.
- [x] Đăng ký và đăng nhập bằng Google.
- [x] Google ID Token verification.
- [x] Google nonce challenge.
- [x] Chống replay.
- [x] Database migration Google OAuth.
- [x] Access Token và Refresh Token.
- [x] Refresh Token rotation.
- [x] Logout.
- [x] Password reset.
- [x] Profile management.
- [x] Admin quản lý Staff/Manager.
- [x] Role và cinema scope.
- [x] Auth Outbox và Notification integration.
- [x] Backend unit test.
- [x] Frontend test.
- [x] PostgreSQL Auth regression integration.
- [x] Google Sign-In thực tế trên localhost.

### Tiếp tục xác minh

- [ ] Đồng bộ migration trên production.
- [ ] Cấu hình Google OAuth trên Render và Vercel.
- [ ] Kiểm thử Google Sign-In trên production.
- [ ] Lưu minh chứng nghiệm thu production.

Kết quả unit test, integration test và đăng nhập thành công trên localhost không thay thế kiểm thử nghiệm thu production.

---

## 21. Tài liệu tham chiếu

- `contracts/openapi.core.json`
- `contracts/openapi.notification.json`
- `docs/design/api-contract.md`
- `docs/design/database-contract.md`
- `docs/runbooks/configuration.md`
- `docs/runbooks/n5-cloud-readiness.md`
- `docs/runbooks/deploy-free-and-email.md`
- `docs/notes/ac-evidence.md`
- `database/006_google_auth.sql`
- `database/007_google_login_challenges.sql`
- `apps/web/README.md`

Google Identity Services:

https://developers.google.com/identity/gsi/web

Google ID Token verification:

https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
