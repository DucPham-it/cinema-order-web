# Tra cứu đơn

`LookupPage` phục vụ `/lookup`. Form kiểm tra mã và hiển thị chi tiết, trạng thái và vé qua các component Booking dùng chung.

## API và trạng thái

Gọi `POST /bookings/lookup` qua client với chế độ Guest. Hủy hoặc mô phỏng thanh toán theo quyền đơn, dùng `X-Booking-Code` khi endpoint yêu cầu.

## Kiểm thử

`npm --prefix apps/web run test -- src/features/checkout/booking-flow.test.jsx`
