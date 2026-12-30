# SeatMap

[Chạy mock và kiểm thử](../../../README.md). Route `/showtimes/:showtimeId/seats` dùng Core `/api/v1`.

`SeatMapPage` dùng TanStack Query để đọc kho ghế, Booking Context cho hold và hook [use-seat-websocket.js](use-seat-websocket.js) để nhận thông báo theo suất. Hook yêu cầu đọc lại SeatMap khi nhận sự kiện, đồng thời GET định kỳ vẫn chạy. Xem [giao thức và kiểm thử WebSocket](../../../../../services/api/src/modules/realtime/README.md).

- Đọc kho ghế qua `GET /showtimes/{showtimeId}/seats` mỗi 3 giây. Tối đa 8 vị trí. Khi rời màn, dừng polling và hủy yêu cầu đang chờ.
- Tạo hold qua `POST /showtimes/{showtimeId}/holds`. Nếu mất phản hồi, thử lại cùng tập ghế trên cùng màn và phiên để gửi lại cùng `Idempotency-Key`. Đổi tập ghế, suất hoặc phiên sẽ dùng key khác. Key chỉ nằm trong RAM, không hỗ trợ phục hồi khi tải lại trang.
- Đổi ghế qua `PATCH /holds/{holdId}` với `seatIds` và `expectedVersion`. Không cấp lại key POST. Nếu ghế mới không còn trống, khôi phục lựa chọn đã xác nhận. Nếu server báo hết hạn, hold không hoạt động hoặc xung đột phiên bản, bỏ dữ liệu cũ và dừng PATCH. API hiện chưa có GET hold để đồng bộ lại phiên bản.
- Guest gửi `X-Guest-Session` khi tạo và `X-Hold-Token` khi đổi. Customer sử dụng access token. Booking Context lưu hold, phiên bản, hạn giữ và token Guest nếu có. Booking Context tự xóa hold theo thời điểm expiresAt, kể cả khi đã rời SeatMap. Khi tab hoạt động trở lại, provider kiểm tra hạn lần nữa. SeatMap hủy PATCH còn chờ và bỏ lựa chọn cũ. Không in credential vào log.

Chạy `npm run test:web` và `npx playwright test seatmap`. Test kiểm tra header, retry sau timeout, giới hạn chọn, lỗi 409 ORPHAN_SEAT, TTL và cleanup. Việc xác nhận giao dịch DB thuộc API Booking.
