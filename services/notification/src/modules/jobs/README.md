# Notification Jobs

## Chức năng

Mỗi thư dùng `recipient` và một trong bốn template sau. Link hành động phải thuộc `MAIL_ACTION_ORIGIN`, dùng HTTPS trên cloud và không chứa userinfo.

| Template | Nội dung của data | Mẫu thư cho reviewer |
|---|---|---|
| `verify_email` | `actionUrl` | Mở liên kết để xác thực email trong 24 giờ. |
| `reset_password` | `actionUrl` | Mở liên kết để đặt mật khẩu mới trong 30 phút. |
| `staff_activation` | `actionUrl` | Mở lời mời trong 24 giờ để kích hoạt tài khoản và tự đặt mật khẩu. |
| `ticket_issued` | `bookingId`, `bookingCode`, 1–8 phần tử `tickets` gồm `seatLabel` và `qrToken` | Vé ghế A1 kèm QR PNG. Khách Guest nhận mã đặt vé, Customer có bookingCode bằng null. |

## Endpoint

`POST /api/v1/internal/notifications` nhận một key cho một yêu cầu gửi email. Cùng key và payload đã gửi trả lại 200 với kết quả cũ. Job đang xử lý trả 202. Key cũ với nội dung khác trả 409. Provider lỗi trả 503. Core thử lại cùng payload và key. Thăm dò job đang xử lý không tiêu tốn lượt gửi provider.

## Bảng dữ liệu

`notification_jobs` có key duy nhất, request hash trong `data`, số lượt gửi, thời điểm lần thử kế tiếp và kết quả. Contract đích quy định lease 60 giây, tối đa bốn lượt gồm lần đầu và ba retry. Đối soát thủ công khi vượt cửa sổ replay provider 23 giờ.

## Kiểm thử

Đối chiếu bốn payload với schema và kiểm HTTP 200/202 của ca email vé trên mock. Kiểm thử tích hợp bao gồm origin, recipient demo, key trùng hoặc sai payload, lỗi provider, QR và khôi phục job sau restart theo API-11, DB-06, SEC-07 và QA-01/02. [Fixture và kết quả](../../../../../docs/evidence/payment-notification-smoke.md)
