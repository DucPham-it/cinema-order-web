# Module Reporting — Báo cáo doanh thu và chiếm ghế

**Owner:** N2 | **Review:** N5 (màn hình duyệt phim, biểu đồ) | **Mốc:** Tuần 1 (contract/mock, chưa chạy báo cáo thật)

## 1. Chức năng

Báo cáo doanh thu theo ngày chiếu Việt Nam, theo phim/rạp/ngày, tách ròng tổng và vé–combo, với trạng thái vé `issued/void/active` và tỉ lệ chiếm ghế (occupancy) theo snapshot kho.

## 2. API báo cáo

| API | Ý nghĩa |
|-----|---------|
| `GET /operations/reports/sales` | Doanh thu theo ngày chiếu VN, groupBy movie/cinema/day (mặc định day), totals trước pagination |

Query bắt buộc: `fromDate`, `toDate` (định dạng `YYYY-MM-DD`, ngày chiếu theo `Asia/Ho_Chi_Minh`, bao gồm hai đầu, tối đa 366 ngày). Query tùy chọn: `movieId`, `cinemaId`, `groupBy=movie|cinema|day` (mặc định `day`), `page`, `pageSize`. `date` là trường trong DTO nhóm theo ngày, không phải query lọc.

Ví dụ: `GET /api/v1/operations/reports/sales?fromDate=2026-12-01&toDate=2026-12-31&groupBy=day`. Manager chỉ xem rạp của mình; Admin có thể lọc rạp theo contract. Thiếu/sai ngày hoặc khoảng ngày không hợp lệ trả `422 VALIDATION_ERROR`; ví dụ lỗi và quyền lấy từ Core OpenAPI (W1-N2-AC13).

## 3. Bảng dữ liệu (theo `database/001_init_schema.sql`)

Doanh thu tính từ các bảng giao dịch, **không cần bảng report/data warehouse/Redis riêng**:

- `bookings` (`status`, `total_vnd`, `created_at`, `confirmed_at`, `cancelled_at`)
- `booking_seats` (`price_vnd`, `seat_kind`)
- `booking_combos` (`unit_price_vnd`, `quantity`)
- `showtime_seats` (`status`, `hold_expires_at`) — snapshot chiếm ghế
- `showtimes`, `movies`, `cinemas` — để nhóm theo phim/rạp/ngày

DTO báo cáo (W1-N2-AC04): `groupKey`, `label`, `movieId`, `cinemaId`, `date`, `totals` cho toàn bộ bộ lọc (trước pagination).

## 4. Ca đối soát và kiểm thử dự kiến

- Đối soát theo ngày chiếu VN; chuẩn hóa `processed_payment_events` (`amount`, `currency`, `occurred_at`, identity payment-refund) để tránh đếm trùng (W1-N2-AC02/AC12).
- Tách ròng vé/combo từ snapshot, không join nhân dòng; dedup sự kiện và giao dịch kinh tế.
- Kiểm thử: fixture counts, EXPLAIN, API raw (W1-N2-AC01); occupancy snapshot trước/sau (W3-N2 tương lai).
- Không xuất Excel/PDF phía server; báo cáo JSON, chart đơn giản phía frontend (xem audit "dễ tiêu tốn thời gian").

## 5. Cách kiểm thử (mock)

Chạy `npm run mock`, gọi `http://localhost:4010/api/v1/operations/reports/sales?fromDate=2026-12-01&toDate=2026-12-31&groupBy=day`, kiểm tra envelope, trường nhóm và `totals` trong example. Thêm `&__status=422` để lấy ví dụ lỗi. Mock chỉ trả example tĩnh, không xác thực quyền, validate query hay tổng hợp báo cáo thật. N5 nhận hợp đồng autocomplete, filter và biểu đồ (W1-N2-AC14).

**shortcut:** Tuần 1 chỉ thiết kế README + DTO + ca đối soát; triển khai báo cáo thật chuyển sang Tuần 3 (kế hoạch 3 tuần, báo cáo ở tuần cuối).
