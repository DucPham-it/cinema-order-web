# Tickets

Phát hành vé cho đơn đã xác nhận, tạo mã QR và đưa sự kiện gửi vé vào outbox. Dữ liệu vé được trả theo quyền truy cập của đơn. Soát vé do [Operations](../operations/README.md) xử lý.

## Giao diện

Module dùng trong Booking và outbox. DTO vé xuất hiện trong `GET /bookings/:bookingId` và `POST /bookings/lookup`.

## Dữ liệu

`tickets`, `bookings`, `booking_seats` và `outbox_events` trong `cinema_core`.

## Kiểm thử

Chạy từ thư mục gốc.

```sh
npx vitest run services/api/test/tickets-issuance.test.js services/api/test/booking-contracts.test.js services/api/test/booking-lifecycle.postgres.test.js
```
