# Module Reporting — Báo cáo doanh thu và chiếm ghế

**Owner:** N2 | **Review:** N5 (màn hình duyệt phim, biểu đồ)

## 1. Chức năng

Báo cáo doanh thu theo ngày chiếu Việt Nam, theo phim/rạp/ngày, tách ròng tổng và vé–combo, với trạng thái vé `issued/void/active` và tỉ lệ chiếm ghế (occupancy) theo snapshot kho.

## 2. API báo cáo

| API | Ý nghĩa |
|-----|---------|
| `GET /operations/reports/sales` | Doanh thu theo ngày chiếu VN, groupBy movie/cinema/day (mặc định day), totals trước pagination |

Query bắt buộc: `fromDate`, `toDate` (định dạng `YYYY-MM-DD`, ngày chiếu theo `Asia/Ho_Chi_Minh`, bao gồm hai đầu, tối đa 366 ngày). Query tùy chọn: `movieId`, `cinemaId`, `groupBy=movie|cinema|day` (mặc định `day`), `page`, `pageSize`. `date` là trường trong DTO nhóm theo ngày, không phải query lọc.

Ví dụ: `GET /api/v1/operations/reports/sales?fromDate=2026-12-01&toDate=2026-12-31&groupBy=day`. Manager chỉ xem rạp của mình; Admin có thể lọc rạp theo contract. Thiếu/sai ngày hoặc khoảng ngày không hợp lệ trả `422 VALIDATION_ERROR`; ví dụ lỗi và quyền lấy từ Core OpenAPI (W1-N2-AC13).

## 3. Bảng dữ liệu

Doanh thu tính từ các bảng giao dịch, **không cần bảng report/data warehouse/Redis riêng**:

- `processed_payment_events` và `payment_attempts` xác định thu/hoàn đã được Booking chấp nhận.
- `bookings`, `booking_seats` và `booking_combos` cung cấp snapshot giá để tách ròng vé/combo.
- `tickets` cung cấp số vé phát hành, void và active. `showtime_seats` cung cấp mẫu số occupancy.
- `showtimes`, `movies`, `cinemas` — để nhóm theo phim/rạp/ngày

DTO báo cáo (W1-N2-AC04): `groupKey`, `label`, `movieId`, `cinemaId`, `date`, `totals` cho toàn bộ bộ lọc (trước pagination).

## 4. Kiểm thử PostgreSQL

Sau khi chạy migration trên DB test, đặt `TEST_DATABASE_URL` rồi chạy:

```sh
npx vitest run services/api/test/week3-n2.postgres.test.js
```

Suite gọi router bằng HTTP với JWT thật, đối chiếu số tiền trước/sau callback, kiểm tra phân trang, tổng có trọng số và lọc theo rạp. Xem [minh chứng và hướng dẫn tích hợp](../../../../../docs/evidence/w3-n2-local.md).
