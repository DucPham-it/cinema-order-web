# Booking

Giữ, đổi và trả ghế trong giao dịch. Core chốt giá, lưu thông tin suất tại thời điểm mua, tạo đơn và phối hợp với Payment để cập nhật hoặc hoàn tiền. Guest tra cứu bằng mã và Customer xem đơn bằng tài khoản.

## Giao diện

Các đường dẫn HTTP dưới `/api/v1`.

`POST /showtimes/:showtimeId/holds`, `PATCH`/`DELETE /holds/:holdId`, `POST /bookings` và `/bookings/lookup`, `GET /bookings/:bookingId` và `/me/bookings`. Các route con của đơn xử lý thanh toán, mô phỏng và hủy. Admin và Manager xem đơn qua `/operations/bookings`.

## Dữ liệu

`holds`, `hold_seats`, `showtime_seats`, `bookings`, `booking_seats`, `booking_combos`, `payment_attempts` và `outbox_events`. Các suite PostgreSQL dùng DB test cô lập.

## Kiểm thử

Chạy từ thư mục gốc.

```sh
npx vitest run services/api/test/booking services/api/test/booking-lifecycle.postgres.test.js
```
