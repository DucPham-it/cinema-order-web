# Users

Cho phép người dùng cập nhật hồ sơ và đổi mật khẩu. Admin tạo Staff hoặc Manager, cập nhật phạm vi rạp và trạng thái, hoặc đặt lại mật khẩu.

## Giao diện

Các đường dẫn HTTP dưới `/api/v1`.

`GET`/`PUT /me`, `PUT /me/password`, `GET`/`POST /admin/users`, `PUT /admin/users/:userId/access` và `/admin/users/:userId/password`.

## Dữ liệu

`users`, `cinemas` và `refresh_sessions`. Thay đổi quyền và mật khẩu liên quan tới phiên đăng nhập hiện hành.

## Kiểm thử

Chạy từ thư mục gốc.

```sh
npx vitest run services/api/test/auth-login-profile.test.js services/api/test/users-admin.test.js
```
