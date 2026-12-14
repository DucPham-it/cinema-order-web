# Soát vé

[Chạy mock và kiểm thử](../../../README.md). Staff, Manager và Admin mở `/operations/check-in`. Chỉ nhập hoặc dán văn bản. Core quản lý vé và trạng thái soát vé.

Form nhận từ 8 đến 64 ký tự. Sau khi bỏ khoảng trắng, dấu gạch và chuyển thành chữ hoa, mã phải có 8 ký tự hợp lệ. Gửi nguyên văn `{ qrToken }` đến `POST /api/v1/ticket-check-ins`.

Chạy `npm run test:web` và `npx playwright test n5-forms n5-responsive`. Thử mã mock `k7m9 - q3xa` và kiểm tra loading, thành công, lỗi 404/409/422/429. Không dùng vé thật.
