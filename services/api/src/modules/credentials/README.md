# Credentials

[Helper nội bộ của Core](crypto.js) dùng cho Booking, Hold và Tickets. Module được gọi qua các API của [Booking](../booking/README.md) và [Tickets](../tickets/README.md). Các router đó xác minh Customer, Guest hoặc quyền soát vé theo rạp trước khi trả credential.

- Hold và booking code của Guest được dẫn xuất theo mục đích riêng bằng `CORE_CREDENTIAL_KEY`. Core lưu hash trong `cinema_core.seat_holds` và `cinema_core.bookings`.
- `cinema_core.tickets` lưu mã công khai năm ký tự. `TICKET_SECRET` ký ba ký tự còn lại của mã vé. Mã canonical gồm tám ký tự. Core kiểm tra định dạng, chữ ký và điều kiện soát vé.
- Khóa chỉ đọc từ cấu hình Core. Giữ khóa fixture nhất quán trong mỗi stack test. Xem [Database Contract](../../../../../docs/design/database-contract.md) để biết dữ liệu và quy tắc từng loại.

Chạy `npx vitest run services/api/test/credentials.test.js services/api/test/tickets-issuance.test.js` từ gốc repository.
