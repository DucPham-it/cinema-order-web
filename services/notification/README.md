# Notification Service

Core gọi `POST /api/v1/internal/notifications` để gửi thư xác thực, đặt lại mật khẩu hoặc vé điện tử. Notification chỉ truy cập schema `cinema_notification`. [Module Jobs](src/modules/jobs/README.md) mô tả cách đối chiếu sự kiện và khôi phục sau lỗi.

## Chạy local

Từ thư mục gốc, cấu hình các biến trong `.env`. Giữ API key và khóa riêng ngoài Git.

| Biến | Mục đích |
|---|---|
| `NOTIFICATION_DATABASE_URL`, `NOTIFICATION_PORT` | PostgreSQL và cổng HTTP, mặc định 3002 |
| `CORE_TO_NOTIFICATION_API_KEY` | Chuỗi ngẫu nhiên dùng chung với Core, ít nhất 32 ký tự |
| `CORE_SERVICE_PUBLIC_KEY` hoặc `CORE_SERVICE_PUBLIC_KEY_FILE` | Khóa công khai Ed25519 của Core ở dạng PEM |
| `SERVICE_TOKEN_ISSUER` | Cùng giá trị với Core, mặc định `cinema-services` khi chạy server |
| `MAIL_ACTION_ORIGIN` | Origin của web, mặc định local `http://localhost:5173` |
| `MAIL_TRANSPORT`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | Mailpit dùng `smtp`, `127.0.0.1`, `1025`, `false` |
| `MAIL_FROM`, `MAIL_DEMO_RECIPIENT` | Địa chỉ gửi và địa chỉ duy nhất được nhận thư demo |
| `RESEND_API_KEY` | Chỉ dùng với `MAIL_TRANSPORT=resend` |

DB cần bảng `notification_jobs` theo [Database Contract](../../docs/design/database-contract.md), gồm `created_at`, `provider_message_id` và `last_error_code`. Hai file starter 001 và 002 còn thiếu `last_error_code`. Dùng schema đích do N2 bàn giao. Server kiểm tra cột này trước khi nhận request.

```powershell
docker compose --profile mail up -d mailpit
npm run dev:notification
```

Kiểm tra `GET http://localhost:3002/health`. Xem [inbox Mailpit](http://localhost:8025) để kiểm tra nội dung HTML, bản văn bản và từng mã QR.

## Gửi thư demo

Chạy script trên máy của Core với `CORE_SERVICE_PRIVATE_KEY_FILE`, `CORE_TO_NOTIFICATION_API_KEY`, `MAIL_DEMO_RECIPIENT`, `MAIL_ACTION_ORIGIN` và `NOTIFICATION_BASE_URL=http://localhost:3002/api/v1`. Chỉ script cần khóa riêng. Không cấp khóa riêng cho Notification.

```powershell
npm run demo:email -- verify
npm run demo:email -- reset
$key = [guid]::NewGuid().ToString()
npm run demo:email -- ticket $key
npm run demo:email -- ticket $key
npm run demo:email -- ticket-account
```

Với Mailpit, năm lệnh trên tạo bốn thư. Hai lần gọi `ticket` trả cùng ID, chỉ tạo một thư vé Guest. `ticket-account` kiểm tra vé không có mã đặt vé. Link và mã vé demo dùng dữ liệu giả lập, không đổi mật khẩu hay cho phép vào rạp.

Để thử inbox thật, đổi transport sang `resend`, đặt địa chỉ gửi hợp lệ và cấu hình đúng người nhận thử nghiệm. Khởi động lại service và dùng key mới cho mỗi sự kiện mới. Production yêu cầu Resend, inbox demo và origin HTTPS. Không dùng lại key đã gửi qua Mailpit cho Resend.

## Seed Notification

Sau khi nạp schema Notification theo Database Contract, chạy
[`seed-notification.sql`](../../database/seed-notification.sql) trên DB demo/test
bằng SQL Editor hoặc bằng `psql` từ thư mục gốc repository.

```bash
psql "$NOTIFICATION_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed-notification.sql
```

File chỉ ghi vào `cinema_notification.notification_jobs` với ba fixture lịch sử.
`verify_email` và `ticket_issued` ở trạng thái `sent`, còn `reset_password`
đã hết bốn lượt gửi. Fixture vé dùng UUID của outbox và booking demo số 1,
với metadata `bookingId` và `seatLabels`. Chạy lại giữ các job đã có theo
`idempotency_key`. N2 có thể dùng file này thay block Notification của seed starter
khi tích hợp.

## Kiểm thử

```powershell
npx vitest run services/notification/test
```

Đặt `NOTIFICATION_TEST_DATABASE_URL` trước khi chạy để bật test tích hợp. Dùng PostgreSQL riêng trên `127.0.0.1` hoặc `localhost`, tên DB kết thúc bằng `_test`, không có query string và không chạy chung với tiến trình gửi thư. Test dùng schema Notification đã khởi tạo, không cần seed. Test tạo key riêng, dọn các job của mình và giả lập provider. Khi thiếu biến này, Vitest bỏ qua nhóm PostgreSQL.

### Kết quả kiểm thử ngày 13/12/2026

| Phạm vi | Kết quả |
|---|---|
| Tự động | 51 test Notification đạt, gồm 12 test API với PostgreSQL 17. Provider trong các ca timeout và mất kết nối DB được giả lập. |
| Mailpit trên localhost | 5 request tạo 4 thư. Đã giải mã độc lập cả 4 PNG của hai thư vé và kiểm tra mã chữ, ghế, trường hợp có và không có mã đặt vé. |
| Restart tiến trình thật | Ngắt Notification khi đang chờ SMTP, khởi động lại và kiểm tra job chuyển từ `processing` về `pending` với cùng ID và số lượt. Gửi thành công, restart lần nữa rồi gửi lại cùng key. Mailpit chỉ nhận một thư. |
| Inbox demo Resend | Gửi một thư cho mỗi template. Gọi lại cùng key vé trả 200, tổng cộng 3 lượt gọi provider được chấp nhận. Người nhận xác nhận đủ 3 thư, có QR và mã chữ. |

Xem [OpenAPI](../../contracts/openapi.notification.json) và [hướng dẫn triển khai](../../docs/runbooks/deploy-free-and-email.md).
