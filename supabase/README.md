# Cinema Order trên Supabase

Dự án dùng Supabase PostgreSQL cho ba dịch vụ Node.js. Frontend gọi Core API.
Giữ ba schema riêng tư, không thêm vào danh sách schema của Data API.
Đăng nhập Google do Core xử lý. Migration chỉ tạo cấu trúc lưu dữ liệu.

Trong Dashboard → Table Editor, chọn `cinema_core` để xem phim, suất chiếu
và đặt vé. Chọn `cinema_payment` hoặc `cinema_notification` để xem bảng của
từng dịch vụ. Schema `public` có thể trống vì ứng dụng lưu bảng trong ba
schema riêng.

## Cập nhật database đã liên kết

Chạy từ thư mục gốc với Supabase CLI 3.8.0. Trên máy mới, đăng nhập
và liên kết một lần bằng Project Ref trong Dashboard.

```sh
npx supabase@3.8.0 login
npx supabase@3.8.0 link --project-ref <project-ref>
```

Khi có DDL mới trong `database/`, thêm migration mới tương ứng vào
`supabase/migrations/`. Giữ nguyên các phiên bản đã áp dụng.
Kiểm tra tên dự án và danh sách SQL trước khi xác nhận lệnh push.

```sh
npx supabase@3.8.0 db push --remote --dry-run
npx supabase@3.8.0 db push --remote
npx supabase@3.8.0 db push --remote --dry-run
```

Lần cuối phải báo không còn migration chờ. Không reset database cloud,
không chạy lại baseline bằng SQL Editor và không seed lại dữ liệu demo.

## Kết nối backend

Trong Dashboard → Connect, lấy hostname Session pooler cổng 5432.
Dùng URI sau với mật khẩu đã mã hóa URL riêng cho từng role.

```text
postgresql://<role>.<project-ref>:<password>@<pooler-host>:5432/postgres
```

| Biến trong .env ở thư mục gốc | Role | Schema |
| --- | --- | --- |
| CORE_DATABASE_URL | cinema_core_app | cinema_core |
| PAYMENT_DATABASE_URL | cinema_payment_app | cinema_payment |
| NOTIFICATION_DATABASE_URL | cinema_notification_app | cinema_notification |

Trên Render, đặt URI tương ứng vào `DATABASE_URL` của từng dịch vụ và
đặt `DB_SSL_MODE=verify-full`. Không thêm sslmode vào URI. Không commit
`.env`, đặt URI trong biến VITE_* hoặc chia sẻ mật khẩu qua chat.

Với project mới, migration 003 tạo role NOLOGIN. Làm theo
[hướng dẫn cấp quyền và triển khai backend](../docs/runbooks/deploy-free-and-email.md)
để bật LOGIN và đặt mật khẩu. Bỏ qua phần tạo schema nếu đã dùng CLI.
