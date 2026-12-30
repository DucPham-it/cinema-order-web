# Reporting

Tổng hợp doanh số theo bộ lọc rạp, phim và ngày. Manager xem dữ liệu rạp được phân công và Admin có phạm vi toàn hệ thống.

## Giao diện

Các đường dẫn HTTP dưới `/api/v1`.

`GET /operations/reports/sales`.

## Dữ liệu

Dữ liệu đọc từ đơn và suất chiếu trong `cinema_core`, cùng dữ liệu phòng, rạp và phim để lọc và nhóm kết quả.

## Kiểm thử

Chạy từ thư mục gốc.

```sh
npx vitest run services/api/test/operations-reporting.test.js services/api/test/operations-reporting-core.postgres.test.js
```
