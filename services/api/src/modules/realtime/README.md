# Cập nhật ghế qua WebSocket

Gửi tín hiệu thay đổi ghế theo suất chiếu sau khi nghiệp vụ cập nhật dữ liệu. Client đọc lại sơ đồ ghế qua HTTP khi nhận tín hiệu hoặc khi WebSocket gián đoạn.

## Giao diện

`GET /ws/seats?showtimeId=<uuid>` nâng cấp WebSocket và nhận `seats.updated` kèm `showtimeId`. Cấu hình `SEAT_WS_ENABLED`, `SEAT_WS_MAX_CONNECTIONS`, `WEB_ORIGIN` trên Core và `VITE_SEAT_WS_URL` trên web. Kênh chạy theo từng tiến trình Core.

## Dữ liệu

Module không ghi bảng. Trạng thái đọc lại từ API phản ánh `showtimes` và `showtime_seats`.

## Kiểm thử

Chạy từ thư mục gốc.

```sh
npx vitest run services/api/test/seat-websocket.test.js
```
