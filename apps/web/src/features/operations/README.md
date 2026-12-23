# Soát vé

[Chạy mock và kiểm thử](../../../README.md). Staff, Manager và Admin mở `/operations/check-in`. Chỉ nhập hoặc dán văn bản. Core quản lý vé và trạng thái soát vé.

Form nhận từ 8 đến 64 ký tự. Sau khi bỏ khoảng trắng, dấu gạch và chuyển thành chữ hoa, mã phải có 8 ký tự hợp lệ. Gửi nguyên văn `{ qrToken }` đến `POST /api/v1/ticket-check-ins`.

Chạy `npm run test:web` và `npx playwright test n5-forms n5-responsive`. Thử mã mock `k7m9 - q3xa` và kiểm tra loading, thành công, lỗi 404/409/422/429. Không dùng vé thật.

## Vận hành trên Core thật

Dùng [stack Compose test](../../../../../tests/e2e/README.md) với DB tạm. Từ thanh điều hướng chọn **Vận hành** sau khi xác thực.

| Trang | Vai trò | Kiểm tra |
|---|---|---|
| `/operations/showtimes` | Staff, Manager, Admin | Lọc theo ngày, trạng thái, phân trang và mở **Khán giả**. Chỉ dùng tên đã che, ghế, trạng thái vé và thời điểm soát. Chọn **Cập nhật** để tải lại. |
| `/operations/showtimes` | Manager, Admin | Tạo, sửa, xóa suất nháp. Xác nhận lần lượt mở bán, bắt đầu và kết thúc theo điều kiện thời gian của Core. |
| `/operations/reports` | Manager, Admin | Chọn khoảng tối đa 366 ngày, phim và nhóm ngày/rạp/phim. Admin có thêm bộ lọc rạp. Biểu đồ và bảng hiển thị trang hiện tại, số tổng lấy từ `totals` của toàn truy vấn. |

Giờ nhập là giờ Việt Nam (UTC+7). Manager và Staff dùng phạm vi do Core xác định từ tài khoản. Manager không gọi API danh mục Admin. Khi tạo suất, Manager dùng mã phòng được gợi ý từ tất cả các trang lịch của rạp, độc lập với bộ lọc hiện tại hoặc nhập UUID phòng do Admin cung cấp.

Trên báo cáo Manager, chọn khoảng ngày trước khi chọn phim. Danh sách lấy từ tất cả các trang báo cáo `groupBy=movie` trong kỳ của rạp, gồm phim đã lưu trữ có suất đủ điều kiện. Khi đổi ngày, bộ lọc trở về tất cả phim. Chọn **Xem báo cáo** để áp dụng. Admin vẫn chọn phim từ danh mục quản trị.

Chạy `npm run test:e2e -- n5-operations-routes` để kiểm tra router và phiên thật trong SPA với HTTP giả lập. Các ca gồm truy cập URL trái quyền, đăng xuất khi đang ở trang quản trị hoặc báo cáo và đổi tài khoản Manager trong cùng tab.

Chạy `npm run test:web` để kiểm tra hồi quy UI. Các ca RTL sử dụng dữ liệu giả, tách biệt với kiểm tra trên Compose.

Khi thay đổi bộ lọc doanh thu, số liệu cũ được ẩn đến khi áp dụng. Chọn lại **Xem báo cáo** hoặc **Lọc suất** để tải mới. Thử mở dòng cuối trên điện thoại, đóng bảng và kiểm tra tiêu điểm quay về nút đã chọn. Khi sửa suất nháp, thử đổi trang hoặc lọc và từ chối bỏ thay đổi.
