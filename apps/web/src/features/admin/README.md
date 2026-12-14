# Quản lý tài khoản nhân viên

[Chạy mock và kiểm thử](../../../README.md). Chỉ Admin được mở hai route này. Core quản lý dữ liệu tài khoản và rạp qua `/api/v1`.

- `/admin/users/new` lấy danh sách rạp từ `GET /cinemas` và tạo Staff hoặc Manager bằng `POST /admin/users`. Cần mật khẩu ban đầu. Nhân viên có thể đăng nhập trực tiếp.
- `/admin/users/password` gọi `PUT /admin/users/{userId}/password`. Đặt lại mật khẩu cho nhân viên thành công vẫn giữ phiên Admin.

Chạy `npm run test:web` và `npx playwright test n5-forms n5-responsive`. Kiểm tra danh sách rạp rỗng, lỗi form, xóa mật khẩu đã nhập và điều hướng theo role.
