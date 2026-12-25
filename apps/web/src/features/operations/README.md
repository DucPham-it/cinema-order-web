# Soát vé

[Chạy mock và kiểm thử](../../../README.md). Staff, Manager và Admin mở `/operations/check-in`. Chỉ nhập hoặc dán văn bản. Core quản lý vé và trạng thái soát vé.

Form nhận từ 8 đến 64 ký tự. Sau khi bỏ khoảng trắng, dấu gạch và chuyển thành chữ hoa, mã phải có 8 ký tự hợp lệ. Gửi nguyên văn `{ qrToken }` đến `POST /api/v1/ticket-check-ins`.

Chạy `npm run test:web` và `npx playwright test n5-forms n5-responsive`. Thử mã mock `k7m9 - q3xa` và kiểm tra loading, thành công, lỗi 404/409/422/429. Không dùng vé thật.

## Vận hành trên Core thật

Dùng [stack Compose test](../../../../../tests/e2e/README.md) với DB tạm. Sau khi xác thực, chọn **Vận hành** trên desktop hoặc mở **Menu** ở màn hình nhỏ. Trên desktop, thanh bên hiển thị các trang được phép truy cập. Dùng Tab để chuyển mục, Enter để mở và Escape để đóng Menu. Liên kết đang chọn có thuộc tính `aria-current`.

| Trang | Vai trò | Kiểm tra |
|---|---|---|
| `/operations/showtimes` | Staff, Manager, Admin | Lọc theo ngày, trạng thái, tìm tên phim trong trang hiện tại, phân trang và mở **Khán giả**. Chỉ dùng tên đã che, ghế, trạng thái vé và thời điểm soát. Chọn **Cập nhật** để tải lại. |
| `/operations/showtimes` | Manager, Admin | Tạo, sửa, xóa suất nháp. Xác nhận lần lượt mở bán, bắt đầu và kết thúc theo điều kiện thời gian của Core. |
| `/operations/reports` | Manager, Admin | Chọn khoảng tối đa 366 ngày, phim và nhóm ngày/rạp/phim. Admin có thêm bộ lọc rạp. Biểu đồ và bảng hiển thị trang hiện tại, số tổng lấy từ `totals` của toàn truy vấn. |

Giờ nhập là giờ Việt Nam (UTC+7). Manager và Staff dùng phạm vi do Core xác định từ tài khoản. Manager không gọi API danh mục Admin. Khi tạo suất, Manager dùng mã phòng được gợi ý từ tất cả các trang lịch của rạp, độc lập với bộ lọc hiện tại hoặc nhập UUID phòng do Admin cung cấp.

Trên báo cáo Manager, chọn khoảng ngày trước khi chọn phim. Danh sách lấy từ tất cả các trang báo cáo `groupBy=movie` trong kỳ của rạp, gồm phim đã lưu trữ có suất đủ điều kiện. Khi đổi ngày, bộ lọc trở về tất cả phim. Chọn **Xem báo cáo** để áp dụng. Admin vẫn chọn phim từ danh mục quản trị.

Chạy `npm run test:e2e -- n5-operations-routes` để kiểm tra router và phiên thật trong SPA với HTTP giả lập. Các ca gồm truy cập URL trái quyền, đăng xuất khi đang ở trang quản trị hoặc báo cáo và đổi tài khoản Manager trong cùng tab.

Chạy `npm run test:web` để kiểm tra hồi quy UI. Các ca RTL sử dụng dữ liệu giả, tách biệt với kiểm tra trên Compose.

Khi thay đổi bộ lọc doanh thu, số liệu cũ được ẩn đến khi áp dụng. Chọn lại **Xem báo cáo** hoặc **Lọc suất** để tải mới. Thử mở dòng cuối trên điện thoại, đóng bảng và kiểm tra tiêu điểm quay về nút đã chọn. Khi sửa suất nháp, thử đổi trang hoặc lọc và từ chối bỏ thay đổi.

## Đơn đặt vé và hỗ trợ hủy (W3-N5-AC06)

Mở **Vận hành → Đơn đặt vé** tại `/operations/bookings`. Đơn ở đây dùng ID nội bộ, không dùng mã tra cứu của khách. Không ghi mã vé, thông tin liên hệ hay lý do hủy vào minh chứng.

- Manager xem trong phạm vi rạp do Core xác định. Admin có thể lọc thêm theo rạp. Bấm **Lọc đơn** để áp dụng trạng thái và UUID suất chiếu hoặc tải lại. Mỗi trang tối đa 12 đơn.
- **Xem** mở chi tiết, hiển thị giờ Việt Nam, ghế, combo, số tiền và trạng thái vé. Dùng Escape để đóng. Khi có thay đổi, xác nhận trước khi bỏ nội dung.
- Chỉ Admin thấy form cho đơn chờ thanh toán hoặc đã xác nhận. Lý do dài 1–500 ký tự sau khi bỏ khoảng trắng hai đầu. Core quyết định đơn còn được hủy hay không. Phản hồi 200 xác nhận hủy, 202 chỉ xác nhận đã tiếp nhận yêu cầu. Đơn có thể giữ trạng thái cancellation_pending cả khi hoàn tiền thất bại và đã hết lượt thử lại. Nếu mất kết nối, chờ tải lại danh sách và chi tiết. Khi kết quả còn chưa rõ, chọn **Kiểm tra lại trạng thái**. Giao diện không tự gửi lại yêu cầu hủy.
- Sau lỗi 401/403 khi hủy, chọn **Kiểm tra lại trạng thái** để xác minh tài khoản qua `GET /me`. Mở lại đơn hoặc tải được chi tiết chưa đủ để khôi phục quyền hủy. Nếu phiên hết hạn, đăng nhập lại.
- Nếu mở chi tiết làm đơn hết hạn, danh sách được tải lại. Khi trạng thái hai nơi còn khác nhau, thao tác hủy bị khóa. Kiểm tra lại trước khi tiếp tục.

### Kiểm tra giao diện

1. Từ thư mục gốc, chạy `npm run test:web` cho RTL. File [bookings.test.jsx](bookings.test.jsx) dùng API giả lập.
2. Để kiểm tra với Core, dùng [Compose test](../../../../../tests/e2e/README.md#compose-test-stack) với DB tạm và seed tuần 3. Chỉ chạy bước khởi động stack. Đăng nhập bằng tài khoản test tương ứng, không dùng dữ liệu thật. Dừng stack theo hướng dẫn sau khi thử.
3. Với Staff, truy cập thẳng URL và kiểm tra thông báo từ chối. Với Manager và Admin, tải lại URL, dùng Tab, Shift+Tab, Enter và Escape. Kiểm tra tiêu điểm về đúng nút **Xem** và bảng cuộn trong vùng riêng ở 360, 768, 1280 px.
4. Trên stack mới, Admin lọc lần lượt đơn chờ thanh toán, đơn xác nhận 0 đồng và đơn đã thanh toán còn đủ điều kiện hủy. Chọn ba đơn riêng, xác nhận hủy, kiểm tra phản hồi 200, 200 và 202 tương ứng. Kiểm tra lại danh sách và chi tiết. Không suy ra kết quả hoàn tiền từ HTTP 202.

### Giới hạn dữ liệu

- Tìm phim trong trang chỉ lọc các hàng đang xem, không gửi tham số tìm kiếm đến Core. Tổng số mục là tổng từ API. Đổi trang hoặc áp dụng bộ lọc sẽ xóa từ khóa cục bộ.
- Hiển thị tên phòng từ danh mục Admin hoặc trường auditoriumName khi có. Khi thiếu tên phòng, bảng lịch và tiêu đề danh sách khán giả hiển thị “Chưa có tên phòng”. Đã xác minh `auditoriumName` của `GET /operations/showtimes` trên [bản ghép thử #60 tại f7ec2f2](../../../../../docs/evidence/release.md#n5-catalog-acceptance). Giữ nhãn dự phòng cho bản Core chưa tích hợp trường này. Form quản lý suất vẫn dùng mã phòng để ghi dữ liệu, kèm nhãn gợi ý khi API có tên. Không gọi danh mục Admin bằng tài khoản Staff hoặc Manager.
- Sau HTTP 202, dùng **Kiểm tra lại trạng thái** để đọc lại đơn. Chỉ xác nhận hủy khi Core xác nhận. Kết quả hoàn tiền cần được kiểm tra riêng với N3 và N4.
