# Auth

Quản lý đăng ký, xác thực email, đăng nhập bằng mật khẩu hoặc Google, refresh và đăng xuất. Middleware xác thực access token và áp dụng phân quyền. Email action được ghi vào outbox để gửi lại khi có lỗi tạm thời.

## Giao diện

Các đường dẫn HTTP dưới `/api/v1`.

`POST /auth/{login,register,refresh,logout,google}` và `/auth/google/challenge`. Các endpoint email là `/auth/{email-verifications,email-verification-requests,password-reset-requests,password-resets}`.

## Dữ liệu

`users`, `refresh_sessions`, `email_tokens`, `google_login_challenges`, `outbox_events`. Refresh token đi qua cookie HttpOnly. Google dùng challenge nonce một lần, với Web Client ID khớp giữa Core và frontend.

## Kiểm thử

Chạy từ thư mục gốc. Với Google, bật `GOOGLE_CLIENT_ID` và đăng ký đúng frontend origin trong Google Cloud. Dùng DB PostgreSQL test cô lập cho các suite tích hợp.

```sh
npx vitest run services/api/test/auth-
```
