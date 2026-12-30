# Core API

Express API của web và các tích hợp nội bộ. [Các module](src/modules) quản lý Auth, Users, Catalog, Showtimes, Booking, Tickets, Operations, Reporting, Community, Credentials, Payment Events và Realtime.

## Giao diện và dữ liệu

`GET /health` kiểm tra DB. `GET /docs/` mở Swagger UI, `GET /openapi.json` trả [hợp đồng Core](../../contracts/openapi.core.json). API nghiệp vụ dùng `/api/v1`. Tích hợp nội bộ gọi [Payment](../payment/README.md) và [Notification](../notification/README.md) bằng thông tin xác thực dịch vụ.

Schema `cinema_core` chứa tài khoản, phiên, rạp, phim, lịch, kho ghế, đơn, vé, cộng đồng và outbox. Worker phục hồi hàng đợi khi khởi động và cần dừng tiến trình cũ trước khi thay tiến trình xử lý trên cùng một DB.

## Chạy và kiểm thử

Từ thư mục gốc, dùng [Compose sandbox hoặc demo](../../README.md#cài-đặt-và-khởi-chạy) để có DB đã migration, Payment và Notification. Với Core chạy riêng, sao chép [.env.example](../../.env.example) thành `.env`, cấu hình DB và khóa cục bộ rồi chạy `npm run dev:api`. Dùng DB test cô lập cho các suite PostgreSQL.

```sh
npx vitest run services/api/test
npm run contracts:check
npm run coverage:api
```
