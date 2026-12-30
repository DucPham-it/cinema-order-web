# Credentials

Tạo và kiểm tra thông tin truy cập giữ ghế, đơn và mã vé. Đọc khóa độc lập từ cấu hình và bảo vệ payload email action trong outbox.

## Giao diện

Helper nội bộ trong `crypto.js` được Booking, Tickets và Auth sử dụng.

## Dữ liệu

Module không sở hữu bảng. Booking và Tickets lưu dữ liệu định danh để kiểm tra hoặc tái tạo credential. Giữ khóa ổn định qua restart.

## Kiểm thử

Chạy từ thư mục gốc.

```sh
npx vitest run services/api/test/credentials.test.js
```
