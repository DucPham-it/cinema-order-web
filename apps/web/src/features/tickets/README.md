# Hiển thị vé

`TicketList` hiển thị mã định dạng 4–4, tạo ảnh QR từ mã gốc, hỗ trợ sao chép và biểu thị trạng thái vé. Component được nhúng trong `/checkout/ticket`, `/lookup` và chi tiết đơn Customer.

## API và trạng thái

Dùng DTO `tickets` trong response đơn hoặc tra cứu. Component giữ trạng thái hiển thị và sao chép cục bộ.

## Kiểm thử

`npm --prefix apps/web run test -- src/features/tickets/ticket-list.test.jsx`
