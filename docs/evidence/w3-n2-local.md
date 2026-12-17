# N2 Tuần 3 · Kiểm chứng cục bộ

Nhánh `feat/sales-reporting` bắt đầu từ `5201dd5`. Các thử nghiệm dùng PostgreSQL 17.12 và DB test riêng. Thông tin cấu hình và khóa dùng một lần được truyền qua biến môi trường.

## Kiểm chứng và bàn giao

| Phạm vi | Kết quả cục bộ |
|---|---|
| Report | HTTP với JWT thật. Đã đối chiếu thu đủ, hoàn toàn bộ gồm combo, callback lặp, thu muộn rồi hoàn, tổng trước phân trang, occupancy theo snapshot và scope Manager. Lỗi amount, attemptRef và refundRef không đổi report. Các callback gọi handler Booking ở lớp nghiệp vụ. Bằng chứng signed transport thuộc N4. |
| Operations | Attendees che tên và lọc đúng rạp. Check-in nhận mã chữ thường có dấu gạch và khoảng trắng, dùng khóa suất → booking → vé. Đã kiểm tra sai rạp/chữ ký, cửa sổ, trùng, 429, cạnh tranh với hủy và từ chối vé đã bị hủy trước đó trên DB thật. |
| Catalog và Showtimes | Đã kiểm tra hai lịch đồng thời chỉ một thành công, sớm hơn biên một giây bị chặn, đúng biên 15 phút thành công, giá 0 và snapshot, sửa layout và vô hiệu hóa rạp bị chặn đúng trường hợp. |
| Playwright | Hai spec pass trên SPA build và Core thật ở local. Admin hiện kiểm CRUD/report qua API trong Playwright. Operations dùng form thật để kiểm sai rạp 404, thành công 201 và gửi lại 409 với các role vận hành. |
| DB | Migration runner và seed chạy lặp trên DB trống. Ba role đều đọc/ghi được bảng đúng schema. PostgreSQL từ chối 12 phép đọc/ghi chéo với mã 42501. Ca migration gặp dữ liệu starter rollback và giữ nguyên cả hàng dữ liệu lẫn cột legacy. |

Cấu hình cho runner N5 `W2_MIGRATE_SCRIPT=database/migrate-w3.mjs` và `W2_SEED_SCRIPT=database/seed-w3.mjs`. Bước initialize cần nhận `W3_SEED_PASSWORD`, `CORE_CREDENTIAL_KEY` và `TICKET_SECRET` dành riêng cho test. Seed kết hợp Catalog, Users/Auth, Booking/Tickets và Notification. Seed Payment/Refund của N4 cần ghép sau khi N4 bàn giao entrypoint tương thích.

Migration 005 dành cho DB test sạch. Nó dừng nếu phát hiện dữ liệu nghiệp vụ starter cần chuyển đổi. DB chứa vé kiểu cũ cần phương án bảo toàn giao dịch và phát lại mã vé đã thống nhất với N3 trước khi nâng cấp.

N1 mount hai router sau vào Core trước error handler và giữ IP limiter đặt trước check-in. Gộp `operationsPaths` và `reportingPaths` vào danh sách Swagger có triển khai.

```js
apiRouter.use(createOperationsRouter({ db, auth }));
apiRouter.use(createReportingRouter({ db, auth }));
```

N5 nhận `operationsModule` từ `packages/contracts/schemas/operations.metadata.js` để đăng ký vào generator. Test [metadata Operations](../../packages/contracts/test/operations-metadata.test.js) đăng ký module và kiểm tra operation ID, quyền, parameter examples và error codes so với baseline. Việc tích hợp vào Compose và xác minh cloud do N5 thực hiện, dùng [SQL kiểm role](../../database/verify-w3-roles.sql) và cung cấp kết quả đã che secret.

Chạy hai spec Compose với `W3_N2_E2E=1` và cùng `W3_SEED_PASSWORD` đã dùng khi seed. Ca Operations cần `W3_N2_CHECK_IN_CODE` của một vé valid tại rạp 1, trong cửa sổ soát vé. Harness cục bộ dùng fixture N3 `cinema-booking-seed:ticket:free-customer`, đặt lại lịch hai suất liên quan trong DB test riêng và dựng mã bằng helper N1 từ public code trong DB. Chỉ truyền mã qua môi trường của tiến trình test.

## Quan hệ DB và chỉ mục

```mermaid
erDiagram
  CINEMAS ||--o{ AUDITORIUMS : has
  AUDITORIUMS ||--o{ SHOWTIMES : hosts
  MOVIES ||--o{ SHOWTIMES : schedules
  SHOWTIMES ||--o{ SHOWTIME_SEATS : snapshots
  SHOWTIMES ||--o{ BOOKINGS : accepts
  BOOKINGS ||--o{ BOOKING_SEATS : records
  BOOKINGS ||--o{ BOOKING_COMBOS : records
  BOOKINGS ||--o| PAYMENT_ATTEMPTS : attempts
  PAYMENT_ATTEMPTS ||--o{ PROCESSED_PAYMENT_EVENTS : projects
  BOOKING_SEATS ||--o| TICKETS : issues
  TICKETS ||--o| TICKET_CHECK_INS : checks_in
```

Exclusion constraint bảo vệ khoảng `[starts_at, occupied_until)` của mỗi phòng. `tickets.ticket_public_code` và `ticket_check_ins.ticket_id` đều UNIQUE. `processed_payment_events` có partial unique index riêng cho giao dịch thu và hoàn thành công, cùng index theo attempt/kind. Báo cáo tính riêng tiền, vé và sức chứa trước khi nối kết quả theo suất. List và seats mỗi request có hai truy vấn SQL. Xem [baseline list](perf/t3-baseline-api-list.md), [baseline seats](perf/t3-baseline-api-seats.md), [final list cục bộ](perf/t3-final-api-list.md) và [final seats cục bộ](perf/t3-final-api-seats.md).

## Ghi chú review chéo

- **N3.** Handler hủy và check-in cùng lấy khóa suất trước, và hủy kiểm trạng thái vé dưới khóa. Bản sửa `600be77` của N3 đã đối chiếu `refundRef` với outbox. Test PostgreSQL và HTTP report xác nhận callback sai `refundRef` không ghi projection và không đổi report. Bằng chứng signed callback W3 cần N3/N4 phối hợp. [PR #27](https://github.com/DucPham-it/cinema-order-web/pull/27)
- **N5, SHA `f2aca1f`.** Form check-in hiện gửi đúng raw `qrToken` và hiển thị kết quả sau 201. Bộ route Admin hiện có màn hình quản trị nhân viên, phần CRUD Catalog, attendees và dashboard doanh thu chưa có trong PR đang review. Do đó đã kiểm thực thi Admin qua API, còn browser test dashboard/CRUD phụ thuộc phần UI N5. [PR #28](https://github.com/DucPham-it/cinema-order-web/pull/28)
