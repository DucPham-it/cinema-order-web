# Auth và hồ sơ

[Chạy mock và kiểm thử](../../../README.md). Các đường dẫn API dưới đây dùng tiền tố `/api/v1`. Dữ liệu tài khoản đi qua Core. Form dùng React Hook Form và Zod.

| Trang | API | Kết quả cần kiểm tra |
| --- | --- | --- |
| /login | POST /auth/login | Chuyển trang theo role, hiển thị lỗi tài khoản bị khóa |
| /register | POST /auth/register | Kiểm tra họ tên, email và mật khẩu |
| /verify-email | POST /auth/email-verifications | Đọc token từ URL hoặc cho nhập |
| /resend-verification | POST /auth/email-verification-requests | Thông báo gửi lại |
| /forgot-password | POST /auth/password-reset-requests | Yêu cầu đặt lại mật khẩu |
| /reset-password | POST /auth/password-resets | Kiểm tra token và mật khẩu mới |
| /profile | GET và PUT /me | Cập nhật họ tên, điện thoại và cache |
| /account/password | PUT /me/password | Xóa phiên sau khi đổi thành công |

Chạy `npm run test:web` và `npx playwright test n5-forms n5-session n5-states`. Kiểm tra lỗi cạnh ô nhập, focus vào trường sai đầu tiên và trường hợp hai tab đăng nhập khác tài khoản. Mock không gửi email thật.
