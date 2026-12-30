# Notification Jobs

## Endpoint và dữ liệu

`POST /api/v1/internal/notifications` nhận job gửi thư. Bảng `cinema_notification.notification_jobs` lưu tiến trình và metadata.

## Thành phần

| File | Trách nhiệm |
|---|---|
| `routes.js` | Nhận request, trả HTTP và header `Retry-After` |
| `service-guard.js` | Kiểm tra API key, chữ ký JWT Ed25519, issuer, audience `cinema-notification`, thời hạn tối đa 60 giây và scope `notifications:send` |
| `service.js` | Kiểm tra Zod, người nhận, origin, quyết định gửi và ghi kết quả |
| `repository.js` | Giao dịch Knex, khóa hàng, cập nhật trạng thái và khôi phục lúc khởi động |
| `delivery-policy.js` | Metadata an toàn, đối chiếu sự kiện và lịch retry |
| `templates.js`, `mail.js` | Dựng HTML, văn bản, PNG và gửi qua SMTP hoặc Resend |

## Mẫu thư

| Template | Dữ liệu | Nội dung |
|---|---|---|
| `verify_email` | `actionUrl` | Xác thực một lần trong 24 giờ |
| `reset_password` | `actionUrl` | Đặt lại mật khẩu một lần trong 30 phút |
| `ticket_issued` | `bookingId`, `bookingCode`, 1–8 vé có `seatLabel` và `qrToken` | Mỗi ghế có một ảnh QR và một mã chữ |

Liên kết phải cùng origin với `MAIL_ACTION_ORIGIN` và không chứa thông tin đăng nhập. Core quản lý hạn dùng và việc tiêu thụ token. Staff và Manager nhận mật khẩu trực tiếp từ Admin, không có email kích hoạt.

QR mã hóa đúng 8 ký tự gốc, ví dụ `K7M9Q3XA`. Bản HTML đặt mã `K7M9-Q3XA` cạnh ảnh PNG nhúng qua Content-ID. Bản văn bản ghép từng ghế với mã và tên tệp. Nếu `bookingCode` là `null`, thư hướng dẫn xem vé trong tài khoản và bỏ dòng mã đặt vé.

## Gửi và khôi phục

Core gửi cùng UUID outbox trong `Idempotency-Key` và cùng payload khi thử lại. Notification đối chiếu template, địa chỉ đã chuẩn hóa và metadata. Thư xác thực hoặc reset lưu `{}`. Vé lưu `bookingId` và `seatLabels` theo đúng thứ tự. Không lưu URL, QR, mã đặt vé hay hash toàn payload. Nếu chỉ credential thay đổi, Notification không thể phát hiện, nên Core phải giữ nguyên payload của cùng sự kiện.

Một giao dịch ngắn chèn theo key duy nhất, khóa job, chuyển sang `processing` và tăng số lượt trước khi gọi provider. DB không giữ khóa hoặc connection trong lúc gửi.

| Phản hồi | Xử lý |
|---|---|
| 200 `sent` | Đã gửi hoặc trả lại kết quả của job đã gửi |
| 202 `processing` | Đang gửi hoặc chưa đến lượt retry. Thăm dò không tăng số lượt |
| 409 `IDEMPOTENCY_MISMATCH` | Metadata khác, không gửi lại |
| 409 `DELIVERY_RETRY_EXHAUSTED` | Job đã thất bại hoặc vượt giới hạn |
| 503 `MAIL_DELIVERY_FAILED` | Provider lỗi hoặc timeout. Core gửi lại đúng key và payload theo lịch |

Core chủ động retry sau 5, 30 và 120 giây, tối đa 4 lượt gửi trong cửa sổ 23 giờ. Resend dùng lại khóa provider tính từ ID sự kiện. Nếu SMTP nhận thư rồi mất kết nối trước khi xác nhận, lần thử tiếp theo có thể tạo thư trùng.

Chỉ chạy một tiến trình Notification. Sau khi tiến trình cũ đã dừng, startup đưa các job `processing` về `pending` trước khi mở cổng HTTP, giữ nguyên ID, số lượt và thời điểm retry. Job `sent` và `failed` giữ nguyên. Nếu ghi DB lỗi sau khi provider nhận thư, job chờ startup recovery. Không thu hồi job đang gửi theo thời gian chờ.

Chạy `npx vitest run services/notification/test test/notification.test.js` từ thư mục gốc. Xem [cấu hình và DB test](../../../README.md).
