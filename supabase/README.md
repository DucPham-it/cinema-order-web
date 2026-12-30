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
## Đối chiếu lịch sử migration

Từ checkout của SHA chuẩn bị triển khai, xác nhận Project Ref rồi chạy:

```sh
git rev-parse HEAD
npx supabase@3.8.0 migration list --remote
npx supabase@3.8.0 db push --remote --dry-run
```

So sánh hai cột Local và Remote theo **toàn bộ timestamp** trong tên file
ở [migrations/](migrations/). Ví dụ, `20261228001100_community_moderation`
và `20261230001100_payment_create_recovery` là hai phiên bản độc lập.
Supabase còn có migration `20261226000800_cinestar_reference` riêng.
Lịch sử cloud nằm trong `supabase_migrations.schema_migrations`. Các bảng
lịch sử của runner local không xác nhận một phiên bản đã chạy trên cloud.

| Kết quả đối chiếu | Cách xử lý |
|---|---|
| Mọi timestamp khớp và dry-run rỗng | Ghi SHA, Project Ref và kết quả vào bàn giao. |
| Chỉ có ở Local, là phiên bản mới sau bản Remote cuối cùng | Đối chiếu từng file dry-run với phạm vi release. Sau khi xác nhận đúng project và phương án phục hồi, áp dụng các file chờ. |
| Chỉ có ở Remote, có khoảng trống giữa các bản đã áp dụng, hoặc DDL đã tồn tại dù thiếu lịch sử | Dừng trước khi push. Đối chiếu SHA đã deploy, file SQL và schema/dữ liệu thực tế trước khi quyết định cách khôi phục lịch sử. |

Khi đã xác nhận danh sách migration chờ:

```sh
npx supabase@3.8.0 db push --remote
npx supabase@3.8.0 migration list --remote
npx supabase@3.8.0 db push --remote --dry-run
```

Sau khi áp dụng, hai cột phải khớp và dry-run phải rỗng. Giữ nguyên
dữ liệu demo và các timestamp đã triển khai.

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

Với project mới, migration 003 tạo role NOLOGIN. Sau khi xác minh đúng project,
dùng tài khoản quản trị để bật LOGIN và đặt mật khẩu riêng cho từng role. Kiểm
tra phạm vi quyền bằng [verify-runtime-roles.sql](../database/verify-runtime-roles.sql).
Giữ TLS xác thực đầy đủ. Đối chiếu cấu hình dịch vụ với [Render Blueprint](../render.yaml).
