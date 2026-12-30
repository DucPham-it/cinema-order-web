# Tài liệu dự án

- [Quy ước cấu hình](runbooks/configuration.md)
- [Quy trình đo hiệu năng CSR/SSR và API](runbooks/performance.md)
- [Ma trận truy vết yêu cầu và tiến độ](notes/requirement-traceability.md)
- [Bảng nghiệm thu theo AC](notes/ac-evidence.md) — kết quả và phần còn chờ xác nhận của từng owner.
- [Minh chứng tích hợp W1-N5 ngày 08/12/2026](evidence/w1-n5-verification.md) — kết quả mock/Core/UI, ảnh, rà thiết kế/cấu hình, nguồn xác nhận và lệnh chạy lại.

- [Triển khai Free và demo email](runbooks/deploy-free-and-email.md)
- [Thiết kế tổng thể và danh mục API](design/thiet-ke-cinema-ticket-booking.md)
- [Kiến trúc nền tảng và Front-end (N5)](design/kien-truc-nen-tang-n5.md) — sơ đồ SOA, route/component/Flux FE và thiết kế nền tảng Tuần 2.
- [API Contract](design/api-contract.md) — chi tiết 87 endpoint, headers bảo mật, input/output và mã lỗi.
- [Database Contract](design/database-contract.md) — schema đích, constraint, transaction và tích hợp.
- [Phụ lục mở rộng Cộng đồng (Chờ duyệt)](design/phu-luc-cong-dong-bai-viet.md) — đề xuất thiết kế đăng bài, thả cảm xúc và bình luận kèm checklist duyệt nhóm.
- OpenAPI 3.1: [Core](../contracts/openapi.core.json) · [Payment](../contracts/openapi.payment.json) · [Notification](../contracts/openapi.notification.json) — request/response/status/permission và example; cơ chế credential HMAC được quy định trong Database Contract.
- [Yêu cầu bắt buộc và tiêu chí nghiệm thu](design/yeu-cau-bat-buoc-va-nghiem-thu.md) — công nghệ, database, API, FR, AC, bảo mật, kiểm thử, báo cáo và nghiệm thu.
- [Đối chiếu đề bài và triển khai Free](notes/audit/khoang-trong-thiet-ke-va-free.md)
- Phiếu giao việc **3 tuần** theo N1→N5: [Tuần 1](notes/task-briefs/tuan-1.md) (giữ nguyên), [Tuần 2](notes/task-briefs/tuan-2.md) (setup Supabase/DB, nghiệp vụ, UI mock), [Tuần 3](notes/task-briefs/tuan-3.md) (API thật, kiểm thử, triển khai)
- SQL và fixture tại [database](../database/), đặc tả OpenAPI tại [contracts](../contracts/)

**Kiểm thử tích hợp:** [Compose E2E](../tests/e2e/README.md#running-all-compose-suites) chạy Auth, Admin, vận hành, soát vé và đặt vé Customer/Guest trên PostgreSQL 17 với ba dịch vụ thật. Xem [đối chiếu yêu cầu kỹ thuật](notes/audit/final-technical-review.md) để phân biệt những mục đã kiểm bằng CI với phần nghiệm thu triển khai và báo cáo của nhóm.



**Mã vé và soát vé (Tuần 2–3):** xem [Database Contract §3.3](design/database-contract.md#33-quy-ước-riêng-cho-mã-vé-8-ký-tự), [API Contract](design/api-contract.md), [Configuration](runbooks/configuration.md) và [phiếu Tuần 2](notes/task-briefs/tuan-2.md)/[Tuần 3](notes/task-briefs/tuan-3.md). Vé 8 ký tự canonical, biểu mẫu nhập/dán (không camera); các phiếu Tuần 1 giữ nguyên.

**Frontend Tuần 2–3:** N4 gen/sửa Checkout/Payment/Lookup/Bookings/Tickets và E2E/RTL Customer–Guest; N5 gen/sửa shared SPA/SeatMap/Auth/Catalog/Admin/Operations, tooling/CI và duy nhất deploy. Phiếu Tuần 1 giữ lịch sử; xem [kiến trúc](design/kien-truc-nen-tang-n5.md) và [traceability](notes/requirement-traceability.md).
