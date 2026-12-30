# Operations

Trả danh sách khán giả đã phân trang với tên liên hệ được che. Xác nhận mã vé trong cửa sổ soát vé và từ chối lượt dùng lại. Staff và Manager bị giới hạn theo rạp, Admin có phạm vi toàn hệ thống.

## Giao diện

Các đường dẫn HTTP dưới `/api/v1`.

`GET /operations/showtimes/:showtimeId/attendees` và `POST /ticket-check-ins`. Endpoint soát vé áp dụng giới hạn theo tài khoản.

## Dữ liệu

`tickets`, `ticket_check_ins`, `bookings`, `booking_seats`, `showtimes` và `auditoriums`. Việc ghi lượt soát và cập nhật trạng thái vé nằm cùng giao dịch.

## Kiểm thử

Chạy từ thư mục gốc.

```sh
npx vitest run test/check-in-limiter.test.js services/api/test/operations-reporting.test.js services/api/test/operations-reporting-core.postgres.test.js
```
