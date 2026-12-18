# Payments

`POST /api/v1/internal/payments` tạo giao dịch bằng `attemptRef` và `bookingRef`. Nếu định danh và các trường bất biến khớp, phản hồi replay trả trạng thái hiện tại. `POST /api/v1/internal/payments/{paymentId}/simulations` nhận kết quả mô phỏng khi bật `PAYMENT_SIMULATION_ENABLED`. HTTP 202 xác nhận đã nhận kết quả mô phỏng. Booking được xác nhận riêng qua webhook.

Bảng `cinema_payment.payments` có ràng buộc unique trên từng định danh. Thao tác mô phỏng khóa giao dịch và ghi kết quả cùng hàng đợi webhook trong một transaction.

Chạy bộ tích hợp bằng lệnh trong [README Payment](../../../README.md#kiểm-thử).
