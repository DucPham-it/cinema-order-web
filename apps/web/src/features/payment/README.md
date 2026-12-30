# Thanh toán mô phỏng

`PaymentPanel` được Checkout nhúng tại `/checkout/payment`. Panel yêu cầu hoặc khôi phục payment ID rồi chạy mô phỏng theo lựa chọn người dùng.

## API và trạng thái

Gọi `POST /bookings/:bookingId/payments` và route con `/:paymentId/simulations`. Sau khi gửi, dùng `BookingStatusCheck` để đọc lại trạng thái đơn. Guest dùng `X-Booking-Code`.

## Kiểm thử

`npm --prefix apps/web run test -- src/features/checkout/booking-flow.test.jsx`
