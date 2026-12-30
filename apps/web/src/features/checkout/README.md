# Checkout

`CheckoutPage` điều phối `/checkout`, `/checkout/payment` và `/checkout/ticket`. Booking Context giữ lựa chọn ghế, hold và thông tin phiên. Checkout recovery lưu tham chiếu cần thiết để tải lại đơn.

## API và trạng thái

Đọc combo qua `/cinemas/:cinemaId/combos`, tạo đơn qua `POST /bookings` và dùng [Payment](../payment/README.md) để đối soát. Màn hình kết quả dùng [Tickets](../tickets/README.md).

## Kiểm thử

`npm --prefix apps/web run test -- src/features/checkout/booking-flow.test.jsx`
