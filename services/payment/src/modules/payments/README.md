# Payments

Khởi tạo thanh toán theo đơn và xử lý kết quả mô phỏng. Tạo sự kiện webhook để đồng bộ trạng thái về Core.

## Giao diện

Các đường dẫn HTTP dưới `/api/v1`.

`POST /internal/payments` và `/internal/payments/:paymentId/simulations`, có xác thực dịch vụ theo scope.

## Dữ liệu

`cinema_payment.payments` và `cinema_payment.webhook_deliveries`.

## Kiểm thử

Chạy từ thư mục gốc.

```sh
npx vitest run services/payment/test/service-http.test.js services/payment/test/payment-api.integration.test.js
```
