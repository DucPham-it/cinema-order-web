# Catalog

[Chạy mock và kiểm thử](../../../README.md). Các API đọc dữ liệu phim, rạp và suất qua Core với tiền tố `/api/v1`.

- `/` tìm theo tên bằng `GET /movies`. Sau 250 ms ngừng nhập, UI gọi `GET /movies/suggestions`. Tab tới liên kết gợi ý, Enter mở phim và Escape đóng gợi ý.
- `/movies/:movieId` đọc `GET /movies/{movieId}`, `GET /cinemas` và `GET /showtimes`. Chọn rạp, ngày, định dạng và khoảng giờ Việt Nam. Khi lọc giờ cần chọn ngày và giờ kết thúc phải sau giờ bắt đầu. Phân trang giữ bộ lọc trên URL.
- Chọn suất để mở [SeatMap](../seatmap/README.md).

Chạy `npx playwright test n5-catalog smoke`. Với fixture hiện tại, phim Mặt Trời có suất 2D lúc 19:30 ngày 20/12/2026 tại Cinema Quận 1. Chọn IMAX để xem trạng thái rỗng. Mock lọc trên ví dụ OpenAPI, không xác nhận dữ liệu DB thật.
