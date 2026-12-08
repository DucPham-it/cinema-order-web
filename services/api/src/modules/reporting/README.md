# Module Reporting — Báo cáo doanh thu và chiếm ghế

**Owner:** N2 | **Review:** N5 | **Mốc:** Tuần 1 (contract/mock)

## 1. Chức năng

Theo [Database Contract §6](../../../../../docs/design/database-contract.md) và Core OpenAPI. Chỉ suất có kho snapshot (on_sale/started/completed). Manager bị ép scope rạp; Admin xem toàn hệ thống. Ngày báo cáo theo ngày chiếu Asia/Ho_Chi_Minh, không phải ngày thanh toán.

## 2. API

GET /api/v1/operations/reports/sales?fromDate=2026-12-01&toDate=2026-12-31&groupBy=movie&page=1&pageSize=20

fromDate/toDate bắt buộc, inclusive, from<=to, tối đa 366 ngày; movieId/cinemaId tùy chọn; groupBy một trong movie/cinema/day (default day). Sort groupKey, totals toàn bộ filter trước pagination. Sai range/format trả 422; thiếu auth 401, thiếu quyền/scope 403 theo OpenAPI. DTO data.groupBy/items/totals/pagination; groupKey/label và movieId/cinemaId/date (chiều không group null).

Ví dụ OpenAPI (mock):
```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "groupBy": "movie",
    "items": [
      {
        "groupKey": "00000000-0000-4000-8000-000000000005",
        "label": "Mặt Trời",
        "movieId": "00000000-0000-4000-8000-000000000005",
        "cinemaId": null,
        "date": null,
        "netRevenueVnd": 160000,
        "ticketRevenueVnd": 95000,
        "comboRevenueVnd": 65000,
        "issuedTicketCount": 1,
        "cancelledTicketCount": 0,
        "activeTicketCount": 1,
        "ticketCount": 1,
        "soldSeatCount": 1,
        "capacity": 100,
        "occupancyRate": 0.01
      }
    ],
    "totals": {
      "netRevenueVnd": 160000,
      "ticketRevenueVnd": 95000,
      "comboRevenueVnd": 65000,
      "issuedTicketCount": 1,
      "cancelledTicketCount": 0,
      "activeTicketCount": 1,
      "ticketCount": 1,
      "soldSeatCount": 1,
      "capacity": 100,
      "occupancyRate": 0.01
    },
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
```

## 3. Bảng dữ liệu và công thức

Nguồn chuẩn schema đích là Database Contract, không phải SQL starter. Dùng processed_payment_events, bookings, booking_seats, booking_combos, tickets, showtime_seats, showtimes/movies/auditoriums/cinemas; không thêm warehouse/Redis/ledger. Aggregate economic identity trước join, dedup payment.succeeded theo paymentId và refund.succeeded theo refundId; chỉ event success hợp lệ tính doanh thu, mismatch loại và log, không đếm failed. Thu muộn/hoàn muộn cùng booking tính đúng một lần nếu refs hợp lệ. Net = thu thành công − hoàn thành công, tách phần vé/combo theo snapshot giá bất biến; netRevenueVnd = ticketRevenueVnd + comboRevenueVnd. Free tiền 0 vẫn đếm vé. Lịch sử không mất khi archive/ngừng bán.

- issuedTicketCount = toàn bộ tickets; cancelledTicketCount = void; activeTicketCount = valid + checked_in; ticketCount alias active; soldSeatCount = activeTicketCount.
- capacity = count(showtime_seats snapshot), couple một vị trí; occupancyRate = active/capacity (0 nếu capacity=0). Totals dùng tỷ lệ có trọng số sức chứa, không trung bình đơn giản.
- valid, checked_in, void mới là trạng thái vé DB; issued/active là nhóm số liệu, không phải trạng thái.

## 4. Kiểm thử và bàn giao

T1 mock response success/422/403; N5 dùng items cho chart và totals cho summary. T2/T3 theo kế hoạch: kiểm ngày VN ở biên, groupBy/total trước paginate, scope, duplicate event, late payment/refund, refund.failed không trừ thu, free, void/checked_in, capacity và weighted occupancy, join không nhân dòng. Dữ liệu lịch sử giữ nguyên. Không xuất Excel/PDF server. Chưa chạy báo cáo thật trong T1.
