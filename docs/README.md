# Tài liệu dự án

**Owner hiện hành Tuần 2–3:** N1 Auth/Users/Security/Core middleware/credential, Notification Service (ba template verify_email/reset_password/ticket_issued), Auth outbox và đo Lighthouse/CSR/SSR/bundle; N2 DB/Catalog/Showtimes/Reporting/Operations/check-in, API performance; N3 Hold/Booking/Ticket/Refund business và immutable Booking/Ticket outbox; N4 Payment/webhook sender/receiver/retry và frontend Checkout/Payment/Lookup/Bookings/Tickets, E2E Customer/Guest; N5 shared frontend/router/API client/Context/reducer, Catalog/Auth/Profile/SeatMap/Admin/Operations UI, Supabase/OpenAPI tooling/CI/Compose/Playwright runner và duy nhất deploy ba Render service + SPA Vercel, quản lý secret/env. N4/N5 cùng gen/sửa frontend theo feature; N1–N3 không sửa frontend. N1 đo web, N4 sửa frontend feature N4, N5 sửa shared/build/feature N5 và bàn giao production build, N1 đo lại. Notification chỉ nhận REST xác thực từ Core, không đọc Core DB hay có TICKET_SECRET/Hold-Booking keyring/Core outbox encryption key. Retry Core outbox vẫn thuộc từng producer. N3 cung cấp ticket payload/fixture, N1 giao Notification env/health/smoke cho N5. Phiếu Tuần 1 giữ nguyên; N4 đã thiết kế Notification contract.


**Phân công triển khai hiện hành (Tuần 2–3):** N1 Auth/Users/Security/Core middleware/credential helper, Notification Service (3 template `verify_email`, `reset_password`, `ticket_issued`), Auth outbox và đo Lighthouse/CSR/SSR/bundle. N2 migration/seed/DB isolation, Catalog/Showtimes/Reporting/Operations/check-in, Admin/Operations E2E, API performance. N3 Hold/Booking/Ticket/cancellation/refund business, immutable Booking/Ticket outbox và concurrency. N4 Payment Service/webhook transport/retry, frontend Checkout/Payment/Lookup/Bookings/Tickets, Customer/Guest E2E. N5 shared SPA architecture/router/API client/Context/reducer/dependencies, Catalog/Auth/Profile/SeatMap/Admin/Operations frontend, OpenAPI tooling/Supabase/Compose/CI/Playwright shared runner, duy nhất deploy ba backend Render + SPA Vercel và quản lý env/secrets. N4/N5 cùng gen/chỉnh sửa frontend đúng feature; N1–N3 không sửa frontend. N1 đo web, N4 sửa feature N4, N5 sửa shared/build/feature N5 và giao build, N1 đo lại. N1 nhận email Notification qua REST xác thực, không đọc DB Core/nhận TICKET_SECRET/Hold/Booking keyring/Core outbox encryption key. Auth outbox N1, Booking/Ticket outbox N3, Payment webhook N4; Core outbox retry theo từng producer, không chuyển toàn bộ sang N1. N3 bàn giao ticket payload/fixture; N1 bàn giao env/health/smoke Notification cho N5. Tuần 1 giữ nguyên, N4 là người thiết kế Notification contract.

- [Quy ước cấu hình](runbooks/configuration.md)
- [Quy trình đo hiệu năng CSR/SSR và API](runbooks/performance.md)
- [Ma trận truy vết yêu cầu và tiến độ](notes/requirement-traceability.md)

- [Triển khai Free và demo email](runbooks/deploy-free-and-email.md)
- [Thiết kế tổng thể và danh mục API](design/thiet-ke-cinema-ticket-booking.md)
- [Kiến trúc nền tảng và Front-end (N5)](design/kien-truc-nen-tang-n5.md) — sơ đồ SOA, route/component/Flux FE và thiết kế nền tảng Tuần 2.
- [API Contract](design/api-contract.md) — chi tiết 85 endpoint, headers bảo mật, input/output và mã lỗi.
- [Database Contract](design/database-contract.md) — schema đích, constraint, transaction và tích hợp.
- OpenAPI 3.1: [Core](../contracts/openapi.core.json) · [Payment](../contracts/openapi.payment.json) · [Notification](../contracts/openapi.notification.json) — request/response/status/permission và example; cơ chế credential HMAC được quy định trong Database Contract.
- [Yêu cầu bắt buộc và tiêu chí nghiệm thu](design/yeu-cau-bat-buoc-va-nghiem-thu.md) — công nghệ, database, API, FR, AC, bảo mật, kiểm thử, báo cáo và nghiệm thu.
- [Đối chiếu đề bài và triển khai Free](notes/audit/khoang-trong-thiet-ke-va-free.md)
- Phiếu giao việc **3 tuần** theo N1→N5: [Tuần 1](notes/task-briefs/tuan-1.md) (giữ nguyên), [Tuần 2](notes/task-briefs/tuan-2.md) (setup Supabase/DB, nghiệp vụ, UI mock), [Tuần 3](notes/task-briefs/tuan-3.md) (API thật, kiểm thử, triển khai)
- SQL và fixture tại [database](../database/), đặc tả OpenAPI tại [contracts](../contracts/)

**Tiến độ của code:** chạy luồng đọc danh mục và lịch chiếu. Đặc tả, phiếu giao việc và audit ghi phạm vi còn lại. Bản triển khai Free dùng một project với ba schema/role theo phương án đã chốt. Notification có đường gửi thử; các luồng Auth/Booking/soát vé vẫn nằm trong kế hoạch.



**Mã vé và soát vé (Tuần 2–3):** xem [Database Contract §3.3](design/database-contract.md#33-quy-ước-riêng-cho-mã-vé-8-ký-tự), [API Contract](design/api-contract.md), [Configuration](runbooks/configuration.md) và [phiếu Tuần 2](notes/task-briefs/tuan-2.md)/[Tuần 3](notes/task-briefs/tuan-3.md). Vé 8 ký tự canonical, biểu mẫu nhập/dán (không camera); các phiếu Tuần 1 giữ nguyên.

**Frontend Tuần 2–3:** N4 gen/sửa Checkout/Payment/Lookup/Bookings/Tickets và E2E/RTL Customer–Guest; N5 gen/sửa shared SPA/SeatMap/Auth/Catalog/Admin/Operations, tooling/CI và duy nhất deploy. Phiếu Tuần 1 giữ lịch sử; xem [kiến trúc](design/kien-truc-nen-tang-n5.md) và [traceability](notes/requirement-traceability.md).
