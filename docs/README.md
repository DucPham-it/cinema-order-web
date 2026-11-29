# Tài liệu dự án

- [Quy ước cấu hình](runbooks/configuration.md)

- [Triển khai Free và demo email](runbooks/deploy-free-and-email.md)
- [Thiết kế tổng thể và API Contract](design/thiet-ke-cinema-ticket-booking.md)
- [Đối chiếu đề bài và triển khai Free](notes/audit/khoang-trong-thiet-ke-va-free.md)
- Phiếu giao việc cho 5 người theo [Tuần 1](notes/task-briefs/tuan-1.md), [Tuần 2](notes/task-briefs/tuan-2.md), [Tuần 3](notes/task-briefs/tuan-3.md), [Tuần 4](notes/task-briefs/tuan-4.md)
- SQL và fixture tại [database](../database/), đặc tả OpenAPI tại [contracts](../contracts/)

**Tiến độ của code:** chạy luồng đọc danh mục và lịch chiếu. Đặc tả, phiếu giao việc và audit ghi phạm vi còn lại. Bản triển khai Free dùng một project với ba schema/role theo phương án đã chốt. Notification có đường gửi thử; các luồng Auth/Booking/soát vé vẫn nằm trong kế hoạch.

## Bổ sung kế hoạch phạm vi bắt buộc

- [Đối chiếu yêu cầu và tiêu chí nghiệm thu](design/yeu-cau-bat-buoc-va-nghiem-thu.md) — công nghệ, DB/API gap, FR, AC, bảo mật, test và báo cáo; có Decision Log ghi lựa chọn của người yêu cầu, D06 OPEN; review cùng phiếu giao việc 4 tuần. Chưa thay SQL/JSON/code.
