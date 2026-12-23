# N5 · Kiểm tra tích hợp trước phát hành

Ngày 23/12/2026, nhánh `test/w3-n5-integration-readiness` dựa trên [7dd0d03](https://github.com/DucPham-it/cinema-order-web/commit/7dd0d03). Các lần chạy local dưới đây dùng thay đổi chưa commit. Trạng thái nghiệm thu nằm ở [AC01 và AC24](../notes/ac-evidence.md#w3-n5-evidence).

## Phân biệt CI và local

- [CI của #50](https://github.com/DucPham-it/cinema-order-web/actions/runs/51325135013) trên `7dd0d03` có 3 job Actions và 2 kiểm tra Vercel đạt. [Coverage API](https://github.com/DucPham-it/cinema-order-web/actions/runs/51325135013/artifacts/17658919206) đạt 2.100/2.478 dòng (84,74%, 47 file). [Playwright mock](https://github.com/DucPham-it/cinema-order-web/actions/runs/51325135013/job/158557967717) đạt 69/69. Cần chạy CI trên SHA phát hành.
- Local dùng Node 22 và Edge. `npm run contracts:check` khớp 3 spec. `npm run contracts:lint` còn 3 cảnh báo URL máy chủ mẫu. `node --test test/n5-compose.test.js test/n5-readiness.test.js test/n5-deployment.test.js` đạt 49/49.
- `node apps/web/node_modules/vitest/vitest.mjs run --root apps/web --maxWorkers=2` đạt 187/187. Playwright mock với `--retries=0` đạt 69/69. Đã quét báo cáo mock và bundle bằng `scripts/check-artifacts.py`. `npm --prefix apps/web run build` và `node scripts/check-secrets.mjs` đạt. Chunk reports 423,65 kB (gzip 123,18 kB). N1 đo hiệu năng web trên build bàn giao.
- Chạy [bốn nhóm Compose](../../tests/e2e/README.md#running-all-compose-suites) trên bốn stack mới. [Tóm tắt máy đọc được](w3-n5-compose.json) ghi UUID chung của lượt chạy, SHA nền, thời gian và kết quả từng nhóm. Runner kiểm tra Mailpit cho cả hai nhóm Auth và yêu cầu ID Playwright duy nhất. Lệnh `summary` chỉ nhận đủ bốn nhóm cùng UUID, SHA và trạng thái Git. Với `dirty: true`, kết quả chỉ dùng để kiểm tra local, cần chạy lại trên bản phát hành sạch. Lần đầu gộp Auth bị 429 khi Staff đăng nhập sau Customer. Tách stack giữ nguyên giới hạn 10 lần đăng nhập/IP/15 phút của Core.

| Nhóm | Đạt | Phạm vi |
|---|---:|---|
| auth-staff | 2/2 | N1 tạo Staff/Manager, đăng nhập trực tiếp và vòng đời mật khẩu |
| auth-customer | 3/3 | N1 xác minh email, profile, đăng xuất và tách tài khoản |
| operations | 2/2 | N2 dùng API quản trị và form soát vé |
| booking | 10/10 | Booking Flow, tích hợp thanh toán và Catalog smoke |

Không có test bị bỏ qua, flaky hay retry trong bốn lượt tách biệt. Chưa đủ căn cứ chốt cả năm luồng. Vẫn cần N2 nghiệm thu CRUD qua giao diện, vận hành suất và danh sách khán giả. Chỉ lưu bản tóm tắt đã quét, giữ riêng trace, ảnh và dữ liệu đăng nhập.

## Đối chiếu giao diện với Core thật

Dùng bản build trong Compose test mới. Mỗi lần mở trực tiếp và tải lại `/operations/reports`, thử Admin và Manager tại 360, 768 và 1280 px. Chọn kỳ từ đầu tháng đến 14 ngày sau ngày chạy để bao gồm suất đã seed. So sánh từng phản hồi GET sales với giao diện sau khi áp dụng bộ lọc.

| Nhóm | Số dòng ở trang đầu của từng vai trò | Kết quả |
|---|---:|---|
| day | 2 | Khớp |
| cinema | 1 | Khớp |
| movie | 2 | Khớp |

Cả 18 tổ hợp đều hiển thị biểu đồ. Bảy chỉ số tổng và từng ô bảng khớp dữ liệu Core theo định dạng Việt Nam. Manager không gửi bộ lọc rạp. Nhấn Enter trên liên kết dưới tiêu đề biểu đồ chuyển tiêu điểm đến bảng. Không đo kích thước từng cột biểu đồ. Kiểm tra tải lỗi, thử lại và phân trang bằng RTL với dữ liệu mô phỏng.

- Đã kiểm tra tràn ngang trang ở ba kích thước trên Dashboard, Suất chiếu, Đơn đặt vé và Catalog Admin. Trang chia sẻ phim trả 200, hiện tên phim khi tắt JavaScript và tải lại được. Còn kiểm tra WCAG AA trên bản cuối.
- Logout Admin và Manager trả 200, cookie HttpOnly của phiên biến mất và truy cập trực tiếp báo cáo chuyển về login. Việc thu hồi refresh family cần đối chiếu bằng chứng N1.
- Sau mỗi lượt, hạ project test bằng lệnh trong hướng dẫn. Không dùng DB demo hoặc cloud.

## Trước khi phát hành

1. Từ clone sạch trên SHA cuối, chạy hướng dẫn [README](../../README.md). `node scripts/demo-compose.mjs check` chỉ xác nhận cấu hình. Chờ N2 bàn giao runner migrate/seed demo. Compose test dùng DB tạm và không chứng minh lệnh `docker compose up` khởi chạy đủ dịch vụ.
2. Theo [runbook](../runbooks/n5-cloud-readiness.md), xác minh quyền DB, cấu hình riêng từng service và secret. Thay cả hai rewrite API và share trong [Vercel](../../apps/web/vercel.json) khi có origin Core thật. Kiểm tra lại origin SPA trước khi triển khai.
3. Kiểm tra HTTPS, `/health` của cả ba dịch vụ, Swagger, SPA, SSR, webhook và email demo. Ghi URL thật, SHA, thời điểm, kết quả và quyền truy cập trong AC23. Chưa triển khai hoặc xác minh cloud ở lượt này.
4. Lưu liên kết CI và artifact cuối trong AC18/19, ghép bằng chứng của từng chủ sở hữu ở AC24 và chờ reviewer xác nhận.
