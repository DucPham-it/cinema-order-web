# Showtimes

Quản lý vòng đời suất, kiểm tra trùng lịch và tạo kho ghế khi mở bán. Operations lọc danh sách suất theo phạm vi rạp.

## Giao diện

Các đường dẫn HTTP dưới `/api/v1`.

`GET /operations/showtimes`. Các route `/operations/showtimes` quản lý tạo, sửa, xóa và đổi trạng thái suất.

## Dữ liệu

`showtimes`, `showtime_seats`, `auditoriums`, `seats`, `movies` và `price_rules`.

## Kiểm thử

Chạy từ thư mục gốc.

```sh
npx vitest run test/showtimes.scope.test.js services/api/test/catalog-showtime-regressions.test.js
```
