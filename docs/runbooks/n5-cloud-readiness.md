# N5 · Kiểm tra trước triển khai W2

Phạm vi AC03, AC05, AC08 và AC09. Các lệnh dưới đây chạy từ gốc dự án với Node 22, các gói từ hai lockfile và Python 3. Không sử dụng tài khoản hoặc cơ sở dữ liệu thật cho test. Xem [quy trình triển khai và email](deploy-free-and-email.md) và [cấu hình dự án](configuration.md).

## Supabase và Render

1. N5 xác nhận đúng project Supabase Free dành cho demo và giữ riêng PostgreSQL test. Cùng N2 kiểm tra trạng thái schema, bảng lịch sử migration, dữ liệu hiện có và phương án phục hồi trước khi thay đổi DB.
2. N2 xác nhận thứ tự và cách áp dụng DDL đích. [005_week3_contract.sql](../../database/005_week3_contract.sql) có điều kiện về dữ liệu cũ, cần đối chiếu sau 001–004 và trước khi nạp fixture. Với DB đã có giao dịch, phải có phương án chuyển dữ liệu và cấp lại vé từ owner. Hai runner `migrate-w3.mjs` và `seed-w3.mjs` chỉ dùng cho DB test cô lập. Không bỏ điều kiện bảo vệ để chạy trên Supabase.
3. N5 nhận quy trình migration/seed demo từ N2, thực thi trên môi trường đã được duyệt và lưu kết quả hai lượt chạy, không ghi URI. N2 xác minh schema và quyền. Kiểm tra ba tài khoản dịch vụ riêng chỉ được dùng schema tương ứng. Không dùng tài khoản owner cho runtime. Không mở các schema ứng dụng qua Data API. Xác nhận seed chung Payment/Refund/Webhook với N2 và N4.
4. Đối chiếu [Render Blueprint](../../render.yaml). Mỗi service dùng `NODE_ENV=production`, `DB_SSL_MODE=verify-full` và một `DATABASE_URL` riêng. Nếu có biến DB theo service, mã khởi động ưu tiên biến đó. Dùng URI trực tiếp `db.<project>.supabase.co` với role `cinema_<service>_app` hoặc hostname pooler Supabase với user `cinema_<service>_app.<project>`. Mã hóa ký tự đặc biệt trong mật khẩu. Không kèm tham số query TLS. Dùng cổng `5432` cho kết nối trực tiếp hoặc session pooler. Khi URI không ghi cổng, để trống `PGPORT` hoặc đặt `5432`. Với shared transaction pooler, ghi rõ cổng `6543` trong URI để runtime chọn đúng chế độ.
   Nếu dùng `DB_SSL_CA_FILE`, chạy kiểm tra ở nơi đã gắn file CA. File phải đọc được và có nội dung. Vẫn cần kiểm tra kết nối TLS thật để xác nhận CA phù hợp với endpoint.
5. Điền biến `sync: false` riêng trong từng dịch vụ. Đối chiếu chéo qua kho secret của nhóm, không chép giá trị vào tài liệu, build hoặc log. Mỗi service chạy một instance. Kiểm tra cấu hình hiện có trên Render khi cập nhật blueprint.
6. Chỉ trên môi trường demo cô lập, đặt thủ công `PAYMENT_SIMULATION_ENABLED=true` cho **cả Core và Payment**. Nếu thiếu, Core có thể trả 404 hoặc Payment trả 403 khi mô phỏng. Công cụ kiểm tra dưới đây dành cho demo. Không bật mô phỏng trên hệ thống giao dịch thật.

| Nơi đặt | Cấu hình cần đối chiếu |
|---|---|
| Core | `WEB_ORIGIN` là origin HTTPS của SPA. `PAYMENT_BASE_URL` dùng origin hoặc thêm `/api/v1`. `NOTIFICATION_BASE_URL` kết thúc bằng `/api/v1`. Giữ riêng JWT, credential, outbox, ticket và khóa ký Core. |
| Payment | `CORE_BASE_URL` là HTTPS của Core, có thể kèm `/api/v1`. Dùng public key Core, private key Payment. Đối chiếu hai API key theo chiều và webhook secret với Core. |
| Notification | Public key Core và API key Core → Notification khớp với Core. Dùng Resend và inbox demo đã được duyệt. `MAIL_ACTION_ORIGIN` khớp origin SPA. Không mở Mailpit ra Internet. |
| Web | Chỉ cho phép hai biến công khai sau với tiền tố VITE_. `VITE_API_BASE_URL` mặc định `/api/v1`, `VITE_DATA_SOURCE` để trống hoặc `api`. Đổi cả hai rewrite API và share trong [Vercel](../../apps/web/vercel.json) sang cùng origin Core thật sau khi có URL. |

## Kiểm tra ngoại tuyến

Trong shell riêng sạch, chỉ nạp cấu hình của **một** service. Ví dụ dưới đây dùng tệp riêng tư ngoài repository, thay đường dẫn bằng vị trí thực tế. Biến đã có trong shell được Node ưu tiên. Không gửi tệp qua GitHub.

```sh
node --env-file=/private/core.env scripts/check-cloud.mjs core
node --env-file=/private/payment.env scripts/check-cloud.mjs payment
node --env-file=/private/notification.env scripts/check-cloud.mjs notification
node --env-file=/private/web.env scripts/check-cloud.mjs web
```

Mã thoát 1 báo cấu hình chưa đạt. Lệnh chỉ in tên trường hoặc nhóm lỗi. Với web, lệnh cũng kiểm tra hai rewrite đã hết placeholder. CI dùng fixture cho cả bốn profile, không cần secret cloud. PASS chỉ xác nhận cấu hình ngoại tuyến. Sau khi có quyền truy cập, N5 cần kiểm tra TLS, đăng nhập từng role, quyền chéo schema, ba `/health`, proxy SPA, liên kết chia sẻ và email demo. Chỉ ghi SHA, thời điểm, HTTP status và kết luận đã ẩn dữ liệu nhạy cảm.

## Kiểm tra artifact và minh chứng

- `python scripts/check-artifacts.py <file hoặc thư mục> ...` kiểm tra log, JSON, XML/JUnit, tệp text, ZIP và ZIP nhúng trong HTML Playwright. `--run` trước lệnh giữ stdout và stderr trong tệp tạm đến khi quét đạt. Mã 1 khi phát hiện mẫu, 2 khi không đọc được đầu vào, thiếu file hoặc vượt giới hạn. Chế độ chạy lệnh giữ mã lỗi của tiến trình khi log an toàn.
- Giới hạn 32 MiB mỗi tệp, 256 MiB cộng dồn và ba mức lồng. Không quét được thông tin hiển thị trong ảnh hoặc mọi định dạng nhị phân. Cần xem lại thủ công trước khi chia sẻ. Workflow chỉ upload từng nhóm artifact sau khi scan tương ứng thành công. Riêng bản build web và kết quả RTL cần cả bước Secret hygiene và bước quét frontend thành công. Nếu bị chặn, xử lý nơi sinh dữ liệu và thu hồi credential thật nếu đã bị lộ.
- [Hai nhóm Compose](../../tests/e2e/README.md#running-all-compose-suites) dùng hai stack riêng. Kết quả mới nhất nằm trong `test-results/n5-compose/{operations,booking}.json`. Quét và lưu riêng trước khi mock dọn thư mục. Chỉ sao chép bản tóm tắt đạt kiểm tra, không đưa trace, screenshot hay report thô vào Git. `baseSha` chỉ commit nền, `dirty` cho biết worktree có thay đổi khi bắt đầu. Health là kiểm tra stack trước fixture. Mỗi test được đếm một lần theo kết quả cuối, tách riêng flaky. Lỗi dự kiến vẫn tính là failed. Retries đếm số lượt chạy thêm. Khi khởi tạo lỗi, số liệu chưa có là `null`.
- Kiểm tra bằng `node --test test/n5-readiness.test.js test/n5-compose.test.js`, `python test/n5-artifacts.py`, `node packages/contracts/registry/inventory.mjs`. Xem [hướng dẫn registry](../../packages/contracts/README.md) khi tiếp nhận metadata.
