# Lịch sử và chi tiết đơn

`BookingHistoryPage` và `BookingDetailPage` phục vụ `/me/bookings` và `/me/bookings/:bookingId`. `BookingDetails`, `BookingSummary` và `useBookingShowtime` dùng chung với tra cứu và checkout.

## API và trạng thái

TanStack Query quản lý danh sách, chi tiết và polling đối soát. Dùng `GET /me/bookings`, `GET /bookings/:bookingId`, và `POST /bookings/:bookingId/cancellations`.

## Kiểm thử

`npm --prefix apps/web run test -- src/features/checkout/booking-flow.test.jsx`
