# Luồng đặt vé W2-N4

| Route | Feature |
|---|---|
| `/checkout` | Nhận hold qua Booking Context, chọn combo, nhập liên hệ, hiển thị tổng tiền trả về từ Core và mô phỏng thanh toán |
| `/lookup` | Guest tra cứu bằng booking code, xem vé và gửi yêu cầu hủy |
| `/me/bookings` | Customer xem lịch sử theo trang |
| `/me/bookings/:bookingId` | Customer xem đơn, xem vé có quyền truy cập và gửi yêu cầu hủy |

N5 gắn `bookingRoutes` từ [booking-routes.js](booking-routes.js) vào Data Router và thêm liên kết sang `/checkout` sau bước giữ ghế. Các màn hình dùng chung API client, Booking Context, Session Context và TanStack Query. Guest gửi hold token hoặc booking code theo từng endpoint. Mã QR chỉ hiển thị khi đơn `confirmed` và vé `valid`. QR chứa mã canonical. Nút sao chép dùng chuỗi 4-4.

```bash
npm --prefix apps/web run test -- src/features/checkout/booking-flow.test.jsx src/features/tickets/ticket-list.test.jsx
npm run test:e2e -- tests/e2e/booking-flow.spec.js
```

E2E dùng [trang kiểm thử Booking](../../../test/booking-mock.html) với SeatMap và providers của N5. Playwright thay response Core bằng fixture để kiểm soát thời hạn giữ ghế, trạng thái xử lý và dữ liệu Customer/Guest.
