# Refunds

`POST /api/v1/internal/payments/{paymentId}/refunds` nhận hoàn toàn phần. `refundRef` định danh yêu cầu hoàn xuyên suốt các lần retry. Bảng `cinema_payment.refunds` có unique trên `refund_ref` và `payment_id`. Worker ghi trạng thái hoàn, cập nhật giao dịch nếu hoàn thành công và tạo webhook trong cùng transaction. Khi dùng hết bốn lượt thất bại, giao dịch vẫn là `succeeded` và worker phát `refund.failed`.

Test tiêm lỗi mô phỏng qua `shouldFail` khi tạo service. Chạy bộ tích hợp bằng lệnh trong [README Payment](../../../README.md#kiểm-thử).
