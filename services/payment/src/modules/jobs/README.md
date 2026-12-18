# Payment jobs

Hai vòng thực thi tuần tự xử lý `refunds` và `webhook_deliveries`. Khi dừng tiến trình, HTTP ngừng nhận yêu cầu mới và mỗi worker đợi tác vụ hiện tại trước khi đóng pool. Khi khởi động lại sau khi tiến trình cũ đã dừng, Payment đưa webhook `processing` về `pending` trước khi mở cổng. Luồng refund giả lập hoàn tất trong transaction ngắn, chỉ cần chọn lại các hàng `pending`. Mỗi đối tượng có tối đa bốn lượt với lịch 5, 30 và 120 giây.

Chạy bộ tích hợp bằng lệnh trong [README Payment](../../../README.md#kiểm-thử).
