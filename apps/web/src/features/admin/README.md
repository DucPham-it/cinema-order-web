# Quản lý tài khoản nhân viên

[Chạy mock và kiểm thử](../../../README.md). Chỉ Admin được mở các route này. Core quản lý dữ liệu tài khoản và rạp qua `/api/v1`.

- `/admin/users` dùng `GET /admin/users` với bộ lọc `role`, `cinemaId` và phân trang phía Core. Chọn **Sửa quyền** để khóa hoặc mở khóa. Chỉ Staff và Manager được đổi qua lại và phải có rạp đang hoạt động. Customer và Admin giữ nguyên vai trò với `cinemaId: null`. Core quyết định quyền cập nhật và bảo vệ Admin cuối cùng.
- Trên dòng Staff hoặc Manager, chọn **Đặt mật khẩu**. Đối chiếu họ tên và email trước khi nhập mật khẩu mới. Form gọi API theo ID của dòng đã chọn, xóa form khi thành công và giữ phiên Admin.
- `/admin/users/new` lấy danh sách rạp từ `GET /cinemas` và tạo Staff hoặc Manager bằng `POST /admin/users`. Cần mật khẩu ban đầu. Nhân viên có thể đăng nhập trực tiếp.
- `/admin/users/password` gọi `PUT /admin/users/{userId}/password`. Đặt lại mật khẩu cho nhân viên thành công vẫn giữ phiên Admin.

Chạy `npm run test:web` và `npx playwright test n5-forms n5-responsive`. Kiểm tra danh sách rạp rỗng, lỗi form, xóa mật khẩu đã nhập và điều hướng theo role.

## Danh mục và lịch chiếu

Sau khi đăng nhập Admin trên SPA dùng Core thật, mở **Vận hành → Danh mục** (`/admin/catalog`). Chọn rạp, phòng, ghế, thể loại, phim, giá vé hoặc combo. Danh sách phân trang. Chọn **Thêm mới** hoặc **Sửa**, nhập các trường và chọn **Lưu**. Khi xóa, kiểm tra tên bản ghi trước khi xác nhận. Nếu dữ liệu đang được sử dụng, kiểm tra lại các ràng buộc trên Core.

- Khởi tạo rạp trước phòng, phòng trước ghế, thể loại trước phim. Giá vé gắn với rạp, định dạng và loại ghế. Đơn vị tiền là đồng.
- Trang phòng hiển thị mã phòng để Admin có thể cung cấp cho Manager khi lập lịch lần đầu.
- Chỉ thử thao tác ghi trên DB test với dữ liệu tạm. Xem [quản lý suất](../operations/README.md) để kiểm tra lịch chiếu và báo cáo.

Khi đang sửa, chọn danh mục khác hoặc rời trang sẽ hỏi trước khi bỏ thay đổi. Trailer có thể để trống hoặc dùng URL dạng `https://www.youtube.com/watch?v=` kèm mã video 11 ký tự. Thử URL sai và xác nhận lỗi xuất hiện trước khi gửi.
