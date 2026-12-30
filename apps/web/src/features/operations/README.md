# Vận hành rạp

`Showtimes`, `OperationsBookings`, trang soát vé và `SalesReport` phục vụ `/operations/showtimes`, `/operations/bookings`, `/operations/check-in` và `/operations/reports`. Router kiểm soát quyền truy cập theo vai trò.

## API và trạng thái

Gọi API lịch chiếu, danh sách khán giả, đơn, `/ticket-check-ins` và `/operations/reports/sales`. TanStack Query lưu dữ liệu truy vấn, còn bộ lọc báo cáo và lịch dùng tham số URL khi điều hướng.

## Kiểm thử

`npm --prefix apps/web run test -- src/features/operations`
