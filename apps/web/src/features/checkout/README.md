# Luồng đặt vé Guest và Customer (N4)

| Route | Feature |
|---|---|
| `/checkout` | Nhận hold qua Booking Context, chọn combo và nhập liên hệ |
| `/checkout/payment` | Hiển thị tổng tiền từ Core và chờ người dùng chọn kết quả thanh toán mô phỏng |
| `/checkout/ticket` | Hiển thị vé điện tử sau khi Core xác nhận đơn. Đơn 0 ₫ được Core xác nhận ngay khi tạo |
| `/lookup` | Guest tra cứu bằng booking code, xem vé và gửi yêu cầu hủy |
| `/me/bookings` | Customer xem lịch sử theo trang |
| `/me/bookings/:bookingId` | Customer xem đơn, xem vé có quyền truy cập và gửi yêu cầu hủy |

N5 gắn `bookingRoutes` từ [booking-routes.js](booking-routes.js) vào Data Router và thêm liên kết sang `/checkout` sau bước giữ ghế. Các màn hình dùng chung API client, Booking Context, Session Context và TanStack Query. Guest gửi hold token hoặc booking code theo từng endpoint. Mã QR chỉ hiển thị khi đơn `confirmed` và vé `valid`. QR chứa mã canonical. Nút sao chép dùng chuỗi 4-4.

## Theo dõi thanh toán và hủy vé

`CheckoutPage` chuẩn bị đơn. `PaymentPanel` gọi Core để tạo và mô phỏng thanh toán. `LookupPage` và các màn lịch sử dùng lại phần chi tiết đơn, theo dõi trạng thái và `TicketList`. Khách vãng lai đọc đơn qua lookup với booking code. Customer đọc đơn và vé của mình qua `/api/v1/me/bookings` và các route đơn tương ứng trong [Booking API](../../../../../services/api/src/modules/booking/README.md).

HTTP 202 chưa xác nhận thanh toán. Nếu Core trả 409 `BOOKING_NOT_PAYABLE` hoặc `PAYMENT_OUTCOME_CONFLICT`, giao diện ngừng nhận thao tác thanh toán và đọc lại đơn. Chỉ trạng thái Core trả về mới quyết định hiển thị vé hay hướng dẫn đặt lại.

[BookingStatusCheck](../bookings/booking-status-check.jsx) đọc ngay sau mô phỏng và chờ 1,5 giây trước lần đọc đầu tiên khi hủy. Các lần kiểm tra tự động giãn dần và có giới hạn để không dùng hết 10 lượt tra cứu Guest/phút/IP. Khi gặp 429, mỗi lần đọc thử lại tối đa hai lần theo `Retry-After` (giây), mặc định 60 giây. Nút **Kiểm tra trạng thái** chỉ đọc đơn, không gửi lại giao dịch hay yêu cầu hủy.

## Kiểm thử

```bash
npm --prefix apps/web run test -- src/features/checkout/booking-flow.test.jsx src/features/tickets/ticket-list.test.jsx
npm run test:e2e -- tests/e2e/booking-flow.spec.js
```

E2E dùng [trang kiểm thử Booking](../../../test/booking-mock.html) với SeatMap và providers của N5. Playwright thay response Core bằng fixture để kiểm soát thời hạn giữ ghế, trạng thái xử lý và dữ liệu Customer/Guest.

[Playwright với API thật](../../../../../tests/e2e-compose/booking-flow.spec.js) giải mã ảnh QR và so sánh với mã từ Core, đồng thời kiểm tra Guest tự thấy trạng thái đã hủy. Xem [cách chạy nhóm Booking trên Compose](../../../../../tests/e2e/README.md).
