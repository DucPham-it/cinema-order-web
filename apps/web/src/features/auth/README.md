# Xác thực và hồ sơ

Các trang trong `pages.jsx` phục vụ `/login`, `/register`, `/verify-email`, `/resend-verification`, `/forgot-password`, `/reset-password`, `/profile` và `/account/password`. Form dùng schema trong `validation.js`.

## API và trạng thái

Gọi `/auth/*` và `/me`. Phiên qua Auth Context và client dùng refresh cookie. Google Sign-In dùng challenge trước khi gửi Google ID token.

## Kiểm thử

`npm --prefix apps/web run test -- src/features/auth`
