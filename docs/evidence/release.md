# N5 · Kiểm tra tích hợp trước phát hành

<a id="n5-handoff-2812"></a>
## N5 · Bàn giao ngày 28/12/2026 sau [#96](https://github.com/DucPham-it/cinema-order-web/pull/96)

[Main `e9efa2d`](https://github.com/DucPham-it/cinema-order-web/commit/e9efa2da6f921d5818804778dbb37f9d3ac5198c) đạt 5/5 job CI. Lúc 10:35:57 (UTC+7), 16/16 yêu cầu HTTPS đến [bản demo](../../README.md#truy-cập-bản-demo) trả 200. Hai kết quả này chưa xác nhận SHA đang chạy trên Render và Vercel.

### CI của main

[Run 52210409647](https://github.com/DucPham-it/cinema-order-web/actions/runs/52210409647) hoàn tất lúc 09:38:37 (UTC+7). Run này chưa bao gồm thay đổi của nhánh bàn giao. Bản sửa OpenAPI của [#99](https://github.com/DucPham-it/cinema-order-web/pull/99) tại `85db97c` cũng đã [qua CI](https://github.com/DucPham-it/cinema-order-web/actions/runs/52126202971).

| Job | Kết quả | Artifact |
|---|---|---|
| [Contracts, unit, RTL và build](https://github.com/DucPham-it/cinema-order-web/actions/runs/52210409647/job/161452760190) | Bộ Vitest backend đạt 871/871 trên 50 file. Coverage dòng API đạt 2.738/3.078 (88,95%) trên 54 file, vượt ngưỡng 60%. Đã đối chiếu log với `total.lines` trong `coverage-summary.json`. | [Foundation](https://github.com/DucPham-it/cinema-order-web/actions/runs/52210409647/artifacts/18015967907) · [Coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/52210409647/artifacts/18015158576) · [API perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/52210409647/artifacts/18015133497) |
| [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/52210409647/job/161452760142) | 196 ca mock và 24 ca bố cục nút Google đạt. | [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/52210409647/artifacts/18015354869) |
| [Compose với Core thật](https://github.com/DucPham-it/cinema-order-web/actions/runs/52210409647/job/161452759701) | 46 đạt, 0 lỗi, 0 bỏ qua. Còn đối chiếu [năm luồng nghiệp vụ](#n5-handoff-e2e) trên bản chốt. | Log job |
| [Migration, seed và HTTP](https://github.com/DucPham-it/cinema-order-web/actions/runs/52210409647/job/161452760151) | Hai lượt kiểm tra sandbox cùng đạt 22/22. | Log job |
| [Kiểm tra phụ thuộc](https://github.com/DucPham-it/cinema-order-web/actions/runs/52210409647/job/161452760235) | Cả bốn lượt audit báo 0 lỗ hổng tại thời điểm chạy. | Log job |

<a id="n5-cloud-2812"></a>
### Kiểm tra cloud chỉ đọc

Chạy trên cây làm việc ghép `69d6344` với `e9efa2d` trước khi tạo commit. Các lệnh sau chạy từ thư mục gốc sau khi cài hai lockfile. Bốn biến chỉ chứa địa chỉ công khai.

```powershell
$env:CORE_ORIGIN = 'https://cinema-core.onrender.com'
$env:PAYMENT_ORIGIN = 'https://cinema-payment-1kqs.onrender.com'
$env:NOTIFICATION_ORIGIN = 'https://cinema-notification-m5w6.onrender.com'
$env:WEB_ORIGIN = 'https://cinema-order-web.vercel.app'
node scripts/cloud-smoke.mjs blueprint
node scripts/cloud-smoke.mjs origins
node scripts/check-cloud.mjs web
node scripts/cloud-smoke.mjs http
```

- **Cấu hình.** Ba lệnh đầu đạt khi kiểm tra Blueprint, các địa chỉ công khai và cấu hình web ngoại tuyến. Các lệnh này không đọc biến môi trường riêng trên Render.
- **HTTPS.** Từ 10:35:57 đến 10:36:09 (UTC+7), cả ba `/health` báo đúng dịch vụ và DB sẵn sàng. Core và Payment mỗi dịch vụ đạt năm kiểm tra gồm Swagger UI, ba tệp JavaScript và OpenAPI JSON. SPA, danh sách phim qua proxy và HTML chia sẻ có Open Graph đều đạt.
- **OpenAPI.** Đối chiếu riêng `/openapi.json` với `contracts/openapi.{core,payment}.json` trên main. Hai trường `paths` và `components` khớp cho từng dịch vụ, gồm 95 operation Core và 3 operation Payment. Kết quả so sánh đặc tả chưa xác nhận hành vi của từng API.

### Thanh toán và email

**Khôi phục thanh toán cho đơn mới.** [Đức (N4) xác nhận qua cập nhật ở #100](https://github.com/DucPham-it/cinema-order-web/issues/100#issuecomment-8138434689) đã sửa `PAYMENT_BASE_URL` và triển khai lại Core sáng 28/12/2026. GitHub ghi nhận hai lần triển khai Core thành công lúc 00:13:21 và 00:15:33 (UTC+7). N5 đối chiếu dữ liệu Core và Payment trên Supabase từ 22:00 ngày 27/12 đến trước 00:30 ngày 28/12. Ba giao dịch mới lúc 00:16:56, 00:23:47 và 00:23:57 đều thành công. Payment đã gửi webhook, Core đã xử lý sự kiện, xác nhận đơn và phát hành vé. Cả ba giao dịch đều có trước khi mở [#102](https://github.com/DucPham-it/cinema-order-web/pull/102).

**HTTP 502 của Payment.** Việc sửa URL ở Core chưa giải thích được phản hồi HTTP 502 khi gọi trực tiếp `/health` của Payment. Chưa xác minh nguyên nhân gốc. Trước khi chốt AC23, cần đối chiếu log lúc xảy ra lỗi với SHA triển khai của từng dịch vụ và kiểm tra lại toàn bộ luồng trên bản phát hành.

**Đơn cũ.** Trong 17 tác vụ `payment.create` ở khoảng thời gian trên, 14 tác vụ thất bại sau bốn lượt xử lý (13 `PAYMENT_UNAVAILABLE`, 1 `PAYMENT_TIMEOUT`). Trường hợp đơn cũ tiếp tục nhận HTTP 202 khi tác vụ outbox đã ở trạng thái `failed` vẫn được theo dõi tại [#102](https://github.com/DucPham-it/cinema-order-web/pull/102). Chưa xác minh các đơn này đã phục hồi.

**Email.** Ba tác vụ `notification.send` trong khoảng đối chiếu báo HTTP 403. Một tác vụ khác tạo lúc 00:37:27 có trạng thái `sent`. Chưa xác minh thư đã đến hộp thư demo.

<a id="n5-catalog-7b85d60"></a>
## N5 · Kiểm tra Catalog sau cập nhật #93 ngày 27/12/2026

Ghép local `107a6fb` với [#93 tại 7b85d60](https://github.com/DucPham-it/cinema-order-web/pull/93/commits/7b85d60abe0237d49428a40c4b7c6ed7bfce0bec). Kiểm tra UI Localization ở thư mục riêng từ cùng mốc Catalog. `a764276` đã bao gồm `7b85d60`. Mã cây Git dưới đây ghi nhận nội dung trước khi cập nhật tài liệu.

| Bản ghép | Cây Git | Sandbox + Compose | Preview với HTTP giả lập | Tải lại / báo cáo / SSR với Core thật |
|---|---|---:|---:|---:|
| Catalog + #93 | `085c695cf061d78b5625af4e7b65e9840676aee9` | 44/44 | 133/133 | 27 / 18 / 3 |
| Catalog + UI Localization | `9444e794418a6df3a034ef90cb74b6016dcb0fd1` | 44/44 | 137/137 | 27 / 18 / 3 |

- Trên Windows, Node 24.21.0 và Chromium, chạy [Compose acceptance](../../tests/e2e/README.md#n5-compose-acceptance) với DB sandbox, Catalog UI và axe. Mỗi bản chạy trên DB riêng. Ở 360, 768 và 1280 px, kiểm tra tải lại, focus và axe cho khách, Admin, Manager. Đối chiếu các hàng và tổng báo cáo theo ngày, rạp, phim với Core cho hai vai trò quản lý, kiểm tra biểu đồ SVG và trang chia sẻ phim. Mỗi bản còn qua 6 ca bàn phím, đăng xuất, 5 phản hồi 422 và 1 phản hồi 429. Các lượt UI chạy riêng với 44 test sandbox.
- Dùng `CI=true` và `npx playwright test --config playwright.n5-preview.config.js --retries=0 --workers=2` trên bản build production. Cả hai lượt đều không bỏ qua ca nào. Riêng Catalog + #93 còn đạt 310/310 Vitest frontend và 180/180 Playwright mock mặc định. Phạm vi axe giới hạn ở các trạng thái đã mở.

### Hồi quy Catalog sau rà soát ngày 27/12/2026

Trên bản ghép local `107a6fb` + `7b85d60` sau khi sửa runner, hai bộ sandbox và Compose đạt 47/47, không bỏ qua ca nào. Lượt chạy riêng với Core thật đạt 27 lượt tải lại kèm focus và axe, 18 báo cáo và 3 lượt SSR. Các số liệu này chỉ áp dụng cho Catalog. Bản ghép thử UI Localization ở bảng trên dùng runner cũ.

- Kiểm tra từng ô tên, doanh thu ròng, vé hiệu lực, tỷ lệ lấp đầy và toàn bộ dòng vé hủy, ghế đã bán, sức chứa. Ví dụ, `11 / 20` phải bị từ chối khi Core trả `1 / 2`.
- Recharts bỏ cột có doanh thu bằng 0. Kiểm tra số cột hiển thị với doanh thu khác 0 và nhãn trục khớp Core khi cả kỳ bằng 0. Thử riêng SalesChart với dữ liệu hỗn hợp và toàn số 0 ở ba chiều rộng đạt 6/6 trên Chromium, không nạp CSS ứng dụng trong phép thử riêng.
- Kiểm tra focus bị ẩn bởi phần tử cha và đối chiếu `title`, `main h1`, `og:title` từ HTML gốc đã giải mã thực thể, kể cả tên phim chứa ký tự đặc biệt.

Production preview đạt 133/133. Playwright mock lần đầu đạt 179/180, hết thời gian chờ liên kết đặt mật khẩu theo ID ở 768 px. Ca này đạt 5/5 khi chạy riêng, sau đó cả bộ kiểm thử đạt 180/180 khi tắt retry. Chưa xác định nguyên nhân lần chờ quá hạn.

<a id="n5-ci-2712"></a>
### CI trên các SHA nguồn

| Nguồn và run | Dòng API được chạy trên 49 file | Playwright mock | Job |
|---|---:|---:|---|
| [main · 00ba67b](https://github.com/DucPham-it/cinema-order-web/actions/runs/52056547148) | [2.393/2.688 (89,02%)](https://github.com/DucPham-it/cinema-order-web/actions/runs/52056547148/artifacts/17953779193) | [144 đạt](https://github.com/DucPham-it/cinema-order-web/actions/runs/52056547148/artifacts/17955255255) | [Audit](https://github.com/DucPham-it/cinema-order-web/actions/runs/52056547148/job/160959579220) · [Compose](https://github.com/DucPham-it/cinema-order-web/actions/runs/52056547148/job/160959578871) |
| [#93 · 7b85d60](https://github.com/DucPham-it/cinema-order-web/actions/runs/52082543545) | [2.398/2.693 (89,04%)](https://github.com/DucPham-it/cinema-order-web/actions/runs/52082543545/artifacts/17964014947) | [180 đạt](https://github.com/DucPham-it/cinema-order-web/actions/runs/52082543545/artifacts/17964604753) | [Audit](https://github.com/DucPham-it/cinema-order-web/actions/runs/52082543545/job/161042470538) · [Compose](https://github.com/DucPham-it/cinema-order-web/actions/runs/52082543545/job/161042470613) |

Cả hai run đạt 5/5 job Actions và vượt ngưỡng 60% dòng API. Cần chạy CI riêng trên SHA phát hành. Các commit đã merge liên quan tới triển khai, DB, Compose và Swagger gồm [#81 · 5cd26e0](https://github.com/DucPham-it/cinema-order-web/commit/5cd26e0158c09ce148eb57010c1613079662db85), [#82 · 630d240](https://github.com/DucPham-it/cinema-order-web/commit/630d2407e243236b7780f8639d2b1eed70870bc3), [#87 · bfa4874](https://github.com/DucPham-it/cinema-order-web/commit/bfa4874a79bdaa04d6759f3507fcf0b5be91c148), [#89 · 00ba67b](https://github.com/DucPham-it/cinema-order-web/commit/00ba67bb82581f6c7af2412567d06781ae13b2f6), [#91 · e8b1238](https://github.com/DucPham-it/cinema-order-web/commit/e8b12386e27df1dd8fade31cdf8b1bd3277a272e).

<a id="n5-cloud-2712"></a>
### Kiểm tra công khai trên Render và Vercel

Lúc 15:59:32 ngày 27/12/2026 (UTC+7), 16/16 kiểm tra chỉ đọc trả HTTP 200. Chạy `node scripts/cloud-smoke.mjs blueprint`, `node scripts/check-cloud.mjs web`, sau đó dùng bốn origin công khai bên dưới cho hai chế độ `origins` và `http` của [cloud-smoke](../../scripts/cloud-smoke.mjs).

| Dịch vụ | Kiểm tra |
|---|---|
| [Vercel](https://cinema-order-web.vercel.app) | SPA, proxy `/api/v1/movies`, HTML và Open Graph của trang chia sẻ phim |
| [Core](https://cinema-core.onrender.com/health) | Đúng dịch vụ, DB sẵn sàng, [Swagger](https://cinema-core.onrender.com/docs/), bundle, preset, init và OpenAPI JSON |
| [Payment](https://cinema-payment-1kqs.onrender.com/health) | Đúng dịch vụ, DB sẵn sàng, [Swagger](https://cinema-payment-1kqs.onrender.com/docs/), bundle, preset, init và OpenAPI JSON |
| [Notification](https://cinema-notification-m5w6.onrender.com/health) | Đúng dịch vụ và DB sẵn sàng |

GitHub ghi nhận triển khai thành công ở `cdb96b7` trên `feat/supabase-integration` cho Core, Payment và Notification (ID lần lượt `8863358478`, `8863358486`, `8863358521`). Chưa xác định SHA đang phục vụ từng URL. Máy kiểm tra thiếu cấu hình riêng để xác nhận các profile Core, Payment, Notification và Google. Cần đối chiếu biến môi trường, quyền DB thực tế của tiến trình, đăng nhập, đặt vé, webhook, email và quyền người chấm trước khi chốt release.

<a id="n5-review-2712"></a>
### W3-N5-AC26 · Review chéo đến 27/12/2026

N5 (`havanng0201-lgtm`) đã review 19 PR dưới đây. Mỗi quyết định gắn với bản đã xem. Trao đổi sau khi yêu cầu sửa không đồng nghĩa với duyệt.

| Mã | Tên thành viên | GitHub | PR và phạm vi | Review và phản hồi của N5 |
|---|---|---|---|---|
| N1 | Ly Ngoc Chau | @qaztyhn | [#38](https://github.com/DucPham-it/cinema-order-web/pull/38) Auth | [Yêu cầu sửa c4d6f04](https://github.com/DucPham-it/cinema-order-web/pull/38#pullrequestreview-6422604907) → [Nhận xét 6edb1a8](https://github.com/DucPham-it/cinema-order-web/pull/38#pullrequestreview-6423776394) → [Duyệt c517617](https://github.com/DucPham-it/cinema-order-web/pull/38#pullrequestreview-6427811094) |
| N4 | Duc Pham | @DucPham-it | [#40](https://github.com/DucPham-it/cinema-order-web/pull/40) Webhook | [Duyệt b34fcde](https://github.com/DucPham-it/cinema-order-web/pull/40#pullrequestreview-6427937142) |
| N3 | NguyenKhanhHoang | @KirinVN1902 | [#42](https://github.com/DucPham-it/cinema-order-web/pull/42) Booking | [Duyệt de83df7](https://github.com/DucPham-it/cinema-order-web/pull/42#pullrequestreview-6430710864) |
| N4 | Duc Pham | @DucPham-it | [#43](https://github.com/DucPham-it/cinema-order-web/pull/43) Payment và QR | [Yêu cầu sửa 3e771f9](https://github.com/DucPham-it/cinema-order-web/pull/43#pullrequestreview-6434232126) → [Duyệt 00e2903](https://github.com/DucPham-it/cinema-order-web/pull/43#pullrequestreview-6480603221) |
| N2 | Nguyen Phan Khanh Dang | @DangSkywalker | [#47](https://github.com/DucPham-it/cinema-order-web/pull/47) Quyền Admin | [Yêu cầu sửa 6a77072](https://github.com/DucPham-it/cinema-order-web/pull/47#pullrequestreview-6459540817) → [Duyệt 6b923b0](https://github.com/DucPham-it/cinema-order-web/pull/47#pullrequestreview-6478525723) |
| N1 | Ly Ngoc Chau | @qaztyhn | [#54](https://github.com/DucPham-it/cinema-order-web/pull/54) Hồi quy tích hợp | [Nhận xét 8198d1c](https://github.com/DucPham-it/cinema-order-web/pull/54#pullrequestreview-6493036012) |
| N1 | Ly Ngoc Chau | @qaztyhn | [#55](https://github.com/DucPham-it/cinema-order-web/pull/55) Hết hạn thanh toán | [Duyệt bfc59ae](https://github.com/DucPham-it/cinema-order-web/pull/55#pullrequestreview-6493034374) |
| N3 | NguyenKhanhHoang | @KirinVN1902 | [#56](https://github.com/DucPham-it/cinema-order-web/pull/56) Minh chứng AC | [Yêu cầu sửa 04da277](https://github.com/DucPham-it/cinema-order-web/pull/56#pullrequestreview-6493218651) → [Duyệt 03409a1](https://github.com/DucPham-it/cinema-order-web/pull/56#pullrequestreview-6496168304) |
| N1 | Ly Ngoc Chau | @qaztyhn | [#57](https://github.com/DucPham-it/cinema-order-web/pull/57) Hủy đơn | [Duyệt aa8d04d](https://github.com/DucPham-it/cinema-order-web/pull/57#pullrequestreview-6496168437) |
| N2 | Nguyen Phan Khanh Dang | @DangSkywalker | [#60](https://github.com/DucPham-it/cinema-order-web/pull/60) Catalog và DB | [Yêu cầu sửa d6d9b1d](https://github.com/DucPham-it/cinema-order-web/pull/60#pullrequestreview-6498288577) → [Duyệt f7ec2f2](https://github.com/DucPham-it/cinema-order-web/pull/60#pullrequestreview-6505590278) |
| N3 | NguyenKhanhHoang | @KirinVN1902 | [#61](https://github.com/DucPham-it/cinema-order-web/pull/61) Giao diện | [Yêu cầu sửa 73272ac](https://github.com/DucPham-it/cinema-order-web/pull/61#pullrequestreview-6502277729) |
| N2 | Nguyen Phan Khanh Dang | @DangSkywalker | [#63](https://github.com/DucPham-it/cinema-order-web/pull/63) TMDB | [Duyệt c8570db](https://github.com/DucPham-it/cinema-order-web/pull/63#pullrequestreview-6505618649) |
| N1 | Ly Ngoc Chau | @qaztyhn | [#65](https://github.com/DucPham-it/cinema-order-web/pull/65) Prototype | [Yêu cầu sửa b821fde](https://github.com/DucPham-it/cinema-order-web/pull/65#pullrequestreview-6505904315) → [Trao đổi 5604891](https://github.com/DucPham-it/cinema-order-web/pull/65#issuecomment-8067812233) → [Trao đổi fd3c16a](https://github.com/DucPham-it/cinema-order-web/pull/65#issuecomment-8087265187) |
| N1 | Ly Ngoc Chau | @qaztyhn | [#66](https://github.com/DucPham-it/cinema-order-web/pull/66) Google | [Yêu cầu sửa f2a4ceb](https://github.com/DucPham-it/cinema-order-web/pull/66#pullrequestreview-6508230747) → [Duyệt 00b2968](https://github.com/DucPham-it/cinema-order-web/pull/66#pullrequestreview-6508439708) |
| N1 | Ly Ngoc Chau | @qaztyhn | [#69](https://github.com/DucPham-it/cinema-order-web/pull/69) SeatMap | [Yêu cầu sửa fe864d9](https://github.com/DucPham-it/cinema-order-web/pull/69#pullrequestreview-6513092070) |
| N3 | NguyenKhanhHoang | @KirinVN1902 | [#70](https://github.com/DucPham-it/cinema-order-web/pull/70) Đặc tả cộng đồng | [Yêu cầu sửa 8c28b8e](https://github.com/DucPham-it/cinema-order-web/pull/70#pullrequestreview-6513012894) |
| N3 | NguyenKhanhHoang | @KirinVN1902 | [#71](https://github.com/DucPham-it/cinema-order-web/pull/71) Giao diện | [Yêu cầu sửa d1a58aa](https://github.com/DucPham-it/cinema-order-web/pull/71#pullrequestreview-6513187871) |
| N1 | Ly Ngoc Chau | @qaztyhn | [#88](https://github.com/DucPham-it/cinema-order-web/pull/88) Giao diện và CI | [Yêu cầu sửa 6413d11](https://github.com/DucPham-it/cinema-order-web/pull/88#pullrequestreview-6519201199) → [Trao đổi về #92](https://github.com/DucPham-it/cinema-order-web/pull/88#issuecomment-8110409269) → [Trao đổi feb5514](https://github.com/DucPham-it/cinema-order-web/pull/88#issuecomment-8115899721) |
| N1 | Ly Ngoc Chau | @qaztyhn | [#91](https://github.com/DucPham-it/cinema-order-web/pull/91) Swagger | [Duyệt fc1bd0e](https://github.com/DucPham-it/cinema-order-web/pull/91#pullrequestreview-6518403985) |

<a id="n5-catalog-ui-93"></a>
## N5 · Catalog và giao diện tích hợp ngày 27/12/2026

N5 kiểm tra local trên `fc4e7da` ghép [#93](https://github.com/DucPham-it/cinema-order-web/pull/93) tại `97ecd10`, cây Git trước khi bổ sung tài liệu, runner và regression test là `4bd6f01402186aad3d75863fb8b8490c2bd6d7ab`. Bản ghép gồm #88 tại `6413d11`, #89 và #92. Chưa có CI riêng cho bản ghép. [Sơ đồ route và state](../design/kien-truc-nen-tang-n5.md) ghi phạm vi N5 và các màn N4 bàn giao.

### API thật trên Docker Compose

Chạy nguyên khối [N5 Compose acceptance](../../tests/e2e/README.md#n5-compose-acceptance) từ thư mục gốc trong Bash. Bật `N5_SANDBOX_DB=1` cho migration/seed và `N5_CATALOG_UI=1` cho [kịch bản Catalog](../../scripts/n5-catalog-ui.mjs), cùng các cờ live, browser, contract và axe trong khối lệnh. Windows cần Docker Desktop, Git Bash và `N5_BASH` trỏ đến bash.exe để chạy hai test shell. Lượt kiểm tra local dùng Node 24.21.0, Chromium và axe-core 4.14.1.

Hai bộ `test/n5-sandbox.test.js`, `test/n5-compose-acceptance.test.js` đạt 41/41 lần đầu và 44/44 sau khi thêm ba regression test về chọn phản hồi báo cáo, outline và biểu đồ. Các số đếm UI sau đây thuộc lượt chạy riêng của runner. Có 8 migration, 7 người dùng, 5 phim. Swagger Core khớp 83 cặp method/path, gồm `POST /auth/google` từng thiếu ở lượt trước. Chưa so khớp toàn bộ schema phản hồi. Runner đạt 6 ca bàn phím, axe, đăng xuất, 5 phản hồi 422 với body đã đổi và 1 phản hồi 429 nguyên trạng từ Core.

N5 dùng Playwright kiểm tra giao diện với Core local, không giả lập phản hồi. Mỗi hàng dưới đây chạy ở 360, 768 và 1280 px. Mở trực tiếp, tải lại, kiểm tra URL, GET 200, vùng main, phần tử nhận Tab đầu giao với viewport và có `:focus-visible` với outline CSS khác màu trong suốt, độ rộng dương, tràn ngang toàn trang và axe với nhóm quy tắc A/AA của WCAG 2.0 và 2.1.

| Phiên | Trang | Mẫu sau reload |
|---|---|---|
| Khách | Trang chủ, chi tiết phim đầu tiên từ API | 6/6 |
| Admin | Danh mục rạp, người dùng, lịch vận hành, báo cáo ngày | 12/12 |
| Manager | Lịch vận hành, báo cáo ngày | 6/6 |
| Admin | Form tạo Staff/Manager | 3/3 |

- Cả 27 mẫu không tràn ngang và không có vi phạm axe trong phạm vi quét. Mở và tải lại `/share/movies/:movieId` ở ba kích thước, HTML trả về 200 và chứa tên phim từ Core. Đây là kiểm tra theo mẫu, chưa đủ kết luận WCAG AA toàn ứng dụng.
- AC05/09. Trên `/admin/users/new`, đối chiếu ID và tên rạp với `GET /cinemas`, chọn lần lượt Staff và Manager cùng rạp hợp lệ. Lượt đăng nhập bổ sung gặp 429 sau nhiều lần đăng nhập. Kiểm tra lại trên project Compose mới với cùng cấu hình. Không gửi lệnh tạo tài khoản. Cần đối chiếu E2E tạo và đăng nhập do N1 bàn giao.
- AC07. Tại `/operations/reports`, lần lượt nhóm ngày, rạp và phim cho Admin và Manager. 18/18 tổ hợp có SVG biểu đồ hiển thị sau khi cuộn với ít nhất 50% diện tích giao viewport. Nhãn hàng trong bảng và các chỉ số tổng hợp khớp Core (doanh thu ròng, vé, combo, số vé phát hành, hiệu lực, tỷ lệ lấp đầy, ghế bán/sức chứa). Mỗi nhóm có một hàng trong seed. Runner chỉ nhận GET của bảng với đúng `groupBy`, `page=1` và `pageSize=12`. Không suy ra chiều cao từng cột biểu đồ từ số liệu API. Manager còn gọi cùng endpoint với `groupBy=movie&pageSize=100` để nạp lựa chọn phim. Lượt thăm dò chỉ lọc theo đường dẫn chưa xác nhận được bảng Manager ở 768 px, lượt cuối tách theo nhóm và phân trang.
- Các project tạm được dọn sau khi kiểm tra quyền sở hữu. Kết quả này chỉ bổ sung minh chứng giao diện N5, chưa thay thế năm luồng nghiệp vụ do N1, N2 và N4 bàn giao.

### Kiểm thử local và kích thước bản build

- Node 24.21.0, `node --test test/n5-*.test.js test/contracts.test.js` đạt 154/159 sau khi bổ sung regression test. Năm ca cần trình duyệt được bỏ qua ở lượt offline và đều đạt trong bộ Compose 44/44. Vitest trên cinema-shell, forms và operations/workspace đạt 70/70.
- `npx playwright test --config playwright.n5-preview.config.js --retries=0 --workers=2` đạt 132/132 trên bản build với API giả lập. Lượt dev server với `npx playwright test --retries=0 --workers=2` đạt 176/176. Không gộp số ca này với API thật.
- `npm --prefix apps/web run build -- --manifest` thành công. Theo manifest và gzip mặc định của Node, JS entry 514.168 byte, gzip 167.136 byte. Vite cảnh báo vượt 500 kB trước gzip. Không dùng kích thước một file để kết luận ngân sách tải trang.
- Router tách trang Catalog (31.696 byte), Admin Catalog (10.967 byte) và SalesReport (7.776 byte). SalesReport tải riêng SalesChart (429.663 byte, gzip 123.932 byte). Đối chiếu Resource Timing sau reload thấy chunk biểu đồ trên báo cáo có dữ liệu và không có trên các mẫu khác. Giữ ranh giới lazy hiện tại, chuyển N1 đo initial transfer và Lighthouse trên SHA cuối.

### CI của các nhánh nguồn

| PR và SHA | CI, audit và artifact | Coverage dòng API | Playwright mock |
|---|---|---|---|
| [#89](https://github.com/DucPham-it/cinema-order-web/pull/89) · `7fadc7f` | [verify](https://github.com/DucPham-it/cinema-order-web/actions/runs/52029902824) · [audit](https://github.com/DucPham-it/cinema-order-web/actions/runs/52029902824/job/160873579926) | [2.393/2.688 · 89,02%](https://github.com/DucPham-it/cinema-order-web/actions/runs/52029902824/artifacts/17943697520) | [144 đạt ngay, 2 đạt sau retry](https://github.com/DucPham-it/cinema-order-web/actions/runs/52029902824/artifacts/17943688842) |
| [#92](https://github.com/DucPham-it/cinema-order-web/pull/92) · `199c18b` | Chỉ hai check Vercel trên nhánh đích `fix/ui` | Không có artifact riêng | Không có run Actions riêng |
| [#93](https://github.com/DucPham-it/cinema-order-web/pull/93) · `97ecd10` | [verify](https://github.com/DucPham-it/cinema-order-web/actions/runs/52051758399) · [audit](https://github.com/DucPham-it/cinema-order-web/actions/runs/52051758399/job/160944215841) | [2.398/2.693 · 89,04%](https://github.com/DucPham-it/cinema-order-web/actions/runs/52051758399/artifacts/17953030610) | [176 đạt ngay, 0 flaky](https://github.com/DucPham-it/cinema-order-web/actions/runs/52051758399/artifacts/17952960789) |

Hai run có audit backend và frontend đều ghi nhận 0 lỗ hổng, coverage vượt 60%. Hai ca retry của #89 thuộc `n5-catalog.spec.js` (lọc, giờ địa phương, kết quả rỗng ở 360 và 768 px). Đọc `coverage-summary.json` và `e2e.json` theo từng SHA. Không cộng số liệu giữa các PR.

AC01/21/24 còn chờ review, xác nhận trên SHA phát hành, báo cáo E2E của owner, bàn giao hiệu năng N1/N2 và URL cloud. N2 có sửa phản hồi Showtimes tại `645bc65`, ngoài bản ghép này. Chờ tích hợp và đối chiếu hợp đồng trước khi chốt Registry Catalog.

## N5 · Kiểm tra local sau review [#89](https://github.com/DucPham-it/cinema-order-web/pull/89) ngày 27/12/2026

Trên bản ghép local của `b65900d` với main `bfa4874`, N5 chạy hai project Docker Desktop riêng. Lượt cuối dùng Edge và axe-core 4.14.1. Kết quả này chưa xác nhận CI của bản ghép hay môi trường cloud.

- Nhóm `test/n5-sandbox.test.js` và `test/n5-compose-acceptance.test.js` đạt 36/36 khi bật kiểm tra live và browser. Có kiểm tra phiên Admin, Manager và Staff. Regression test mô phỏng Docker endpoint từ xa, sai ID hoặc nhãn container, thiếu tài nguyên, sai port và chuyển hướng lúc đăng nhập.
- Runner đạt 6 ca bàn phím, axe, 5 phản hồi 422, 1 phản hồi 429 và logout. Khi thiếu `N5_AXE=1`, runner ghi SKIPPED cho axe. Sau khi xác minh quyền sở hữu và dọn từng project, chạy lại preflight đều đạt.
- `test/check-in-limiter.test.js` đạt 8/8. Test backend dùng đồng hồ giả xác nhận cùng tài khoản bị chặn 429 được thao tác lại với HTTP 200 sau 5 phút cộng 1 ms. Runner trình duyệt không chờ hết 5 phút.
- So khớp riêng với `N5_SANDBOX_CONTRACT=1` vẫn thất bại. Registry có `POST /auth/google`, Swagger Core thiếu đúng operation này và không có operation thừa. Cần N1 cập nhật danh sách `authPaths` trong `services/api/src/app.js` và kiểm tra lại trên stack mới.

<a id="n5-compose-81"></a>
## N5 · Kiểm tra Compose sau khi ghép #81 ngày 26/12/2026

### CI của nhánh nguồn

[PR #81](https://github.com/DucPham-it/cinema-order-web/pull/81) tại [7708f58](https://github.com/DucPham-it/cinema-order-web/commit/7708f58d353e6dc519f0544539aa70f2e658d319) đạt 5/5 check gồm hai check Vercel. [Backend, RTL và build](https://github.com/DucPham-it/cinema-order-web/actions/runs/51952763777/job/160628135371) ghi nhận 2.394/2.688 dòng Core trên 49 file, đạt 89,06%. [Playwright mock](https://github.com/DucPham-it/cinema-order-web/actions/runs/51952763777/job/160628135420) đạt 143/143. [Kiểm tra thư viện](https://github.com/DucPham-it/cinema-order-web/actions/runs/51952763777/job/160628135427) đạt.

Artifact của [run 51952763777](https://github.com/DucPham-it/cinema-order-web/actions/runs/51952763777) gồm [coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/51952763777/artifacts/17914195807), [API perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/51952763777/artifacts/17914125955), [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/51952763777/artifacts/17913981368) và [foundation](https://github.com/DucPham-it/cinema-order-web/actions/runs/51952763777/artifacts/17913813240). Job Compose bổ sung trên nhánh này chưa chạy trên GitHub Actions.

### Kiểm tra local trên hai project riêng

1. Clone sạch từ GitHub nhánh `chore/w3-n5-deployment-readiness` tại `7708f58`. Dùng tên project riêng và chạy `docker compose up -d --build --wait --wait-timeout 240`. Sáu dịch vụ healthy. Runner N5 trên nhánh Compose đạt 6 ca bàn phím và axe, 5 phản hồi 422, 1 phản hồi 429 và logout. Đã hạ project trước khi thử lượt sau.
2. Ghép `7708f58` vào `360e614` tại local. Dựng lại từ volume mới bằng `docker compose -f compose.yaml -p "$N5_ACCEPTANCE_PROJECT" up -d --build --wait --wait-timeout 240`. DB, Core, Payment, Notification, Mailpit và web đều healthy. Dùng [lệnh kiểm thử](../../tests/e2e/README.md#n5-compose-acceptance) với Node 22, Python, Edge và axe-core 4.14.1. Đặt `PLAYWRIGHT_CHANNEL=msedge` và dùng Git Bash cho test hướng dẫn dọn project trên Windows.
3. Nhóm sandbox và acceptance đạt 24/24, gồm phiên Admin, Manager, Staff qua API trình duyệt, kiểm tra xoay cookie và từ chối refresh sau logout. Bộ mở rộng `node --test test/n5-*.test.js test/contracts.test.js test/secret-hygiene.test.js` đạt 145/145, đã gồm nhóm trên. Scanner Python đạt 12/12. Cả hai log chạy qua scanner trước khi in.
4. Runner UI đạt 6 ca Tab, Enter, focus, thông báo lỗi và axe trên hai form ở 360, 768, 1280 px. Năm request đầu được thay mã vé trước khi gửi để Core trả 422 thật. Request thứ sáu giữ nguyên, nhận 429 với Retry-After hợp lệ. Đã kiểm tra logout, xóa cookie và chặn truy cập lại trang soát vé. Cả hai project thử không còn container, volume hay mạng sau khi dọn.
5. Phạm vi chỉ gồm smoke N5. Vẫn cần báo cáo năm luồng nghiệp vụ của các owner, kiểm tra trên SHA phát hành và xác minh cloud. [Chênh lệch Swagger và giới hạn quyền DB](#n5-stack-77) vẫn mở. Các mốc bên dưới phản ánh trạng thái tại ngày chạy tương ứng.

### Hồi quy bảo vệ dữ liệu Compose ngày 26/12/2026

- Trên Docker Desktop, tạo riêng một volume và một network trùng tên tài nguyên đích nhưng thiếu nhãn Compose. Với từng loại, cả `--preflight` và `--check-cleanup` đều dừng với mã 1. Đã xác minh tài nguyên thử còn nguyên rồi dọn riêng theo nhãn thử. Một project trống qua preflight, bị chặn khi đang chạy và qua lại sau khi hạ stack. Kiểm thử mô phỏng bao gồm cả nhãn sai project và lỗi truy vấn Docker.
- Sau sửa, nhóm Compose trên Edge đạt 27/27. Bộ Node mở rộng đạt 148/148, gồm nhóm trên. Scanner Python đạt 12/12. Runner UI với axe đạt 6 ca bàn phím, 5 phản hồi 422, 1 phản hồi 429 và logout. Đã kiểm tra thông báo lỗi HTTP với dữ liệu giả, không in nội dung lỗi gốc.
- Trong container Linux Node 22, nhóm offline đạt 21 test, gồm Bash với README ở cả LF và CRLF. Bỏ qua một test cần trình duyệt, đã chạy riêng trong nhóm Edge. Kết quả local này chưa xác nhận job GitHub Actions.

<a id="n5-catalog-acceptance"></a>
## W3-N5 · Tích hợp thử Catalog và Operations ngày 25/12/2026

### Nguồn và cách tái hiện

Lượt Compose `481e81ff-fb2b-443f-854f-8122e18398d2` dùng chung cho cả bốn nhóm. Mã lượt chạy và SHA nền nằm trong JSON. SHA N2 và cây Git bên dưới được đối chiếu riêng tại checkout tạm.

Trong checkout tạm tại [360e614](https://github.com/DucPham-it/cinema-order-web/commit/360e6144329008e928138b933027e0bbc93f851d), ghép [#60 tại f7ec2f2](https://github.com/DucPham-it/cinema-order-web/commit/f7ec2f221b771939488b53a234589043752afe53) bằng `git merge --no-commit --no-ff f7ec2f2`. Giữ các dòng W3-N5-AC22–26 của N5 trong khối xung đột duy nhất ở ac-evidence.md và giữ các thay đổi N2 ngoài khối đó. Cây Git trước và sau bốn nhóm là `6e5a896998e222ad363f31ab2792784817ebb29d`. Không ghép #61 hay #63 vào lượt này.

- **AC02.** Chạy [quy trình preview](#n5-w3-handoff) trên bản ghép. Registry thử dùng metadata cho 85/85 operation, cả ba spec khớp khi chạy lại với `--check`. Redocly còn ba cảnh báo URL localhost, không lỗi. Metadata N2 đạt 3/3. Chạy lại riêng bộ contracts đã bổ sung sau khi kết thúc Compose, đạt 18/18 với module N2 thật. GET /operations/showtimes yêu cầu auditoriumName kiểu chuỗi không rỗng và example có tên phòng. Ba spec chính thức vẫn dùng 36/85 operation từ metadata, 49 từ baseline. Sau khi #60 merge cần đăng ký module, sinh lại spec và đối chiếu inventory trước khi công bố.
- **AC03, AC08, AC15.** Trên Edge và Core thật, đăng nhập lần lượt Staff, Manager, Admin. Tải lại /operations/showtimes ở 360, 768 và 1280 px cho mỗi vai trò. Tại từng kích thước, so khớp tên phòng của 2, 2 và 5 dòng với PostgreSQL theo auditoriumId. Mở Khán giả ở dòng đầu, kiểm tra HTTP 200, tiêu đề có tên phòng và trang không tràn ngang. Đạt 9/9 tổ hợp. Staff và Manager không gọi danh mục phòng Admin. Bộ RTL Operations đạt 25/25, gồm tên phòng thật và nhãn dự phòng khi thiếu tên.
- **AC21.** Chạy [runner N5](../../tests/e2e/README.md#running-all-compose-suites) với Edge, bốn DB tạm độc lập và cùng run ID. [Tóm tắt đã quét](w3-n5-catalog-compose.json) ghi Auth Customer 3/3, Auth Staff 2/2, Booking 10/10, Operations 2/2. Health đạt cả bốn nhóm, không lỗi, bỏ qua, flaky hay retry. Các suite nghiệp vụ do N1, N2 và N4 bàn giao. Đây là lượt tích hợp local có `dirty: true`. Chạy lại trên SHA phát hành sạch và đối chiếu đủ năm luồng trước khi chốt.
- **AC23.** Kiểm tra ngoại tuyến [Render](../../render.yaml) đạt với ba service Core, Payment và Notification, health /health và cấu hình TLS. [Vercel](../../apps/web/vercel.json) giữ thứ tự API, share, SPA nhưng hai rewrite đầu vẫn dùng replace-with-core. Còn thiếu SHA migration Supabase đã triển khai, project được xác nhận, URL và cấu hình thật. Xem [điều kiện trước deploy](../runbooks/n5-cloud-readiness.md#n5-catalog-cloud). Chưa chạy migration, webhook hoặc email trên cloud.

### AC18, AC19, AC24 · CI của PR #64

[PR #64](https://github.com/DucPham-it/cinema-order-web/pull/64) tại [f1e54df](https://github.com/DucPham-it/cinema-order-web/commit/f1e54df2d26ba24f7db048fe83a0ca13290e4f04) đạt 5/5 kiểm tra. Đọc lại bốn ZIP của [run 51747568308](https://github.com/DucPham-it/cinema-order-web/actions/runs/51747568308), CRC đều đạt. [API coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/51747568308/artifacts/17832828091) đạt 2.175/2.513 dòng (86,54%, ngưỡng 60%). [Playwright mock](https://github.com/DucPham-it/cinema-order-web/actions/runs/51747568308/artifacts/17833653298) đạt 104/104, không skip hoặc flaky. [Foundation](https://github.com/DucPham-it/cinema-order-web/actions/runs/51747568308/artifacts/17832219790) và [API perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/51747568308/artifacts/17833341987) thuộc cùng run. Cần quyền đọc GitHub Actions và artifact có thời hạn. Các số liệu này chỉ áp dụng cho #64, chưa bao gồm nhánh này hoặc bản ghép #60.

### AC01, AC26 · Review và phụ thuộc

- N2 #60 chuyển từ [yêu cầu sửa d6d9b1d](https://github.com/DucPham-it/cinema-order-web/pull/60#pullrequestreview-6498288577) sang [approve f7ec2f2](https://github.com/DucPham-it/cinema-order-web/pull/60#pullrequestreview-6505590278) sau khi kiểm tra tên phòng, phân quyền, UI và bàn giao DB. N4 còn yêu cầu thay đổi tại mốc kiểm tra.
- [Approve #63 tại c8570db](https://github.com/DucPham-it/cinema-order-web/pull/63#pullrequestreview-6505618649) trong lượt riêng. Nạp SQL hai lần giữ 25 phim, 12 thể loại, 59 liên kết, 5 suất và 8 booking. Cả 20 phim TMDB xuất hiện ngay trên danh sách và SSR. Poster và oEmbed đạt 20/20, chưa xác nhận phát hết video. Phim mẫu không có suất hiện thông báo và không có liên kết chọn ghế. Đã đề nghị sửa mô tả PR.
- [#62](https://github.com/DucPham-it/cinema-order-web/pull/62) đã merge vào main tại 844e37b. [#61](https://github.com/DucPham-it/cinema-order-web/pull/61) còn conflict và [#64](https://github.com/DucPham-it/cinema-order-web/pull/64) còn chờ review tại thời điểm kiểm tra. Các mục bên dưới ghi kết quả lịch sử theo từng SHA.

<a id="n5-compose-acceptance"></a>
## N5 · Nghiệm thu Compose ngày 25/12/2026

### AC17, AC22 · Clone từ remote

Clone bằng `git clone --depth 1 --single-branch --branch chore/w3-n5-deployment-readiness https://github.com/DucPham-it/cinema-order-web.git`. Kiểm tra `git rev-parse HEAD` đúng [dfc4961](https://github.com/DucPham-it/cinema-order-web/commit/dfc4961ec235433a45a2485473744092e133f2ca). Không chép file local, .env hoặc node_modules vào clone. Kiểm tra project cinema-sandbox và hai cổng 4182, 8028 trống trước khi chạy.

```sh
docker compose up -d --build --wait --wait-timeout 180
docker compose ps -a
docker compose exec -T db psql -U cinema_test -d cinema_w2_test -c "select system_identifier from pg_control_system(); select (select count(*) from cinema_core.schema_migrations), (select count(*) from cinema_core.users), (select count(*) from cinema_core.movies);"
docker compose down
docker compose up -d --wait --wait-timeout 180
```

- Docker Compose chọn compose.yaml, có cảnh báo vì còn docker-compose.yml cho DB cũ. Ba job kết thúc mã 0, cả sáu dịch vụ healthy. Chạy lại truy vấn sau khi tạo lại container, định danh cụm PostgreSQL không đổi, hai lượt đều có 5 migration, 7 tài khoản và 5 phim.
- Kiểm tra từ bên ngoài clone. Bộ sandbox có bật HTTP đạt 11/11, gồm health Core, Swagger, tài nguyên JS, OpenAPI và SPA. Edge đăng nhập Staff, reload khôi phục phiên, logout đều trả 200 ở cả hai lượt. Sau logout, không còn cookie refresh, truy cập đường dẫn soát vé quay về login và refresh trả 401. Git vẫn sạch.
- Đã hạ riêng project và volume thử sau khi xác minh. Đây là kết quả tại SHA nhánh N5. Cần chạy lại trên SHA phát hành và chờ reviewer xác nhận.

### AC03, AC11, AC15, AC18, AC20 · Kiểm tra mới trên nền dfc4961

[Job Compose](../../.github/workflows/verify.yml) chạy một project riêng cho mỗi lượt GitHub Actions. [Bài kiểm tra trình duyệt](../../scripts/n5-compose-acceptance.mjs) dùng Chromium, HTTP thật và tài khoản Staff tạm. Log chỉ nêu bước và kết quả, không xuất mật khẩu, nội dung vé, ảnh hay trace. Xem [cách chạy lại](../../tests/e2e/README.md#n5-compose-acceptance).

- Local với Chromium và Edge, mỗi lượt đạt 11/11 kiểm thử sandbox và 5/5 [kiểm thử hồi quy](../../test/n5-compose-acceptance.test.js). Kiểm tra Tab, focus, nhãn và thông báo lỗi khi gửi trống trên trang đăng nhập và soát vé ở 360, 768, 1280 px. Sáu mẫu sau validation không tràn ngang và axe-core 4.14.1 không báo vi phạm tự động WCAG 2.0/2.1 A, AA. Chưa kết luận toàn bộ WCAG hoặc giao diện bản cuối.
- Form chặn mã sai định dạng trước khi gửi, quan sát 0 POST. Cả sáu yêu cầu gốc phải là POST và chỉ chứa trường qrToken giữ nguyên chữ thường, khoảng trắng và dấu gạch ngang. Để kiểm tra giao diện nhận 422, Playwright chỉ thay body của 5 POST đầu thành mã không hợp lệ. Core thật trả 5 lần 422 VALIDATION_ERROR. Không giả lập phản hồi. [Giới hạn của Core](../../services/api/src/modules/auth/check-in-limiter.js) tính 5 lỗi trong 5 phút. POST thứ sáu đi nguyên trạng và nhận 429 RATE_LIMITED cùng Retry-After là số giây nguyên từ 1 đến 300. Giao diện giữ nguyên mã đã nhập, hiển thị đúng lỗi, không báo thành công và xóa cảnh báo khi sửa. Đây là kiểm tra xử lý lỗi, chưa thay thế [minh chứng N2](w3-n2-local.md) về DB và các ca vé hợp lệ.
- Lượt Edge ban đầu có lỗi khi kiểm tra logout. Đã chờ phản hồi logout hoàn tất trước khi xác minh cookie và kiểm tra lại đường dẫn bảo vệ. Cả Edge và Chromium đều đạt sau khi sửa. Test chạy trên stack mới để tránh dùng chung giới hạn tài khoản. Không tính nhóm này vào năm luồng nghiệp vụ của AC21.
- Kiểm tra aria-invalid, aria-describedby và thông báo hiển thị của từng trường. Các ca hồi quy bao gồm mất hoặc gắn nhầm mô tả lỗi mật khẩu, sai dữ liệu gửi đi và Retry-After sai định dạng hoặc ngoài giới hạn. Kiểm thử hướng dẫn Bash mô phỏng các lệnh bên ngoài để xác nhận dọn dẹp khi thành công, khi khởi động hoặc kiểm thử thất bại và tránh tác động project đã có container.

### AC01, AC19, AC24 · Đối chiếu phát hành

| Nguồn | Kết quả và phần còn chờ |
|---|---|
| Local trên nền dfc4961 | `npm audit` ở gốc và `npm --prefix apps/web audit` đều 0 tại lần kiểm tra. [Kết quả trước khi push](#n5-deployment-readiness) gồm Vitest 243/243, mock 126/126 và preview 82/82. Chưa có run verify trên dfc4961 hoặc thay đổi CI mới. |
| [PR #62 tại 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) | [Run 51689542271](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271) thành công. Đã tải lại [artifact API](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/artifacts/17810089324) và đọc coverage-summary.json, 2.175/2.513 dòng trên 47 file, đạt 86,54%. Chỉ dùng cho SHA này, cần đo lại trên CI cuối. |
| Tích hợp | [#60](https://github.com/DucPham-it/cinema-order-web/pull/60) còn yêu cầu sửa về tên phòng và DB. [#61](https://github.com/DucPham-it/cinema-order-web/pull/61) còn conflict. #62 chờ review. Còn thiếu kết quả năm luồng API thật trên bản cuối, URL cloud, webhook, email demo và xác nhận của reviewer. |

<a id="n5-supabase-runtime"></a>
## N5 · Kiểm tra quyền trên Supabase ngày 26/12/2026 (UTC+7)

N5 kiểm tra trực tiếp ba tài khoản dịch vụ do N4 cung cấp để bàn giao cho N2 đối chiếu [W2-N2-AC10](../notes/task-briefs/tuan-2.md#w2-n2-ac10) và [W3-N2-AC16](../notes/task-briefs/tuan-3.md#w3-n2-ac16). **Đạt 9/9 cặp dịch vụ và schema** theo [ma trận quyền](../../database/verify-w3-roles.sql). Kết quả này cập nhật phần quyền cloud còn chờ ở các lần kiểm tra trước.

Mỗi lượt kiểm tra dùng kết nối TLS có xác minh chứng chỉ máy chủ cho từng tài khoản. Sau `BEGIN READ ONLY`, N5 xác nhận `current_user` và `session_user` khớp vai trò dự kiến và `transaction_read_only` là `on`.

**Cách xử lý lỗi trong giao dịch.** Trước mỗi phép đọc thử, kể cả khi kiểm tra bảng lịch sử migration, N5 đặt `SAVEPOINT check_select`. Sau khi ghi nhận thành công hoặc mã SQLSTATE, khối `finally` của trình kiểm tra luôn chạy `ROLLBACK TO SAVEPOINT check_select`. Nhờ đó, lỗi `42501` hoặc `42P01` ở một phép thử không làm hỏng các phép thử tiếp theo trong cùng giao dịch. Cuối mỗi lượt, N5 chạy `ROLLBACK` rồi đóng kết nối.

**Kết quả để N2 đối chiếu.** Bảng CSV dưới đây ghép kết quả truy vấn quyền và đọc thử ngày 26/12/2026 theo từng cặp dịch vụ và schema. Tên dịch vụ thay cho định danh kết nối. Hai cột `usage` và `create` là quyền trên schema. Trong tổng số bảng nghiệp vụ (`tables`), `any_dml` đếm các bảng có ít nhất một trong bốn quyền bên dưới, còn `full_dml` đếm các bảng có đủ cả bốn. Cột `read_probe` ghi kết quả đọc một bảng đại diện.

```csv
service,schema,usage,create,tables,any_dml,full_dml,read_probe
Core,Core,true,false,25,25,25,OK
Core,Payment,false,false,3,0,0,42501
Core,Notification,false,false,1,0,0,42501
Payment,Core,false,false,25,0,0,42501
Payment,Payment,true,false,3,3,3,OK
Payment,Notification,false,false,1,0,0,42501
Notification,Core,false,false,25,0,0,42501
Notification,Payment,false,false,3,0,0,42501
Notification,Notification,true,false,1,1,1,OK
```

- **Đọc thực tế.** Mỗi phiên chạy `SELECT … LIMIT 0` trên một bảng đại diện của từng schema. Ba lần đọc trong phạm vi đều thành công. Cả sáu lần đọc chéo đều bị từ chối với mã PostgreSQL `42501`. Không lấy bản ghi nghiệp vụ.
- **Quyền theo danh mục PostgreSQL.** Dùng `has_schema_privilege` và `has_table_privilege` để xác nhận mỗi dịch vụ chỉ có `USAGE` trên schema riêng, không có `CREATE` trên cả ba schema. Đủ `SELECT`, `INSERT`, `UPDATE`, `DELETE` trên 29/29 bảng tương ứng và không có các quyền này trên bảng của hai dịch vụ còn lại. Không thử ghi dữ liệu.
- **Lịch sử migration.** Tra `pg_namespace` và `pg_class` xác nhận bảng `supabase_migrations.schema_migrations` tồn tại. Cả ba phiên đều nhận `42501` khi đọc thử và không có quyền `SELECT`, `INSERT`, `UPDATE`, `DELETE` hay `TRUNCATE` trên bảng. Kết quả khớp [minh chứng N2](n2-supabase-migration-ledger.png) tại [34a81db](https://github.com/DucPham-it/cinema-order-web/commit/34a81db). Theo [hướng dẫn bàn giao](../runbooks/n5-cloud-readiness.md#bàn-giao-db-trước-và-sau-migration), `cinema_core.schema_migrations` thuộc runner local. Mã `42P01` khi Core truy vấn bảng local trên cloud không chứng minh thiếu migration.

**Giới hạn.** N2/N4 cần đối chiếu phiên bản migration và seed bằng quyền phù hợp. Phép kiểm tra này chưa xác nhận cấu hình đang chạy trên Render hoặc việc đáp ứng yêu cầu quản lý bí mật. N5 chỉ xác nhận phần cô lập quyền trên Supabase, chưa kết luận toàn bộ hai tiêu chí.

**Kiểm tra lại sau khi đổi thông tin xác thực.** Khi các dịch vụ đã cập nhật cấu hình, N5 cần xác minh lại TLS và danh tính của từng tài khoản, kiểm tra đủ 9 cặp quyền và quyền trên bảng lịch sử migration trong giao dịch chỉ đọc. Kiểm tra riêng tình trạng kết nối DB của từng dịch vụ trên Render. Chỉ ghi thời điểm, kết quả tổng hợp và mã lỗi đã lọc. Không dùng kết quả ngày 26/12 để xác nhận cấu hình mới.

<a id="n5-81-review"></a>
## N5 · Rà soát triển khai theo [review #81](https://github.com/DucPham-it/cinema-order-web/pull/81#pullrequestreview-6514716174) ngày 26/12/2026

### AC17 · Lệnh DB phát triển

Đã rà README, runbook, script và workflow tại [7708f58](https://github.com/DucPham-it/cinema-order-web/commit/7708f58d353e6dc519f0544539aa70f2e658d319). [Bảng thay thế](../../README.md#đối-chiếu-lệnh-db-cũ-trong-tài-liệu-module) chỉ định `-f docker-compose.yml` cho DB và Mailpit phát triển. Không phát hiện script N5 gọi DB phát triển bằng Compose mặc định. Các tài liệu ngoài phần N5 cần chủ sở hữu cập nhật trực tiếp gồm [Core dòng 253](../../services/api/README.md), [Auth dòng 950, 1044 và 1046](../../services/api/src/modules/auth/README.md), [Notification dòng 129](../../services/notification/README.md) và [runbook email dòng 88, 95](../runbooks/deploy-free-and-email.md).

### AC22 · Clone sạch nhánh nguồn

Clone từ GitHub vào thư mục mới, xác nhận HEAD `7708f58d353e6dc519f0544539aa70f2e658d319`, `git status --porcelain` trống. Chọn project mới, kiểm tra trước cổng và tài nguyên. Không sao chép cấu hình hoặc DB cũ.

```sh
git clone --single-branch --depth 1 --branch chore/w3-n5-deployment-readiness https://github.com/DucPham-it/cinema-order-web.git
cd cinema-order-web
git rev-parse HEAD
git status --porcelain
export COMPOSE_PROJECT_NAME="n5-accept-$(date +%s)-$$"
docker compose up -d --build --wait --wait-timeout 240
docker compose -f compose.yaml ps -a
docker compose -f compose.yaml exec -T db psql -XAt -U cinema_test -d cinema_w2_test -c "SELECT (SELECT count(*) FROM cinema_core.users), (SELECT count(*) FROM cinema_core.movies), string_agg(name, ',' ORDER BY name) FROM cinema_core.schema_migrations"
npm ci
N5_SANDBOX_LIVE=1 node --test test/n5-sandbox.test.js
```

| Kiểm tra | Kết quả trên clone nguồn |
|---|---|
| Khởi tạo | guard, keys, initialize đều thoát mã 0 |
| Health | db, api, payment, notification, web, mailpit đều healthy |
| DB | Ledger đủ 001–007, 7 tài khoản, 5 phim |
| Smoke | 14/14 gồm Core health, API phim, SPA, SSR, Swagger UI và tài nguyên JS |
| So khớp hợp đồng riêng | 82/83, thiếu POST /auth/google, không có operation dư. Chờ N1 và kiểm tra lại sau sửa |

### Bản sửa local sau clone

Trên cùng project, chạy `N5_SANDBOX_DB=1 N5_SANDBOX_LIVE=1 node --test test/n5-sandbox.test.js` qua scanner log trước và sau `docker compose -f compose.yaml up -d --wait --wait-timeout 120`. Cả hai lần đạt 18/18 với 7 migration, 7 tài khoản, 5 phim. Chạy thêm bộ Node N5, contracts và secret hygiene với Edge đạt 144/144. Phép so sánh đầy đủ Swagger chạy riêng vẫn báo thiếu operation nêu trên. Job `sandbox-smoke` chưa chạy trên GitHub. Cần lặp lại từ clone sạch trên SHA hoàn thiện để chốt AC22.

### Kiểm tra lại sau khi #81 merge vào main tại 5cd26e0

Đã áp dụng phần sửa N5 trên nền `5cd26e0` và dựng project riêng từ bản xuất Git index, chưa phải clone của commit phát hành. Lượt thử song song trước khi stack sẵn sàng gặp lỗi DB và HTTP. Chạy lại tuần tự theo [workflow](../../.github/workflows/verify.yml), đợi `up --wait` hoàn tất trước khi chạy smoke.

| Bước | Kết quả local |
|---|---|
| Lần đầu với `N5_SAVE_SNAPSHOT` | 20/20, đúng tên 7 migration, 7 tài khoản và 5 phim |
| `docker compose -f compose.yaml down` giữ volume rồi `up -d --wait --wait-timeout 240` | 6 container đang chạy có ID mới, 6 dịch vụ healthy |
| Lần sau với `N5_COMPARE_SNAPSHOT` | 20/20, cùng cụm PostgreSQL, cùng tên migration, ID và vai trò/rạp của tài khoản, ID/slug/tiêu đề phim |
| Hồi quy mở rộng và scanner | Node 147/147 gồm phiên Edge, scanner Python 12/12 |

Cả hai lượt smoke bật `N5_SANDBOX_LIVE=1` và `N5_SANDBOX_DB=1`, dùng cùng đường dẫn tạm ngoài repo cho hai biến snapshot ở hai lần chạy riêng. Chỉ lưu giá trị băm. Bộ test kiểm tra cả trường hợp ghi đè URL riêng của ba dịch vụ, trùng seed và lệnh DB cũ trong bảng, inline code hoặc code block. Bài đối chiếu Swagger chạy riêng vẫn thiếu `POST /auth/google`. Cần xác nhận job mới trên GitHub sau khi mở PR.

### AC23 · Bàn giao cấu hình demo cho N2

Từ clone nguồn chạy `node scripts/demo-compose.mjs up` với mật khẩu seed tạm trong môi trường. Xác nhận ba kết nối runtime trong `pg_stat_activity`, đối chiếu `rolsuper`, `rolcanlogin`, `has_schema_privilege` và `has_table_privilege` trên PostgreSQL local. Cả ba role có LOGIN, không phải superuser. API phim, health và Swagger UI qua cổng 4181 trả HTTP 200.

| Role | USAGE core | USAGE payment | USAGE notification | SELECT ledger |
|---|---|---|---|---|
| cinema_core_app | Có | Không | Không | Không |
| cinema_payment_app | Không | Có | Không | Không |
| cinema_notification_app | Không | Không | Có | Không |

Đã hạ hai project thử. [Profile demo đề xuất](../runbooks/n5-cloud-readiness.md#demo-compose) cần N2 xác nhận cho bản trình diễn. Lượt này chỉ kiểm tra local. Xem riêng [quyền trên Supabase](#n5-supabase-runtime). Sandbox vẫn dùng chung superuser.

<a id="n5-stack-77"></a>
## N5 · Docker Compose sau khi tích hợp #77 ngày 26/12/2026

### CI của nhánh nguồn

[PR #77](https://github.com/DucPham-it/cinema-order-web/pull/77) tại [9989727](https://github.com/DucPham-it/cinema-order-web/commit/99897279250b9980119dff9c72056db33a4029b2) đạt 5/5 check. [Playwright mock](https://github.com/DucPham-it/cinema-order-web/actions/runs/51947057571/job/160610278342) đạt 143/143 ngay lần đầu, gồm bốn ca chặn điều hướng khi lưu rạp. Không còn retry trong lượt này. [Audit frontend](https://github.com/DucPham-it/cinema-order-web/actions/runs/51947057571/job/160610278016) ghi nhận 0 lỗ hổng với Axios 1.23.0. [Contracts và build](https://github.com/DucPham-it/cinema-order-web/actions/runs/51947057571/job/160610278389) ghi nhận 855 test backend đạt, coverage Core 2.393/2.688 dòng (89,02%).

Artifact của [lượt CI này](https://github.com/DucPham-it/cinema-order-web/actions/runs/51947057571) gồm [coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/51947057571/artifacts/17912110916), [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/51947057571/artifacts/17910918873), [foundation](https://github.com/DucPham-it/cinema-order-web/actions/runs/51947057571/artifacts/17911487898) và [API perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/51947057571/artifacts/17912105930). Cần lấy lại minh chứng trên SHA phát hành.

### Kiểm tra N5 tại local

Ghép `9989727` vào `dfc4961`. Dùng bản xuất từ Git index sau giải quyết conflict, trước khi bổ sung tài liệu và test sandbox. Không sao chép .env, node_modules hay dữ liệu DB cũ. Đây là kiểm tra local trong lúc merge. AC22 vẫn cần clone sạch từ commit phát hành.

1. Từ thư mục gốc của bản xuất, kiểm tra hai cổng 4182, 8028 còn trống và dùng tên project mới. Chạy `docker compose -p n5ac9989727 up -d --build --wait --wait-timeout 140`. Compose chọn compose.yaml. Dùng `-f compose.yaml` để tránh cảnh báo nhiều file.
2. Kiểm tra `docker compose -p n5ac9989727 -f compose.yaml ps -a`. Guard, keys và initialize thoát với mã 0. PostgreSQL, Core, Payment, Notification, Mailpit và web đều healthy. Core chạy với UID 1000 và nạp được bộ phân tích URL SeatMap trong image.
3. Chạy lại `docker compose -p n5ac9989727 up -d --wait --wait-timeout 120` trên cùng volume. Cả hai lần đều có 7 migration (001–007), 7 tài khoản và 5 phim. Có cột google_sub và bảng google_login_challenges. Không bật Google Sign-In hoặc kết nối WebSocket thật trong sandbox.
4. Theo [hướng dẫn chạy local](../../README.md#chạy-toàn-bộ-ứng-dụng-trên-máy-cá-nhân), bật `N5_SANDBOX_LIVE=1` cho [test sandbox](../../test/n5-sandbox.test.js). Đã xác minh proxy trả đúng JSON từ Core, trang Swagger và tài nguyên JS, SPA trên /login và URL chi tiết phim, HTML có og:title trên trang chia sẻ.
5. Node 22 với `node --test test/n5-*.test.js test/contracts.test.js test/secret-hygiene.test.js` đạt 133/133 khi bật kiểm tra trực tiếp. Test scanner Python đạt 12/12. Vitest web đạt 278/278, gồm kiểm tra Axios khi refresh, phiên người dùng và thay đổi phiên bản hold trong Booking Context. Build Vite đạt, audit frontend local 0 lỗ hổng. Production preview trên Chromium với axe và API mô phỏng đạt 99/99 không retry. Kiểm tra offline Render Blueprint, profile web và cấu hình demo đạt.
6. Playwright mock trên Chromium đạt 143/143. Sau khi chạy, scanner kiểm tra 101 tệp và mục trong archive của playwright-report, test-results, apps/web/dist và apps/web/test-results, không phát hiện mẫu credential.

### Kiểm tra bổ sung sau rà soát sandbox ngày 26/12/2026

- Cả hai file Compose qua `config --quiet`. [Test sandbox](../../test/n5-sandbox.test.js) offline đạt 13/13, gồm đối chiếu tên project, tài khoản, volume và cổng DB phát triển với sandbox, cùng trường hợp Swagger đổi phương thức nhưng giữ nguyên tổng số operation.
- Chạy `docker compose down` giữ volume rồi `docker compose up -d --wait` trên project thử riêng. Sáu dịch vụ healthy. Dùng Node 22 với lệnh ở bước 5, bật `N5_SANDBOX_LIVE=1`, `N5_SANDBOX_BROWSER=1` và `PLAYWRIGHT_CHANNEL=msedge`, đạt 139/139. Ba phiên Edge tách biệt của Admin, Manager và Staff nhận đúng tài khoản, cookie Secure và HttpOnly, refresh xoay cookie, logout xóa cookie và refresh tiếp theo trả 401. Đây là kiểm tra API qua trình duyệt, chưa nghiệm thu thao tác UI.
- **Swagger chưa đạt.** Chạy riêng [kiểm tra hợp đồng](../../README.md#chạy-toàn-bộ-ứng-dụng-trên-máy-cá-nhân) với `N5_SANDBOX_CONTRACT=1`. Kết quả 13 đạt, 1 lỗi, exit code 1. Thiếu đúng `POST /auth/google`, không có operation dư. Không loại trừ đường dẫn này khỏi phép so sánh. Kết quả 139/139 ở trên không bao gồm bước này.
- **Chưa xác minh cô lập quyền DB trên sandbox local.** Truy vấn `SELECT current_user, rolsuper FROM pg_roles WHERE rolname = current_user` trên PostgreSQL local trả về `cinema_test` với `rolsuper = true`. [Cấu hình sandbox](../../scripts/n5-sandbox.mjs) cấp cùng tài khoản DB cho Core, Payment và Notification. Volume khóa riêng theo dịch vụ không chứng minh quyền SQL được tách biệt. Xem [kết quả kiểm tra riêng trên Supabase](#n5-supabase-runtime).

### Phụ thuộc còn mở

- **N1 · Auth và Swagger.** `npm run contracts:check` khớp ba spec. So sánh các cặp phương thức và đường dẫn trong contracts/openapi.core.json với GET /openapi.json qua cổng 4182 cho thấy Core trả 82/83 operation. Thiếu POST /auth/google dù [router](https://github.com/DucPham-it/cinema-order-web/blob/9989727/services/api/src/modules/auth/routes.js#L30) có khai báo. [authPaths](https://github.com/DucPham-it/cinema-order-web/blob/9989727/services/api/src/app.js#L101-L105) liệt kê /auth/logout hai lần. Cần N1 đối chiếu và bổ sung đường dẫn, sau đó N5 kiểm tra lại qua proxy.
- Lượt này chưa xác nhận đăng nhập Google trên origin thật, [quyền DB Supabase](#n5-supabase-runtime), WebSocket qua WSS, webhook, email và URL production. Các ca mock và smoke không thay thế báo cáo E2E API thật của N1, N2 và N4.

<a id="n5-ac-26-12"></a>
## N5 · Hồi quy sau thay đổi giao diện ngày 26/12/2026

### Kết quả CI trước thay đổi local

| Mốc | Kết quả | Minh chứng |
|---|---|---|
| [#74](https://github.com/DucPham-it/cinema-order-web/pull/74) · `0eda48b` | Playwright mock 93 đạt, 11 lỗi. Coverage Core 2.393/2.688 dòng (89,02%). | [Job lỗi](https://github.com/DucPham-it/cinema-order-web/actions/runs/51936658869/job/160586634035) · [coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/51936658869/artifacts/17907359679) |
| [#75](https://github.com/DucPham-it/cinema-order-web/pull/75) · `50968cf` | 5/5 check đạt, Playwright mock 109/109. Coverage Core 89,02% trên 49 file. Audit frontend còn một cảnh báo moderate với ngưỡng chặn high. | [Build](https://github.com/DucPham-it/cinema-order-web/actions/runs/51939593058/job/160586863388) · [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/51939593058/job/160586863116) · [audit](https://github.com/DucPham-it/cinema-order-web/actions/runs/51939593058/job/160586863280) |
| [Main sau merge](https://github.com/DucPham-it/cinema-order-web/commit/e1af9fdb4bf9de1a90282254d8bd2a95ccedb74e) | [Verify](https://github.com/DucPham-it/cinema-order-web/actions/runs/51940828185) đạt, 108 ca qua lần đầu, ca chặn điều hướng lúc lưu rạp qua lần retry. Coverage 89,02%. | [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/51940828185/artifacts/17909442509) · [coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/51940828185/artifacts/17909870584) |

Artifact của #75 gồm [API coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/51939593058/artifacts/17908189530), [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/51939593058/artifacts/17909340261), [foundation](https://github.com/DucPham-it/cinema-order-web/actions/runs/51939593058/artifacts/17909101313) và [API perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/51939593058/artifacts/17909430237). N5 cần thu lại trên SHA phát hành và đối chiếu kết quả hiệu năng với chủ sở hữu.

### Kiểm tra local với API mô phỏng trước khi bổ sung ba mã lỗi 409

Dùng [lệnh preview và axe bên dưới](#n5-acceptance) trên bản ghép riêng của `5fe410b`, năm file thay đổi từ `50968cf` và phần acceptance của N5. Production build trên Node 24.21.0, Edge và axe-core 4.14.1 đạt 91/91, không retry hoặc bỏ qua. Trên nhánh đã đồng bộ `e1af9fd` dùng Node 22.24.0, `npm run test:web` đạt 265/265. Chạy thêm cùng lệnh preview với `-g "a slow chart|saving a cinema|admin Reset nhân viên" --repeat-each=3` đạt 15/15. Chưa tái hiện lỗi lưu rạp của CI trong ba lượt này.

- Sáu form tại 360, 768 và 1280 px, kiểm tra Tab, Shift+Tab, Enter, focus, nhãn, mô tả lỗi và axe trước/sau gửi trống. Đã khôi phục gạch chân thường trực cho liên kết chọn nhân viên trên form reset. Kiểm tra poster trang phim có alt rỗng khi tiêu đề liên kết đã cung cấp tên. Phạm vi này chưa đủ để kết luận toàn bộ ứng dụng đạt WCAG AA.
- Bảng báo cáo từng dịch 38 px khi cuộn trang thay đổi dù khung biểu đồ vẫn cao 275 px. Ca tải chậm chặn riêng stylesheet Google Fonts để cô lập biểu đồ và vẫn kiểm tra focus, viewport và độ dịch dưới 2 px. Kết quả này không đánh giá dịch chuyển khi tải phông từ mạng.
- Tám ca check-in bao phủ 404/409/422/429. Mỗi lỗi kiểm tra thông báo, giữ nguyên mã và không tự gửi khi sửa. Gửi lại thủ công với mã đã sửa cho 404/409/422, dùng lại mã cho 429. Cần đối chiếu riêng kết quả Core và DB của N2 trên fixture N3.

### Hồi quy sau khi cô lập phông và phân biệt lỗi soát vé

Trên bản local đang ghép `e1af9fd` vào `5a3db47`, lượt kiểm tra lại trước sửa đạt 85/91, gồm bốn timeout chờ tải trang đăng nhập và hai lỗi trong nhóm session. Khi chặn hai miền Google Fonts, cùng bộ kiểm tra đạt 91/91. Kết quả đối chứng chưa xác định riêng nguyên nhân của từng lỗi session.

- [Cấu hình mock](../../playwright.config.js) và [preview](../../playwright.n5-preview.config.js) dùng phông hệ thống trong Chromium. Việc chặn chỉ áp dụng cho hai miền phông chữ trong hai bộ này. Compose và trang triển khai vẫn dùng cấu hình gốc.
- Sau sửa, chạy lại [lệnh preview với axe](#n5-acceptance) trên Edge, Node 22.24.0. Đạt 96/96, không retry hoặc bỏ qua, gồm ca tải lại trang đăng nhập khi không có phông ngoài. Kiểm tra riêng giao diện với phông thật khi nghiệm thu bản triển khai.
- [Bộ acceptance](../../tests/e2e/n5-acceptance.spec.js) có 12 ca check-in mô phỏng. Mỗi phản hồi 404, 422, 429 và ba mã 409 có hai ca kiểm tra giữ mã, gửi lại chủ động và sửa mã không tự gửi. Phân biệt `TICKET_ALREADY_USED`, `TICKET_NOT_VALID` và `CHECK_IN_WINDOW_CLOSED`. Ca 422 ép phản hồi HTTP để kiểm tra giao diện, không chứng minh Core từ chối mã sai định dạng.
- Toàn bộ Playwright mock trên Edge đạt 140/140 với `npm run test:e2e -- --retries=0` và `N5_AXE=0`, không bỏ qua ca nào. Quét `playwright-report` và `test-results` bằng `python scripts/check-artifacts.py playwright-report test-results` đạt trên 40 tệp và mục trong kho nén. Hai bộ Playwright có ca trùng nhau nên không cộng tổng.
- Vitest frontend đạt 270/270, gồm kiểm tra mã 409 chưa biết và mã lỗi xuất hiện sai HTTP status. Bộ Node N5, contracts và secret hygiene đạt 121/121, scanner Python đạt 12/12. Ba spec khớp khi chạy `npm run contracts:check`. Còn cần CI trên commit mới và minh chứng API thật.

### Bàn giao và review

- [#60](https://github.com/DucPham-it/cinema-order-web/pull/60) đã merge, [#61](https://github.com/DucPham-it/cinema-order-web/pull/61) đóng không merge. [#72](https://github.com/DucPham-it/cinema-order-web/pull/72) bổ sung migration Supabase và rewrite. [Hướng dẫn cloud](../runbooks/n5-cloud-readiness.md) tách cấu hình Google của Core và SPA. Chưa xác minh [Supabase](#n5-supabase-runtime), Render, Vercel production, webhook hay email trong lượt này.
- Các review yêu cầu sửa theo phạm vi N5 gồm [#65 · b821fde](https://github.com/DucPham-it/cinema-order-web/pull/65#pullrequestreview-6505904315) về prototype, [#69 · fe864d9](https://github.com/DucPham-it/cinema-order-web/pull/69#pullrequestreview-6513092070) về SeatMap, [#70 · 8c28b8e](https://github.com/DucPham-it/cinema-order-web/pull/70#pullrequestreview-6513012894) về đặc tả và phạm vi frontend, [#71 · d1a58aa](https://github.com/DucPham-it/cinema-order-web/pull/71#pullrequestreview-6513187871) về giao diện và hồi quy. Xem kết quả #75 ở trên.
- Minh chứng hồi quy cho #71 nằm trong [Playwright mock responsive](../../tests/e2e/n5-responsive.spec.js). Ở 360×850, 768×850 và 1280×850 px, liên kết tên phim đầu tiên nằm hoàn toàn trong viewport khi `scrollY = 0`. Tab từ bộ lọc thể loại đưa focus tới liên kết với vị trí cuộn giữ nguyên. Enter mở đúng trang chi tiết phim. Chạy lại bằng `npm run test:e2e -- tests/e2e/n5-responsive.spec.js`.
  Kết quả trên đo với banner thu gọn. Sau khi khôi phục chiều cao gốc của Now Showing và đặt Đặt vé nhanh giữa banner và danh mục, phép đo Chromium cho thấy liên kết đầu tiên nằm dưới viewport 850 px ở cả ba kích thước. Điều kiện viewport ban đầu hiện chưa đạt.
- N2 #60 về tên phòng và DB, từ [yêu cầu sửa d6d9b1d](https://github.com/DucPham-it/cinema-order-web/pull/60#pullrequestreview-6498288577) đến [duyệt f7ec2f2](https://github.com/DucPham-it/cinema-order-web/pull/60#pullrequestreview-6505590278). N5 cũng [duyệt #63 tại c8570db](https://github.com/DucPham-it/cinema-order-web/pull/63#pullrequestreview-6505618649) về dữ liệu phim dự phòng.
- Sau yêu cầu sửa prototype #65, N5 phản hồi tại [5604891](https://github.com/DucPham-it/cinema-order-web/pull/65#issuecomment-8067812233) và [fd3c16a](https://github.com/DucPham-it/cinema-order-web/pull/65#issuecomment-8087265187). Đây là hai nhận xét bổ sung, chưa phải phê duyệt.
- N1 #66 về Google OAuth, từ [yêu cầu sửa f2a4ceb](https://github.com/DucPham-it/cinema-order-web/pull/66#pullrequestreview-6508230747) đến [duyệt 00b2968](https://github.com/DucPham-it/cinema-order-web/pull/66#pullrequestreview-6508439708).
- AC21/22/24 còn cần bằng chứng trên bản phát hành gồm năm luồng API thật từ N1/N2/N4, stack Compose từ clone sạch, DB, bảo mật, hiệu năng API của N2 và web của N1, URL công khai và xác nhận của reviewer. Xem [bảng AC](../notes/ac-evidence.md#w3-n5-evidence).

<a id="n5-deployment-readiness"></a>
## N5 · Kiểm tra triển khai local ngày 25/12/2026

Nền [5a3db47](https://github.com/DucPham-it/cinema-order-web/commit/5a3db470826b5d84805a5f5b15a2c90adaa2ac7c) cộng thay đổi local. Chưa có SHA phát hành hay CI cho phần mới.

### AC18 và AC22 · Hồi quy cấu hình sandbox

- Thử riêng với Docker Compose trên thay đổi local. Ba job guard, keys và initialize hoàn tất. Sáu dịch vụ healthy khi chạy mới, chạy lại và tạo lại container sau `down` giữ volume. Staff đăng nhập, refresh và logout qua Edge sau khi tạo lại. Gắn dữ liệu PostgreSQL chỉ đọc cho guard mà không gắn khóa gốc khiến guard dừng với mã 1, đúng dự kiến.
- Qua localhost cổng 4182, /docs chuyển đến /docs/ và Edge hiển thị 81 khối thao tác Swagger. /openapi.json trả đặc tả chứa GET /movies, /health trả JSON của Core với database ready. /login vẫn trả SPA. Đây là kiểm tra đường dẫn, chưa chốt độ phủ hợp đồng OpenAPI.
- [Regression test](../../test/n5-sandbox.test.js) bao gồm mất master, cấu hình không đồng bộ, khóa không hợp lệ, biến thừa hoặc thiếu và định tuyến Nginx. [Workflow](../../.github/workflows/verify.yml) chạy nhóm offline. Dùng [hướng dẫn local](../../README.md) với N5_SANDBOX_LIVE=1 cho kiểm tra HTTP thật.

### AC10, AC12 và AC18

- `npm --prefix apps/web audit` ghi nhận một moderate trên Axios 1.21.1 ([GHSA-26pv-57r2-4g6r](https://github.com/advisories/GHSA-26pv-57r2-4g6r)). Sau khi cập nhật dependency trực tiếp và cài lại từ lockfile với Axios 1.23.0, audit trả 0. Không thay ngưỡng CI.
- Node 22 và Edge. Vitest frontend 243/243, trong đó [API client](../../apps/web/src/api/client.test.js) 30/30. Kiểm tra giữ body, header và thay access token khi retry cùng tài khoản, không refresh hoặc replay sau 422/429. Playwright mock 126/126 và preview 82/82 với axe bật, không retry. Scanner kiểm tra 40 tệp và mục trong archive báo cáo trình duyệt.
- Với Core thật qua SPA local, Staff đăng nhập 200, tải lại trang khôi phục phiên 200, logout 200. Không còn cookie refresh. Mở lại đường dẫn soát vé sau logout trả về login, refresh 401. Không lưu nội dung request, cookie hoặc ảnh đăng nhập.

### AC14 và AC04

- [Booking Context](../../apps/web/src/app/providers.jsx) lưu hold theo suất và trạng thái đổi ghế. [Checkout](../../apps/web/src/features/checkout/checkout-page.jsx) giữ số lượng combo theo khóa gồm ID và phiên bản hold. [Test tích hợp của N5](../../apps/web/src/app/providers.test.jsx) dùng Checkout thật với HTTP giả lập. Cùng ID, đổi version từ 1 sang 2 làm số lượng về 0 sau khi chọn 2. Reducer bỏ qua kết quả đặt vé cũ và xóa trạng thái PATCH khi reset. Không thêm nguồn lưu combo thứ hai.
- [N3 AC11](w3-n3-local.md) ghi nhận mã vé của Guest và Customer khi đơn confirmed, vé valid và không trả mã sau soát. [Test hiển thị của N4](../../apps/web/src/features/tickets/ticket-list.test.jsx) kiểm QR, sao chép và ẩn mã khi checked_in hoặc void. [Kịch bản Compose](../../tests/e2e-compose/booking-flow.spec.js) có kiểm tra QR, văn bản, clipboard và khác chủ. [Template email N1](../../services/notification/src/modules/jobs/templates.js) dùng cùng qrToken cho ảnh và mã chữ chia nhóm bốn ký tự. Đây là đối chiếu source và minh chứng hiện có. Chưa xác nhận thư đến thật hoặc chạy đủ năm luồng trên SHA cuối.

### AC17, AC22, AC23 và AC24

Theo [hướng dẫn chạy local](../../README.md), chạy hai lượt trên cùng project, sau đó lặp lại trên clone riêng của nền trên có chép các thay đổi ứng dụng và cấu hình chưa commit, không chép node_modules hay .env. Docker Compose v5.5.1 chọn compose.yaml, có cảnh báo vì giữ file docker-compose.yml cho DB phát triển cũ.

| Kiểm tra | Kết quả local |
|---|---|
| `docker compose up -d --build --wait` | keys và initialize hoàn tất. PostgreSQL, Core, Payment, Notification, Mailpit và SPA healthy |
| Chạy lại `docker compose up -d --wait` | 5 migration, 7 tài khoản, 5 phim ở cả hai lần. Đăng nhập Admin, Manager, Staff qua proxy trả 200 đúng vai trò |
| Clone riêng | Cùng số liệu DB và đăng nhập. Web trả 200 cho /, /login và /api/v1/movies. Trong container Core, /health, /docs/ và /openapi.json trả 200 |
| `node scripts/cloud-smoke.mjs blueprint` | Đạt kiểm tra cấu trúc ngoại tuyến |
| `node scripts/check-cloud.mjs web` | Hai rewrite API và share trong apps/web/vercel.json còn dùng URL mẫu |
| Kiểm tra profile core, payment, notification | Shell local chưa có đủ cấu hình production, gồm kết nối DB/TLS, origin, khóa dịch vụ và email. Không suy ra trạng thái biến môi trường trên Render |

Đã hạ các project thử và volume do lượt này tạo. Cấu hình mặc định dùng runner test tuần 3, PostgreSQL cô lập và cùng tài khoản DB thử cho ba dịch vụ. Không dùng để chứng minh phân quyền DB production hoặc thay thế demo của #60. Cần kiểm tra lại clone sạch trên SHA phát hành, URL HTTPS thật, webhook, email, quyền truy cập và kết quả CI trước khi chốt.

<a id="n5-acceptance"></a>
## N5 · Kiểm tra form và clone sạch ngày 25/12/2026

Nền [d786e5a](https://github.com/DucPham-it/cinema-order-web/commit/d786e5a2df9767055ccfb3a65afbf14eac02f4ba). Phần UI dùng thay đổi local trên nền này. Phần Compose dùng clone sạch đúng SHA trên. Xem [bảng AC](../notes/ac-evidence.md#w3-n5-evidence) để đối chiếu trạng thái.

### AC03, AC11, AC15 và AC20

[Playwright](../../tests/e2e/n5-acceptance.spec.js) trên bản build SPA với HTTP mô phỏng, Node 22 và Edge. Chạy sau khi cài dependency theo [README](../../README.md). Trong phiên PowerShell riêng, dùng thư mục tạm cho axe-core để giữ nguyên lockfile của dự án.

```powershell
$tools = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
npm install --prefix $tools --ignore-scripts axe-core@4.14.1
$env:NODE_PATH = Join-Path $tools "node_modules"
$env:N5_AXE = "1"
$env:PLAYWRIGHT_CHANNEL = "msedge"
$env:CI = "true"
node node_modules/@playwright/test/cli.js test --config playwright.n5-preview.config.js
```

- Preview đạt 82/82, không retry. Trong đó có 18 ca bàn phím và 4 ca kiểm tra phản hồi check-in. Mặc định không có `N5_AXE=1` thì chỉ chạy các assertion Playwright.
- Guest đăng nhập, Staff soát vé, Customer và Manager đổi mật khẩu, Admin tạo và reset nhân viên. Tại 360, 768 và 1280 px, kiểm tra nhãn, dùng Tab để vào form và đi đến nút gửi, Shift+Tab trở về ô đầu, Enter khi form trống, focus trở lại ô lỗi đầu tiên, mô tả lỗi và tràn ngang. Quét trước và sau khi gửi, tổng cộng 36 mẫu. Axe-core không báo vi phạm tự động theo các nhóm WCAG 2.0/2.1 A và AA, gồm kiểm tra tương phản. Vẫn cần kiểm tra thủ công và chạy lại trên bản cuối.
- Khi HTTP 422 hoặc 429, kiểm tra toàn bộ thông báo đúng với từng lỗi, giữ nguyên chữ thường, dấu gạch và khoảng trắng, không báo thành công. Với 422, sửa mã rồi gửi. Với 429, người dùng chủ động thử lại cùng mã. Dùng Playwright Clock cho thời gian trình duyệt tiến thêm 3 giây sau lỗi và 3 giây sau khi nhận 201. Hai lần bấm tạo đúng hai POST và cảnh báo biến mất. Hai ca khác gửi bằng Enter rồi chỉ sửa mã. Sau 3 giây mô phỏng vẫn chỉ có một POST trong mỗi ca. Cần N2 đối chiếu hai lỗi với Core thật và trạng thái DB trước khi chốt AC11.

Kiểm tra đối chứng trong bản sao tạm trên preview, tách khỏi bộ test chính. Cả 9 ca đều phát hiện lỗi được đưa vào có chủ đích. Ba ca đặt `tabIndex=-1` trên ô Email của trang đăng nhập ở ba kích thước. Bốn ca thêm POST sau 1.200 ms kể từ lần gửi đầu tiên ở hai kịch bản 422 và 429. Một ca thêm POST sau lần gửi thứ hai ở kịch bản 429. Ca cuối thay thông báo 429 bằng lỗi sai mật khẩu có cùng cụm “thử lại sau”.

Bộ mock riêng trên dev server đạt 126/126 với `--retries=0`. Cả hai lượt Playwright không có ca flaky hoặc bỏ qua. Lệnh `python scripts/check-artifacts.py playwright-report test-results` quét 40 tệp và mục trong archive, không phát hiện mẫu bị chặn. Bộ Node N5, contracts và secret hygiene đạt 113/113. Bộ Python kiểm tra scanner đạt 12/12. Đây là kết quả local, chưa có CI cho thay đổi này.

### AC17, AC22 và AC24

Từ clone sạch, dùng tên project Compose riêng chưa tồn tại và cổng 15432 trống. Chỉ hạ project tạm được tạo cho lần kiểm tra này.

```sh
docker compose -p n5ac22d786 config --services
docker compose -p n5ac22d786 up -d --wait --wait-timeout 80
docker compose -p n5ac22d786 ps
docker compose -p n5ac22d786 exec -T db psql -U cinema_local -d cinema_local -c "select count(*) from information_schema.tables where table_schema not in ('pg_catalog','information_schema');"
docker compose -p n5ac22d786 down -v
npm ci
node scripts/demo-compose.mjs check
```

Kết quả local của cấu hình mặc định chỉ có `db` (PostgreSQL 17, healthy), truy vấn trả 26. Không có SPA hoặc ba API để chạy smoke. Đã hạ stack và volume tạm. Kiểm tra demo trả `PASS demo configuration only`. Cặp runner test tuần 3 đã có. Hai runner demo mặc định chỉ có trên [#60 tại d6d9b1d](https://github.com/DucPham-it/cinema-order-web/pull/60). Sau khi nhận runner, vẫn cần xác minh riêng lệnh Compose mặc định có đủ dịch vụ, migration, seed và health trên bản phát hành. Chưa chốt AC22, URL cloud, quyền người chấm hay năm luồng API thật.

## W3-N5 · Kiểm tra lại AC05 và chuẩn bị AC03 ngày 25/12/2026

### AC05 · Catalog trước và sau Google OAuth

Kiểm tra local trên Node 24.21.0 với bản sửa N5 dựa trên [#68 tại 73ae887](https://github.com/DucPham-it/cinema-order-web/pull/68). Hai bản sao độc lập dùng schema, metadata và test Catalog của [#60 tại f7ec2f2](https://github.com/DucPham-it/cinema-order-web/pull/60). Bản thứ hai ghép thêm cây mã nguồn [#66 tại 00b2968](https://github.com/DucPham-it/cinema-order-web/pull/66) vào nền #68 trước khi đưa Catalog vào. Chỉ thử hợp đồng API. Khi ghép nguyên hai nhánh #60 và #66, Git báo xung đột ở `database/migrate-w3.mjs` và `docs/runbooks/n5-cloud-readiness.md`.

| Phép kiểm tra | Chưa có OAuth | Có OAuth |
|---|---|---|
| Metadata trước preview | 36/85 | 38/87 |
| Metadata trong preview | 85/85 | 87/87 |
| Kiểm tra drift bản công bố và preview | 3/3 mỗi bộ | 3/3 mỗi bộ |
| Redocly | 0 lỗi, 3 cảnh báo | 0 lỗi, 3 cảnh báo |
| Node test N5 mở rộng, gồm hợp đồng, mock, kiểm tra triển khai và adapter | 145/145 | 146/146 |
| HTTP mock trên preview | 703 ví dụ, 743 request | 718 ví dụ, 758 request |
| Vitest Catalog của N2 | 3/3 | 2/3 |

Chạy từ gốc từng bản sao có lịch sử Git, sau khi cài dependency ở gốc và `apps/web`. Nhánh N5 chưa có metadata Catalog dùng fixture để kiểm tra generator và đạt 145/145. Bản ghép OAuth có thêm một test về biến môi trường Google. Kết quả Node trong bảng không bao gồm Vitest của N2.

~~~sh
node --test test/contracts.test.js test/n5-*.test.js test/db-handoff.test.js test/secret-hygiene.test.js test/mock-*.test.js test/*adapter.test.js
~~~

Các ca hồi quy trong [contracts.test.js](../../test/contracts.test.js) xác nhận preview từ chối khi mất tham số GET /movies, đổi tên, vị trí hoặc tính bắt buộc, thêm 202 hay mất mã lỗi. Đổi thứ tự tham số vẫn hợp lệ. Preview cũng từ chối khi chuyển cả login và hai route Google sang Users, đổi operationId, lặp ID trong cùng dịch vụ hoặc làm sai snapshot dù tổng giữ nguyên. Fixture dùng ba ID riêng cho login, Google và challenge. Đã thử lại các trường hợp mất tham số, thêm 202, sai ID, chuyển module và snapshot trùng hoặc sai module trên bản ghép 87 operation.

Dùng [quy trình preview bên dưới](#n5-w3-handoff). Đối chiếu với bản công bố tương ứng, chỉ Core thay đổi ở 49 nhóm responses, 35 nhóm parameters và 17 requestBody. Không đổi tập method/path, operationId, security, x-permissions, tên/vị trí/tính bắt buộc của tham số hoặc mã trạng thái. Hai operation Google giữ nguyên. Kiểm tra độc lập bằng safeParse đạt 17/17 body và 49/49 response mẫu trên mỗi bản. Cảnh báo Redocly đều là `no-server-example.com`. Để chạy HTTP mock, dùng bản sao riêng chứa các script mock và đặt ba spec preview vào `contracts/` của bản sao đó, sau đó chạy `npm run test:mock` với package.json tương ứng.

Trước bản sửa, generator từ chối 87 operation. Bản sửa dùng inventory đã duyệt, kiểm tra đủ 49 route Catalog và yêu cầu cả hai POST Google cùng module Auth khi có OAuth. [Test của N2 dòng 17](https://github.com/DucPham-it/cinema-order-web/blob/f7ec2f221b771939488b53a234589043752afe53/packages/contracts/test/catalog-metadata.test.js#L17) vẫn cố định 85. Cần N2 đối chiếu tổng theo inventory tương ứng và giữ điều kiện baseline bằng 0. Chưa đăng ký Catalog chính thức hoặc xác nhận AC05 trên main.

### AC03 · Chuẩn bị xác minh cloud

1. Theo [phản hồi N4](https://github.com/DucPham-it/cinema-order-web/pull/60#pullrequestreview-6499227576), Supabase đã áp dụng 001–005. Xác nhận đúng project và lịch sử `supabase_migrations.schema_migrations` cùng N2/N4 trước khi kiểm tra. Không suy ra thiếu migration từ ledger local hoặc chạy lại DDL. Nếu phát hành #66, đối chiếu thêm 006 và 007 với N1/N2.
2. Dùng [runbook N5](../runbooks/n5-cloud-readiness.md) kiểm tra riêng từng profile bằng `node scripts/check-cloud.mjs <profile>`. Đối chiếu các khóa Core, outbox và ticket với cấu hình seed đã bàn giao trong môi trường riêng. Không đưa secret backend vào Web. Khi bật Google, chạy thêm `node scripts/check-cloud.mjs google` trong môi trường chỉ cấp hai ID công khai `GOOGLE_CLIENT_ID` và `VITE_GOOGLE_CLIENT_ID`. Lệnh so khớp ID, không xác minh quyền Google hay thay thế kiểm tra Web. Web cần bản hỗ trợ OAuth từ #66.
3. Sau khi được cấp quyền, chạy `scripts/cloud-smoke.mjs` lần lượt với core, payment, notification và http theo runbook. Kiểm tra TLS, login thực tế, chín cặp role/schema bằng SQL chỉ đọc của N2 và rollback. Xác nhận riêng quyền ledger với N2. Ghi SHA, thời điểm và kết quả đã ẩn dữ liệu.

[Kiểm thử cấu hình](../../test/n5-readiness.test.js) kiểm tra cặp ID khớp, thiếu, khác nhau, placeholder, định dạng sai và biến VITE chứa secret. Khi chạy riêng CLI với bốn cặp ID giả lập, một cặp hợp lệ qua và ba cặp sai bị từ chối. Không có ID nào xuất hiện trên stdout hoặc stderr.

Blueprint và fixture offline đã qua. Lượt này chưa xác minh trực tiếp [Supabase](#n5-supabase-runtime), cấu hình triển khai, đăng nhập OAuth hoặc HTTP cloud.

<a id="n5-w3-handoff"></a>
## W3-N5 · Thử bàn giao ngày 25/12/2026

Nền [a3ae7da](https://github.com/DucPham-it/cinema-order-web/commit/a3ae7da30d3edf009ca4554a043ade3995370110) kế thừa #62. Hai phép thử bên dưới dùng bản sao tạm riêng. Kết quả chưa thay thế nghiệm thu trên SHA phát hành.

### AC02 · Registry và đặc tả

N5 ghép thử [#60 tại d6d9b1d](https://github.com/DucPham-it/cinema-order-web/pull/60) với nền trên bằng git merge-tree và giải nén cây kết quả. Chỉ bổ sung công cụ và kiểm thử của N5. Không nhập schema N2 vào nhánh N5. Trên checkout đã có metadata N2, chạy từ thư mục gốc sau khi cài dependency.

~~~sh
npm run contracts:generate -- --catalog-preview
npm run contracts:check -- --catalog-preview
npx redocly lint packages/contracts/dist/catalog-preview/openapi.core.json packages/contracts/dist/catalog-preview/openapi.payment.json packages/contracts/dist/catalog-preview/openapi.notification.json
node --test test/contracts.test.js
npx vitest run packages/contracts/test/catalog-metadata.test.js
~~~

Preview chỉ ghi vào `packages/contracts/dist/catalog-preview/`, tách khỏi ba spec công bố và hai thư mục báo cáo trình duyệt. Nếu đã dùng bản thử cũ, kiểm tra xem `test-results/n5-catalog-preview/` còn chứa spec mẫu hay không trước khi quét báo cáo. Không tải các spec thử lên cùng artifact Playwright. Giữ nguyên quy tắc quét.

Lệnh từ chối cờ không hỗ trợ, cờ lặp và kết hợp `--catalog-preview` với `--output`. Khi thiếu metadata N2, lệnh preview phải thất bại. Trên nhánh chưa có #60, kiểm thử dùng ví dụ baseline để kiểm tra công cụ, không dùng fixture đó làm minh chứng nghiệm thu schema N2. Khi Catalog đã đăng ký, generator kiểm tra đủ tập route và so sánh đặc tả sinh từ cả hai bản. Nếu khác nhau, cần đối chiếu bàn giao trước khi tiếp tục.

| Nội dung | Kết quả |
|---|---|
| Registry mặc định trên nhánh N5 | 36/85 operation dùng metadata, còn 49 operation lấy từ baseline. |
| Preview có export catalogModule của N2 | 85/85 dùng metadata, gồm Core 81, Payment 3, Notification 1. Không còn operation lấy nguyên từ baseline. |
| So sánh ba JSON với bản đang công bố | Core thay đổi. Payment và Notification giữ nguyên. Kiểm tra drift trong thư mục preview khớp cả ba spec. Chèn một khoảng trắng vào Core thử nghiệm làm lệnh kiểm tra trả mã 1. Khôi phục thì đạt. |
| Redocly | Không lỗi, còn ba cảnh báo URL localhost. Schema Showtime được giữ khi còn tham chiếu và bỏ khi không dùng. |
| Kiểm thử | 17/17 ca contracts trên từng bản N5 và ghép thử. Hai ca metadata của N2 đạt trên bản ghép. |

Sau khi N2 bàn giao, kiểm tra lại tên phòng trong GET /operations/showtimes, hướng dẫn migration và minh chứng DB. Khi được tích hợp chính thức, đăng ký module trong registry, sinh lại đặc tả, đối chiếu thay đổi và cập nhật inventory được duyệt. Không dùng kết quả preview để đánh dấu AC05 tuần 2 hoàn tất.

### AC17, AC22 và AC23 · Demo và hạ tầng

Dùng bản ghép #60, Docker Desktop cục bộ, DB tạm cinema_demo và mật khẩu seed sinh ngẫu nhiên. Chạy theo [hướng dẫn demo](../../README.md#n5-demo-handoff). Kết quả kiểm tra ngày 25/12/2026 như sau.

- Initialize thoát mã 0. PostgreSQL có 5 migration, 5 phim và 7 người dùng. Cả Core, Payment và Notification trả HTTP 200 tại /health.
- Qua cổng 4181, / và /login trả HTML của SPA. GET /api/v1/movies, /api/v1/cinemas và /api/v1/showtimes trả 200 với lần lượt 5, 5 và 1 mục. Đăng nhập qua SPA bằng bốn vai trò mẫu trả 200.
- Chạy database/verify-w3-roles.sql trong transaction chỉ đọc từ từng container dịch vụ, đối chiếu bằng hàm isolated của N5. Mỗi runtime login đạt ma trận 9 cặp role/schema. Đã hạ stack bằng lệnh down của demo.
- Rà soát liên kết tệp trong README gốc, runbook cloud và hướng dẫn E2E. Đường dẫn tệp đều tồn tại. Chưa xác nhận quyền truy cập của người chấm.
- Trên nhánh N5, cloud-smoke.mjs blueprint đạt cho ba dịch vụ Render. Kiểm tra origins và check-cloud.mjs web chưa đạt vì chưa có bộ origin thật và hai rewrite Vercel còn dùng replace-with-core.onrender.com. Cần cấu hình URL và bí mật riêng từng service, [kiểm tra role trên Supabase bằng đúng runtime login](#n5-supabase-runtime), rồi xác minh HTTPS, Swagger, SSR, webhook và email demo. Không chuyển mật khẩu hay URI của DB demo lên cloud.

Đây là stack do scripts/demo-compose.mjs tạo với hai runner từ #60. Vẫn cần xác minh docker compose up từ clone sạch theo đề bài. Chưa triển khai cloud.

### AC03, AC15 và AC20 · Thử tương thích giao diện

Bản ghép [#61 tại 73272ac](https://github.com/DucPham-it/cinema-order-web/pull/61) có bốn xung đột. Thử giữ phiên bản N5 của app/router.jsx, features/operations/reports.jsx, features/operations/workspace.css và styles.css trong apps/web/src. Các file còn lại theo kết quả tự ghép. Chạy preview HTTP mock bằng Edge.

1. Lần đầu dừng ở ngưỡng 5 lỗi, 51 đạt, 1 bị ngắt, 3 chưa chạy. Trang chủ mất ô tìm kiếm do #61 chuyển MovieSearch lên router. Việc giữ nguyên router N5 bỏ mất điểm gắn mới.
2. Chỉ trong bản thử, gắn lại MovieSearch ở route trang chủ, giữ CinemaShell và các guard N5. Chọn thẻ phim theo mục danh sách, dùng nhãn chính xác cho mật khẩu mới. Lần này đạt 58/60. Bộ test N5 cuối nhận diện poster theo thẻ danh sách và điền thêm ô xác nhận nếu có. Chạy lại đạt 59/60, gồm menu, logout Admin/Manager và bàn phím chọn poster. Trên nhánh N5 riêng, preview đạt 60/60. Sau khi sửa công cụ preview, bộ Node gồm N5, contracts và secret hygiene đạt 113/113. Playwright mock với CI=true và không retry đạt 104/104. Bộ quét kiểm tra 38 tệp và mục trong archive của báo cáo trình duyệt, không phát hiện mẫu bị chặn. Đây là kết quả local.
3. Ở 360 px, liên kết phim đầu tiên không nằm trọn trong màn hình ban đầu. Cần kiểm tra bố cục sau khi hợp nhất CSS, giữ kiểm tra vùng nhìn thấy. Ca hai tab có kết quả khác nhau giữa hai lượt. Kiểm tra riêng trên preview ghép thử bằng Customer cho thấy bấm Đổi mật khẩu ngay khi liên kết hiện ra thì vào /account/password rồi về / sau 1,3 giây. Nếu chờ 1,1 giây trước khi bấm thì vẫn ở /account/password sau cùng khoảng quan sát. LoginPage của #61 hẹn navigate sau 900 ms. Cần hủy điều hướng trễ khi người dùng đã chuyển trang và giữ kiểm tra không gửi lại yêu cầu của tài khoản A bằng phiên B.

Kết quả này chỉ áp dụng cho phương án ghép thử. Chờ N3 giải quyết xung đột rồi chạy lại trên commit đã tích hợp.

<a id="n5-role-verification"></a>
## W3-N5 · Kiểm tra sau khi tích hợp #59 · 25/12/2026

Phạm vi gồm bản [7e00f08](https://github.com/DucPham-it/cinema-order-web/commit/7e00f0881a23a437c10d17fd70beb3f49656955f) của #62 và các kiểm thử giao diện bổ sung tại local. [Bảng AC](../notes/ac-evidence.md#w3-n5-evidence) theo dõi các điều kiện còn thiếu. Cần chạy lại trên SHA phát hành.

### AC01, AC02, AC18, AC19 và AC24 · Đối chiếu GitHub

| PR và SHA đầu nhánh | Kết quả verify trên SHA đó | Phạm vi |
|---|---|---|
| [#53 · 82d044c](https://github.com/DucPham-it/cinema-order-web/pull/53) | [Không đạt](https://github.com/DucPham-it/cinema-order-web/actions/runs/51575073611) | Kiểm tra readiness và các bước quét artifact thất bại. Kết quả trước đó trên d411f64 chỉ áp dụng cho commit đó. |
| [#58 · 92c4a84](https://github.com/DucPham-it/cinema-order-web/pull/58) | [Đạt](https://github.com/DucPham-it/cinema-order-web/actions/runs/51581942808) | Khôi phục minh chứng DB AC21–23 và kiểm tra liên kết. |
| [#59 · 6598f25](https://github.com/DucPham-it/cinema-order-web/pull/59) | [Đạt](https://github.com/DucPham-it/cinema-order-web/actions/runs/51614877190) | Quản lý người dùng và xử lý khi API chưa trả tên phòng. Đã merge vào main tại a4f0753. |
| [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) | [Đạt](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271) | 3 job verify và 2 check Vercel thành công. Đang chờ review tại thời điểm kiểm tra. |

Đã tải và kiểm tra CRC của cả bốn ZIP trên run 51689542271. Các đường dẫn artifact cần quyền đọc GitHub Actions và có thời hạn lưu.

- [Contracts, unit, RTL và build](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/job/159784313870) có [foundation-results](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/artifacts/17810207413) gồm bản build và kết quả Vitest, frontend 238/238. [api-coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/artifacts/17810089324) ghi nhận 2.175/2.513 dòng trên 47 file của services/api, đạt 86,54% so với ngưỡng 60%. [api-perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/artifacts/17810601465) có results.json, cần N2 xác nhận số đo cuối.
- [Playwright mock smoke](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/job/159784313523) và [playwright-results](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/artifacts/17809174095) khớp 101/101, không skip, flaky hay lỗi.
- [Dependency security gate](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/job/159784313957) dùng npm audit với ngưỡng high. Backend 0 cảnh báo. Frontend còn 1 cảnh báo moderate của Axios [GHSA-26pv-57r2-4g6r](https://github.com/advisories/GHSA-26pv-57r2-4g6r). Cần kiểm tra lại dependency trước phát hành.

<a id="n5-role-core"></a>
### AC05, AC09, AC10 và AC12 · SPA với Core thật

Chạy hai nhóm Auth của N1 theo [quy trình Compose](../../tests/e2e/README.md#running-all-compose-suites) trên hai DB tạm độc lập, cùng UUID, worktree sạch tại 7e00f08. [Tóm tắt hai nhóm](w3-n5-auth-ui.json) đã quét thông tin xác thực. [Kiểm thử N5](../../test/n5-release.test.js) xác minh riêng hai nhóm Auth theo SHA của #62. Không gộp với bốn nhóm lịch sử hoặc tính là năm luồng E2E phát hành.

| Nguồn | Kết quả | Điều đã xác minh |
|---|---|---|
| [N1 Staff](../../tests/e2e-compose/auth-staff.spec.js) | 2/2 | Admin tạo Staff và Manager bằng form, Core trả 201 đúng role và cinemaId, đăng nhập trực tiếp. Kiểm tra qua HTTP gồm email trùng 409, dữ liệu sai 422 và truy cập ngoài quyền 403. Staff tự đổi mật khẩu 200 rồi về login. Admin reset 200, kiểm tra thu hồi phiên Staff cũ. |
| [N1 Customer](../../tests/e2e-compose/auth-customer.spec.js) | 3/3 | Logout từ SPA trả 200, cookie refresh bị xóa, refresh khi thiếu phiên trả 401. [Ca PostgreSQL của N1](../../services/api/test/auth-postgres.integration.test.js#L1413) xác minh cả hai bản ghi phiên đã thu hồi và dùng lại cookie tại thời điểm logout trả 401. [CI #62](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/job/159784313870) đạt 49/49 ca của file này. |

Kiểm tra bổ sung bằng Edge trên stack tạm thứ ba, cùng mã SPA và Core, không chặn HTTP. Có thể tái hiện bằng tài khoản Admin seed của stack và email thử mới.

1. Tại /admin/users/new, gửi form trống. Email có aria-invalid và không gửi POST. Điền đủ trường, chọn rạp và tạo Staff. Core trả 201, ô mật khẩu trống lại. Điền lại mật khẩu và gửi cùng email, Core trả 409 và form báo trùng.
2. Tại /admin/users/password, reset cho Staff vừa tạo. PUT trả 200, ô mật khẩu trống, Admin vẫn có nút Đăng xuất và vào được /account/password.
3. Nhập sai mật khẩu hiện tại của Admin. PUT trả 401 INVALID_CREDENTIALS, hiện cảnh báo, không phát sinh refresh và phiên Admin vẫn hoạt động.
4. Đăng xuất trả 200, trình duyệt về /login, không còn cookie refresh_token. Truy cập trực tiếp /admin/users lại chuyển về /login.

<a id="n5-role-preview"></a>
### AC03, AC15 và AC20 · Kiểm tra bản build với HTTP mô phỏng

Dùng Node 22, Edge và [cấu hình preview](../../playwright.n5-preview.config.js) trên bản build của 7e00f08 với ba ca kiểm tra poster bổ sung local. Chạy từ thư mục gốc với cổng 4010 và 4173 còn trống. Playwright tự build vào apps/web/test-results/n5-preview trước khi mở preview. Bản build dùng /api/v1 và proxy đến mock cục bộ trên cổng 4010. Nếu build lỗi, preview dừng.

~~~
npx playwright test --config playwright.n5-preview.config.js
~~~

Kết quả preview 60/60, không retry. Đã thử với VITE_API_BASE_URL và CORE_DEV_ORIGIN bên ngoài trỏ tới cổng local không phục vụ, cấu hình preview vẫn dùng mock. Trên cùng nhánh local, Playwright mock dùng dev server đạt 104/104 với CI=true và không retry, Node N5 đạt 92/92, Python đạt 12/12. Các lượt này không thay đổi kết quả CI của #62. [Responsive](../../tests/e2e/n5-responsive.spec.js) kiểm 360/768/1280 px, nhãn form, tương phản trang login, bàn phím, focus, tràn ngang và poster trang trí có alt rỗng cạnh liên kết tên phim. Từ nút Tìm phim, Tab đến liên kết đầu tiên rồi Enter phải mở đúng URL và tiêu đề phim. [Operations](../../tests/e2e/n5-operations-routes.spec.js) kiểm menu khi còn thay đổi chưa lưu và khi đang ghi. [Catalog](../../tests/e2e/n5-catalog.spec.js) và [Session](../../tests/e2e/n5-session.spec.js) kiểm tìm kiếm và phiên giữa các tab. Đây là kiểm tra có chọn lọc. Chưa xác nhận WCAG AA toàn trang hoặc nghiệm thu API thật trên bản phát hành.

## PR #53 · 24/12/2026

[PR #53](https://github.com/DucPham-it/cinema-order-web/pull/53) đã đồng bộ main sau [góp ý của N3 trên e063b86](https://github.com/DucPham-it/cinema-order-web/pull/53#pullrequestreview-6491670781). Kết quả hiện tại dùng [21927a2](https://github.com/DucPham-it/cinema-order-web/commit/21927a2adce922c8f295993dbee529c80484f117).

| Phạm vi | Kết quả |
|---|---|
| GitHub trên `21927a2` | 5/5 kiểm tra đạt, gồm [3 job Actions](https://github.com/DucPham-it/cinema-order-web/actions/runs/51543584201) và 2 kiểm tra Vercel. Playwright mock 82/82. [Coverage API](https://github.com/DucPham-it/cinema-order-web/actions/runs/51543584201/artifacts/17750677641) đạt 2.175/2.513 dòng (86,54%). |
| Compose local trên `21927a2` sạch | [17/17](w3-n5-compose.json) trên bốn stack mới, auth-staff 2/2, auth-customer 3/3, operations 2/2, booking 10/10. Không bỏ qua, flaky hoặc retry. |
| Local có thay đổi sau review, chưa chạy CI | Node 22 và Edge. Vitest frontend 219/219, Node N5 67/67, Playwright mock 82/82 với `--retries=0`. Ba spec OpenAPI khớp, build production, kiểm tra secret và quét bundle, báo cáo mock đều đạt. |

<a name="n5-admin-cancel"></a>
### W3-N5-AC06 · Admin hủy đơn đã thanh toán

[Ca Compose](../../tests/e2e-compose/n5-admin-cancel.spec.js) dùng [lệnh admin-cancel](../../tests/e2e/README.md#ac06-admin-cancellation) trên stack riêng. Khách thanh toán bằng mô phỏng của dịch vụ Payment và nhận QR. Trong phiên trình duyệt khác, Admin nhập lý do và xác nhận hủy. Core nhận đúng một POST, trả HTTP 202 với `cancellation_pending`. Sau GET tự động, bấm **Kiểm tra lại trạng thái** tạo GET mới cho đúng đơn. Khi Core trả `cancelled`, danh sách và chi tiết cùng hiện **Đã hủy**, không còn nút gửi hủy hoặc thông báo đang xử lý.

- Hai lượt độc lập trên bản local có thay đổi đều đạt 1/1, không retry. Mã lượt chạy `3a3d10bf-a2c6-4114-8f71-7cc52c1501da` và [`2095259e-8901-41b1-bb43-8ce7ff267d3f`](w3-n5-admin-cancel.json). Cả hai nằm ngoài tổng 17 ca trên SHA sạch.
- [Regression RTL](../../apps/web/src/features/operations/bookings.test.jsx) giữ GET đầu ở `cancellation_pending` để kiểm tra giao diện chưa báo thành công và không cho gửi lại. Chỉ chuyển sang **Đã hủy** sau khi đọc lại kết quả cuối.
- Kết quả xác minh trạng thái đơn trong môi trường test. Chưa xác minh tiền về tài khoản khách. Giữ AC06 chờ N3 đối chiếu.

## Mốc kiểm tra trước PR #53

Ngày 23/12/2026, nhánh `test/w3-n5-integration-readiness` dựa trên [7dd0d03](https://github.com/DucPham-it/cinema-order-web/commit/7dd0d03). Các lần chạy local dưới đây dùng thay đổi chưa commit. Trạng thái nghiệm thu nằm ở [AC01 và AC24](../notes/ac-evidence.md#w3-n5-evidence).

<a id="n5-w3-readiness"></a>
## Kiểm tra trước phát hành · 24/12/2026

Sau khi đồng bộ [PR #59 tại c97f823](https://github.com/DucPham-it/cinema-order-web/commit/c97f8234fdfc8f93a5d5deb441b2db127f4b6e45) vào `cc066ae`, N5 kiểm tra local trước khi commit trên Node 22 và Edge.

- Node N5 88/88, Python 12/12, Vitest 223/223 và Playwright mock 100/100 với `--retries=0`, không bỏ qua hoặc flaky. Ba spec OpenAPI khớp. Build production đạt, entry gzip 150,72 kB. Đã quét bản build và báo cáo kiểm thử.
- Hai tệp lịch sử [21927a2](w3-n5-compose.json) và [ab226bf](w3-n5-db-compose.json) đều ghi nhận 17/17 trên checkout sạch. Kiểm tra `--release` đạt với từng SHA gốc và từ chối dùng kết quả của 21927a2 cho c97f823. Chưa chạy lại Compose cho bản đồng bộ.
- Blueprint đạt ngoại tuyến. Kiểm tra `origins` chưa đạt, cấu hình rewrite vẫn dùng URL mẫu. Chưa xác minh triển khai thật.

### Kết quả trước khi đồng bộ PR #59

Nhánh `test/w3-n5-release-readiness` dùng [UI 5e575a0](https://github.com/DucPham-it/cinema-order-web/commit/5e575a0) trên [#53](https://github.com/DucPham-it/cinema-order-web/pull/53). Các kết quả sau chạy local với thay đổi chưa commit. Các liên kết CI của #52 và #53 nằm ở [mục UI](#n5-role-ui).

| Kiểm tra | Kết quả và giới hạn |
|---|---|
| Node N5, Python scanner | 76/76 và 12/12. Chạy `node --test test/n5-*.test.js` và `python test/n5-artifacts.py`. |
| Vitest | 203/203. Đổi tài khoản khi PATCH đang chờ và nhận action cũ khi đã đổi suất. Combo do Checkout N4 quản lý. |
| Playwright mock Edge | 96/96, không retry, skipped hoặc flaky. Kiểm form chưa lưu, resize, điều hướng khi lưu, loading, lỗi và thử lại, bảng trống, chuỗi dài, nhiều lỗi validation và trả focus ở 360/640/768/1280 px. |
| Bản build | Dùng [lệnh ở mục UI](#n5-role-ui). Entry gzip 150,35 kB. Ba spec OpenAPI khớp. Đã quét bản build và báo cáo trình duyệt. |
| Giao diện bản build với HTTP mô phỏng | axe-core theo quy trình ở mục UI, 18 mẫu và 12 trạng thái menu không ghi nhận vi phạm tự động hoặc tràn ngang. Ở Edge dùng hồ sơ tạm với zoom tab 200%, chiều rộng từ 1254 xuống 627 CSS px. Admin mở Danh mục, Suất chiếu, Soát vé, Doanh thu, Đơn đặt vé và Tạo nhân viên. Không tràn ngang toàn trang khi menu đóng và mở. Chưa kết luận WCAG AA toàn bộ. |
| Compose | Quét và kiểm tra lại hai tệp lịch sử. [7dd0d03](https://github.com/DucPham-it/cinema-order-web/blob/cc066aef53a75d7554244b39894e837e39bf1cc2/docs/evidence/w3-n5-compose.json) có thay đổi local, [ab226bf trên nhánh #52](https://github.com/DucPham-it/cinema-order-web/blob/e217dc8696884a6385bd0ecca5c7b3ab559dd32f/docs/evidence/w3-n5-db-compose.json) ghi nhận checkout sạch. Mỗi tệp có 17 test thuộc bốn nhóm. Không chạy lại Compose trong lượt này. |
| Cloud | Blueprint đạt ngoại tuyến. Lệnh `origins` từ chối cấu hình chưa có đủ URL thật. Chưa kiểm tra dịch vụ đang chạy. |

Các ca [kiểm tra minh chứng](../../test/n5-release.test.js) từ chối khóa trùng kể cả khi viết bằng Unicode escape và kiểm biên lệch giờ 5 phút. [Kiểm tra origin](../../test/n5-cloud-origins.test.js) và [kiểm tra cấu hình từng dịch vụ](../../test/n5-readiness.test.js) đối chiếu dấu / cuối theo từng client. Các ca này chạy ngoại tuyến.

[Hướng dẫn xác minh](../../README.md#xác-minh-minh-chứng-tuần-3) yêu cầu SHA độc lập để đối chiếu bản sạch. Kết quả chỉ kiểm tính nhất quán của các trường đã lưu. Trước khi chốt cần đối chiếu nguồn artifact, CI trên SHA cuối, năm luồng API thật của nhóm, Compose demo từ clone sạch và URL triển khai.

<a id="n5-admin-directory"></a>
## Quản lý người dùng và tên phòng · 24/12/2026

Kiểm tra local với thay đổi chưa commit trên [PR #59 tại c97f823](https://github.com/DucPham-it/cinema-order-web/commit/c97f8234fdfc8f93a5d5deb441b2db127f4b6e45), theo [góp ý N1](https://github.com/DucPham-it/cinema-order-web/pull/59#issuecomment-8033392465). Phạm vi W3-N5-AC04 và AC10. N1 giữ bộ E2E nghiệp vụ tài khoản.

- Edge với Core và PostgreSQL trong Compose test riêng, dùng migration và seed tuần 3. Bổ sung tài khoản tạm qua API Admin để có hơn 12 dòng. Từ `/admin/users`, Admin sang trang 2, lọc Staff, chọn nhân viên để đặt mật khẩu, vẫn giữ phiên Admin, khóa rồi mở khóa, chuyển sang Manager tại rạp khác và tìm lại theo vai trò và rạp mới. Danh sách không tràn ngang toàn trang ở 360, 768 và 1280 px.
- Staff và Manager mở trực tiếp `/admin/users` đều bị chặn. Khi xem lịch, mỗi vai trò nhận hai suất, cả hai đều thiếu `auditoriumName`. Không có request tới API Admin. Bảng hiện “Chưa có tên phòng”. Cần N2 bổ sung tên vào danh sách và contract, sau đó kiểm tra tên thật trên Core. [Truy vấn danh sách trên main](https://github.com/DucPham-it/cinema-order-web/blob/9e02b96/services/api/src/modules/showtimes/repository.js#L55-L70) chỉ có ID phòng, dù truy vấn chi tiết đã có tên.
- [RTL tài khoản](../../apps/web/src/features/admin/users.test.jsx) và [Operations](../../apps/web/src/features/operations/workspace.test.jsx) nằm trong 234/234 Vitest đạt. [Playwright mock](../../tests/e2e/n5-responsive.spec.js) chạy cùng bộ 95/95 trên Edge, không retry hoặc bỏ qua. Kiểm tra tên phòng có dữ liệu trong RTL dùng phản hồi giả lập. Bản build và báo cáo đã qua quét artifact.

<a id="n5-role-ui"></a>
## Giao diện theo vai trò · 24/12/2026

N5 kiểm tra local trên nền [#53 · e063b86](https://github.com/DucPham-it/cinema-order-web/pull/53), có thay đổi chưa commit. [Góp ý N1](https://github.com/DucPham-it/cinema-order-web/pull/51#pullrequestreview-6480973000) thuộc [#51 đã merge](https://github.com/DucPham-it/cinema-order-web/commit/d4f31a59756f562657be5558f1d411a549351665).

| Bản kiểm tra | Kết quả |
|---|---|
| [#52 · e217dc8](https://github.com/DucPham-it/cinema-order-web/pull/52) | [CI](https://github.com/DucPham-it/cinema-order-web/actions/runs/51474377452) và Vercel đạt 5/5. Phần DB có nhánh riêng. |
| [#53 · e063b86](https://github.com/DucPham-it/cinema-order-web/pull/53) | [CI](https://github.com/DucPham-it/cinema-order-web/actions/runs/51475807905) và Vercel đạt 5/5. [Coverage Core](https://github.com/DucPham-it/cinema-order-web/actions/runs/51475807905/artifacts/17722557523) 2.107/2.490 dòng, 84,61% trên 47 file. [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/51475807905/artifacts/17722287764). |
| Local sau thay đổi UI | Node 22.24.0, Edge. Vitest 201/201, Node N5 67/67, Playwright mock 90/90, không retry, flaky hoặc bỏ qua. Đối chiếu 3 spec, quét bản build và report đạt. |

### Cách kiểm tra lại

1. Cài dependency theo hai lockfile tại gốc và apps/web. Chạy `node --test test/n5-*.test.js`, `node apps/web/node_modules/vitest/vitest.mjs run --root apps/web --maxWorkers=2` và `npm run contracts:check`.
2. Đặt `CI=true`, `GITHUB_ACTIONS=true`, `PLAYWRIGHT_CHANNEL=msedge` trên máy có Edge. Chạy `python scripts/check-artifacts.py --run node node_modules/@playwright/test/cli.js test --retries=0`. [Test điều hướng](../../tests/e2e/n5-responsive.spec.js) kiểm năm vai trò, Escape, focus, menu và chuyển kích thước. Sáu ca mới kiểm lần bấm đầu ngoài menu ở 360 và 768 px, tiêu điểm khi chuyển trang và đổi kích thước, URL viết hoa hoặc có dấu gạch chéo cuối. [Test hủy đơn](../../apps/web/src/features/operations/bookings.test.jsx) kiểm thông báo trung lập khi trạng thái vẫn là `cancellation_pending` sau HTTP 202 và xác nhận việc đọc lại đơn không gửi thêm yêu cầu hủy. [Test nghiệp vụ](../../tests/e2e/n5-operations-routes.spec.js) kiểm truy cập trực tiếp, đổi tài khoản, form, bảng và biểu đồ.
3. Chạy `npm --prefix apps/web run build -- --manifest` và `node scripts/check-secrets.mjs`. Vite báo entry JS gzip 150,35 kB, module báo cáo 2,92 kB và biểu đồ tải riêng 120,95 kB. N1 đo lại tổng tải ban đầu, Lighthouse và CSR/SSR trên bản bàn giao.
4. Kiểm tra bổ sung thủ công bằng Playwright trên preview của bản build với HTTP mô phỏng theo ví dụ Core, nạp axe-core 4.14.1 ngoài repo. Quét wcag2a, wcag2aa, wcag21a và wcag21aa ở 360, 768 và 1280 px, cao 850 px. Admin mở Doanh thu, Danh mục và Tạo nhân viên. Manager mở Suất chiếu và Đơn đặt vé. Staff mở Soát vé. Mở thêm Menu ở hai kích thước nhỏ. Sau khi gạch chân liên kết Trang chủ, không phát hiện vi phạm tự động hoặc tràn ngang toàn trang trong 18 mẫu và 12 trạng thái mở menu. Header đóng cao 56 px ở 360/768 và 64 px ở 1280. Vẫn cần nghiệm thu WCAG thủ công trên bản phát hành và API thật.

### Kịch bản demo cá nhân N5

- Trước khi quay, đối chiếu từng mục với STT trong sheet Tasks. Bật webcam, dùng caption ngắn theo STT đã xác nhận. Chỉ dùng tài khoản và dữ liệu demo, không quay thông tin đăng nhập, mã vé hoặc dữ liệu khách hàng.
- **Điều hướng và phân quyền** · Mở giao diện khách, đăng nhập từng vai trò, minh họa Menu trên điện thoại và thanh bên trên desktop. Dùng Tab, Enter, Escape. Từ Staff thử mở thẳng trang doanh thu để minh họa chặn truy cập.
- **Vận hành** · Tìm phim trong trang suất chiếu, lọc ngày, chuyển trang và soát vé demo. Với Manager, xem đơn và đối chiếu bảng với báo cáo. Với Admin, đổi rạp và nhóm báo cáo, mở form nhân sự. Sau HTTP 202 chỉ trình bày trạng thái đang xử lý tới khi có kết quả xác minh.
- **SeatMap** · Minh họa chọn, giữ và đổi ghế, kiểm tra giao diện chỉ chuyển sang Checkout khi hold đã xác nhận. N4 phụ trách Checkout, combo và thanh toán.
- **Minh chứng** · Truy cập GitHub trực tiếp, mở thống kê đóng góp, commit quan trọng từng tuần, PR liên quan, Issue nếu có và các lượt CI phía trên. Không dùng ảnh chụp sẵn. Chỉ ghi nhận phần UI mới khi có commit thực tế.

<a name="n5-frontend-acceptance"></a>
## Kiểm tra frontend trên nền PR #51

Ngày 23/12/2026. [CI #51](https://github.com/DucPham-it/cinema-order-web/actions/runs/51351369078) trên `3d3c77c` đạt 5/5, gồm 69 test mock và coverage API 2.107/2.490 dòng (84,61%). Các kết quả sau đo trên thay đổi local sau commit đó.

- Node 22 và Edge. Chạy `node --test test/n5-*.test.js` (66/66), `node apps/web/node_modules/vitest/vitest.mjs run --root apps/web --maxWorkers=2` (190/190) và Playwright mock với `CI=true`, `--retries=0` (78/78). Đã quét báo cáo trình duyệt. Các ca mới kiểm tra chuyển vai trò, hết phiên, dán mã vé, lỗi check-in, PATCH trả về sau đổi suất hoặc logout, bàn phím và lỗi tải biểu đồ. Khi gửi mã vé gặp 401, hai ca mock xác nhận không phát lại POST nếu cookie hết hạn hoặc phiên mới thuộc Staff khác.
- Build bằng `npm --prefix apps/web run build -- --manifest`. JS entry gzip 148.535 byte so với 148.533 byte trước thay đổi. Module báo cáo từ 123,18 kB gzip tách thành phần giao diện 2,92 kB và biểu đồ 120,95 kB. Quan sát request khi mở trang trên build production xác nhận biểu đồ chỉ tải khi có dòng báo cáo. Tổng tải khi có dữ liệu tăng nhẹ. Chờ N1 đo hiệu năng trên bản bàn giao.
- Trên bản build production với API mô phỏng, giữ phản hồi module biểu đồ đến sau khi nhấn Enter để tới bảng. Ở chiều rộng 360 px và chiều cao 568, 640, 700, 850 px, bảng giữ focus và không dịch chuyển sau khi module tải xong. Chặn lần tải đầu rồi chọn **Thử lại biểu đồ** khôi phục biểu đồ ngay trên trang. Playwright kiểm tra riêng tổng kỳ và số liệu từng dòng trước và sau khi thử lại.
- Trên bản build với API mô phỏng, dùng axe-core 4.14.1 (WCAG 2.0/2.1 A và AA) tại 360, 768, 1280 px cho Danh mục, Suất chiếu, Đơn đặt vé, Soát vé và Doanh thu (trống và có dữ liệu). Không thấy lỗi tự động hoặc tràn ngang trang trong 18 mẫu. Axe chưa kết luận tương phản nhãn SVG. Đối chiếu màu chữ trục mẫu `#666666` trên nền `#ffffff` đạt khoảng 5,74:1. Cần kiểm tra các trạng thái khác và bản phát hành trước khi kết luận WCAG AA.
- Trên stack Compose test mới, Admin và Manager có biểu đồ, bảy chỉ số và bảng khớp Core theo ngày, rạp và phim ở ba kích thước (18/18 tổ hợp). Kiểm tra logout hai vai trò và tải lại trang phim SSR khi tắt JavaScript. Đây là kiểm tra UI có chọn mẫu, chưa chạy lại bốn nhóm Compose trên SHA phát hành sạch.
- Đối chiếu [minh chứng N3 AC08 và AC11](w3-n3-local.md) về vé đã hủy và đã soát với [review N4](https://github.com/DucPham-it/cinema-order-web/pull/43#pullrequestreview-6480603221) về assertion QR, mã 4-4 và clipboard. Còn xác minh UI và email thật theo từng chủ vé.
- `node scripts/demo-compose.mjs check` và `node scripts/cloud-smoke.mjs blueprint` đạt ở mức cấu hình. `node scripts/check-cloud.mjs web` từ chối hai rewrite mẫu. Cần origin thật và runner demo trước khi kiểm tra triển khai. Chưa gọi dịch vụ cloud.

## Phân biệt CI và local trên nền PR #50

- [CI của #50](https://github.com/DucPham-it/cinema-order-web/actions/runs/51325135013) trên `7dd0d03` có 3 job Actions và 2 kiểm tra Vercel đạt. [Coverage API](https://github.com/DucPham-it/cinema-order-web/actions/runs/51325135013/artifacts/17658919206) đạt 2.100/2.478 dòng (84,74%, 47 file). [Playwright mock](https://github.com/DucPham-it/cinema-order-web/actions/runs/51325135013/job/158557967717) đạt 69/69. Cần chạy CI trên SHA phát hành.
- Local dùng Node 22 và Edge. `npm run contracts:check` khớp 3 spec. `npm run contracts:lint` còn 3 cảnh báo URL máy chủ mẫu. `node --test test/n5-compose.test.js test/n5-readiness.test.js test/n5-deployment.test.js` đạt 49/49.
- `node apps/web/node_modules/vitest/vitest.mjs run --root apps/web --maxWorkers=2` đạt 187/187. Playwright mock với `--retries=0` đạt 69/69. Đã quét báo cáo mock và bundle bằng `scripts/check-artifacts.py`. `npm --prefix apps/web run build` và `node scripts/check-secrets.mjs` đạt. Chunk reports 423,65 kB (gzip 123,18 kB). N1 đo hiệu năng web trên build bàn giao.
- Chạy [bốn nhóm Compose](../../tests/e2e/README.md#running-all-compose-suites) trên bốn stack mới. Tóm tắt của lượt cũ đã được thay bằng kết quả PR #53 ở đầu trang. Mỗi bản tóm tắt ghi UUID chung của lượt chạy, SHA nền, thời gian và kết quả từng nhóm. Runner kiểm tra Mailpit cho cả hai nhóm Auth và yêu cầu ID Playwright duy nhất. Lệnh `summary` chỉ nhận đủ bốn nhóm cùng UUID, SHA và trạng thái Git. Với `dirty: true`, kết quả chỉ dùng để kiểm tra local, cần chạy lại trên bản phát hành sạch. Lần đầu gộp Auth bị 429 khi Staff đăng nhập sau Customer. Tách stack giữ nguyên giới hạn 10 lần đăng nhập/IP/15 phút của Core.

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

<a id="n5-handoff-2712"></a>
## W3-N5 · Bàn giao thử ngày 27/12/2026

<a id="n5-community-90"></a>
### AC22 · Nâng cấp Compose và kiểm tra Swagger local sau #90

[Main 75eb130](https://github.com/DucPham-it/cinema-order-web/commit/75eb130344649444cfd50751c79bfe9069243838) đã nhận [#90](https://github.com/DucPham-it/cinema-order-web/pull/90). Trên clone sạch, bộ sandbox gốc đạt 26/26 ở từng lượt tạo mới, khởi động lại và nâng cấp từ `a105c02`. Chạy lại trên DB nâng cấp với [bộ kiểm thử N5](../../test/n5-sandbox.test.js) đạt 31/31 local, gồm ba ca mới về bảo mật, tham số cấp đường dẫn và mô tả. CI bên dưới chạy bản gốc.

- **DB local.** Cùng cụm PostgreSQL, 8 migration tăng lên 9, có đúng một `009_community_posts.sql`. Các trường ổn định của 7 tài khoản và 5 phim khớp bản trước. Có đủ `posts`, `post_comments` và `post_reactions` trong `cinema_core`. Chưa kiểm tra migration 009 trên Supabase.
- **OpenAPI.** So với `a105c02`, 83 operation Core cũ giữ nguyên. Swagger đang chạy khớp 95 cặp phương thức và đường dẫn. Đối chiếu 12 operation Community với [registry](../../contracts/openapi.core.json), gồm tham số ở cấp đường dẫn và operation, định nghĩa bảo mật được tham chiếu và schema. Cho phép thay đổi lời mô tả trong `summary` và `description`. Kiểm tra hợp đồng này không xác nhận hành vi nghiệp vụ của cả 12 API.
- **Tái hiện nâng cấp.** Dùng clone thử riêng và điều kiện an toàn ở mục bên dưới. Bật bốn cờ sandbox như trong ví dụ PowerShell. Tại `a105c02`, chạy `docker compose up -d --build --wait`, đặt `N5_SAVE_SNAPSHOT` tới file tạm chưa tồn tại rồi chạy `node --test test/n5-sandbox.test.js`. Chỉ tiếp tục nếu đạt. Chạy `docker compose down` giữ volume, bỏ biến lưu và chuyển sang bản có kiểm thử mới trên nền `75eb130`. Dùng lại cùng project, chạy lại lệnh khởi động trên, đặt `N5_UPGRADE_FROM_V8` tới file vừa lưu rồi chạy lại bộ test. Để trống `N5_COMPARE_SNAPSHOT` vì chế độ khởi động lại yêu cầu cùng danh sách migration. Khôi phục biến môi trường sau thử nghiệm.

### Clone sạch và khởi động lại

Clone mới từ GitHub tại [f67a68c](https://github.com/DucPham-it/cinema-order-web/commit/f67a68c758052c19cbad06d139cdedc0e29ca3e9), Windows, Node 24.21.0, Docker Compose 5.5.1. Sau khi [#95](https://github.com/DucPham-it/cinema-order-web/pull/95) được merge, cập nhật clone bằng `git pull --ff-only origin main` đến [f0da1b6](https://github.com/DucPham-it/cinema-order-web/commit/f0da1b64bf7a1e8e11f5c9ff8f0d9f45a0764f0b) và chạy lại từ volume mới. Git sạch trước và sau. Dùng project mặc định `cinema-sandbox` sau khi kiểm tra cổng, container, network và volume. Từ thư mục gốc, chạy `npm ci` rồi `npx playwright install chromium` nếu máy chưa có Chromium của Playwright. Cần Python 3 với lệnh `python`.

Chỉ chạy trên project mới theo [README](../../README.md#chạy-toàn-bộ-ứng-dụng-trên-máy-cá-nhân). Kiểm tra đúng Docker context local, không dùng `COMPOSE_FILE` hay `COMPOSE_PROJECT_NAME` của phiên khác. Sao chép cả khối vào PowerShell. Lượt hai hạ stack của lượt đầu nhưng giữ volume để so sánh dữ liệu. Khi kết thúc hoặc gặp lỗi, khối lệnh khôi phục bảy biến môi trường (bốn cờ sandbox cùng `N5_SAVE_SNAPSHOT`, `N5_COMPARE_SNAPSHOT` và `N5_UPGRADE_FROM_V8`) và xóa tệp đối chiếu tạm. Stack được giữ lại để kiểm tra. Sau khi xác nhận đúng project của mình, chạy `docker compose -f compose.yaml down` để dừng.

```powershell
& {
  $ErrorActionPreference = "Stop"
  $flags = "N5_SANDBOX_LIVE", "N5_SANDBOX_CONTRACT", "N5_SANDBOX_BROWSER", "N5_SANDBOX_DB"
  $saved = @{}
  foreach ($key in ($flags + @("N5_SAVE_SNAPSHOT", "N5_COMPARE_SNAPSHOT", "N5_UPGRADE_FROM_V8"))) {
    $saved[$key] = [Environment]::GetEnvironmentVariable($key)
  }
  $snapshot = Join-Path $env:TEMP ([guid]::NewGuid().ToString())
  try {
    foreach ($key in $flags) { [Environment]::SetEnvironmentVariable($key, "1") }
    $env:N5_UPGRADE_FROM_V8 = $null
    $env:N5_SAVE_SNAPSHOT = $snapshot
    $env:N5_COMPARE_SNAPSHOT = $null
    foreach ($round in 1, 2) {
      if ($round -eq 2) {
        docker compose -f compose.yaml down
        if ($LASTEXITCODE) { throw "Không hạ được stack" }
        $env:N5_SAVE_SNAPSHOT = $null
        $env:N5_COMPARE_SNAPSHOT = $snapshot
      }
      docker compose up -d --build --wait
      if ($LASTEXITCODE) { throw "Không khởi động được stack" }
      docker compose -f compose.yaml ps -a
      if ($LASTEXITCODE) { throw "Không đọc được trạng thái stack" }
      python -X utf8 scripts/check-artifacts.py --run node --test test/n5-sandbox.test.js
      if ($LASTEXITCODE) { throw "Kiểm tra sandbox thất bại ở lượt $round" }
    }
  } finally {
    foreach ($key in $saved.Keys) {
      if ($null -eq $saved[$key]) {
        Remove-Item -LiteralPath "Env:$key" -ErrorAction SilentlyContinue
      } else {
        [Environment]::SetEnvironmentVariable($key, $saved[$key])
      }
    }
    if (Test-Path -LiteralPath $snapshot -PathType Leaf) { Remove-Item -LiteralPath $snapshot }
  }
}
```

Kết quả dưới đây giống nhau trên cả hai SHA, mỗi SHA dùng một bộ volume riêng.

| Trích kết quả | Lần đầu | Dựng lại |
|---|---|---|
| web, api, payment, notification, db, mailpit | 6 healthy | 6 healthy |
| guard, keys, initialize | 3 exit 0 | 3 exit 0 |
| Test sandbox, gồm HTTP, Swagger và phiên trình duyệt | 26 đạt, 0 lỗi, 0 bỏ qua | 26 đạt, 0 lỗi, 0 bỏ qua |
| Cụm PostgreSQL và dữ liệu mẫu | 8 migration, 7 tài khoản, 5 phim | Mã đối chiếu khớp |

Chạy lại khối PowerShell trên clone tại `f0da1b6` đạt 26/26 ở cả hai lượt. Kiểm tra riêng khối lệnh hiện tại trên PowerShell 7.7 với Docker và lệnh chạy test được mô phỏng. Cả 7/7 biến trở về trạng thái ban đầu khi thành công và khi lượt hai báo lỗi. Đã dọn project thử sau khi kiểm tra quyền sở hữu. So sánh chỉ bao phủ định danh cụm, migration và trường seed ổn định trong [test sandbox](../../test/n5-sandbox.test.js).

### Tích hợp tách biệt

Ghép [#94 tại 1d660ac](https://github.com/DucPham-it/cinema-order-web/pull/94) với [#95 tại cd3e53a](https://github.com/DucPham-it/cinema-order-web/pull/95) ở thư mục tạm. Cây Git `a11fb478c3bcc7e5d5de881dd43b5e35bc188e6b` không có xung đột. Ghép thử #94 với main sau merge #95 cho đúng cây Git này.

- Production preview với HTTP mô phỏng đạt 137/137, Chromium, hai worker, không retry. Dùng `npx playwright test --config playwright.n5-preview.config.js --retries=0 --workers=2` với `CI=true`. Bao gồm chuyển VI/EN, định dạng báo cáo và kiểm tra bố cục tại 360, 768, 1280 px.
- Trên bản ghép, chạy [Compose acceptance](https://github.com/DucPham-it/cinema-order-web/blob/1d660ace28540db19a8a164f776fd14dcd263df4/tests/e2e/README.md#n5-compose-acceptance) với `N5_CATALOG_UI=1`, DB, browser, contract và axe. Hai bộ Node đạt 47/47. Runner riêng với Core thật ở ngôn ngữ mặc định đạt 27 lượt tải lại/focus/axe, 18 báo cáo theo ngày, rạp, phim và 3 lượt SSR. Đạt 6 ca bàn phím, 5 phản hồi 422, một 429 và đăng xuất. Không suy rộng kết quả VI/EN mô phỏng sang Core thật.

<a id="n5-handoff-cloud"></a>
### Cloud

Kiểm tra [URL công khai](../../README.md#truy-cập-bản-demo) bằng `node scripts/cloud-smoke.mjs` lần lượt với `blueprint`, `origins`, `http` và `node scripts/check-cloud.mjs web`. Cài cả hai lockfile để có jsdom đọc Swagger. Các mốc dưới đây dùng UTC+7.

- Một lượt gọi trực tiếp ngày 27/12 ghi nhận Notification health trả 502. Lần sau health trả 200 nhưng clone thiếu jsdom nên chưa kiểm tra hết Swagger.
- Hai lượt đầy đủ bắt đầu lúc 17:02:34 và 17:04:04 đạt 16/16 HTTP 200. Ba health báo đúng service và DB ready. Core và Payment trả Swagger UI, ba tài nguyên JavaScript và OpenAPI JSON. SPA, proxy phim và HTML chia sẻ có Open Graph đều đạt.
- GitHub ghi nhận ba triển khai Render ở `cdb96b7` trên `feat/supabase-integration` (ID Core `8863358478`, Payment `8863358486`, Notification `8863358521`). Chưa xác định SHA thực tế tại URL hay nguyên nhân 502. Không thay đổi cloud. Còn xác nhận cấu hình riêng, quyền DB của tiến trình, webhook, email và tài khoản demo. Repo công khai, cần thử quyền tải artifact của người chấm.

<a id="n5-handoff-ci"></a>
### CI và coverage

Mỗi SHA đạt 5/5 job GitHub Actions. Theo `coverage-summary.json`, bản `75eb130` đạt 2.726/3.076 dòng trên 54 file (88,62%). Năm bản trước đều đạt 2.398/2.693 dòng trên 49 file (89,04%). Ngưỡng là 60%. Liên kết dẫn tới job và artifact của từng SHA nguồn.

| Bản và run | Job | Artifact |
|---|---|---|
| [main 75eb130](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093598939) | [Build và drift](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093598939/job/161077883778) · [Audit](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093598939/job/161077883480) · [Compose](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093598939/job/161077883750) · [DB](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093598939/job/161077883693) · [Mock 187](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093598939/job/161077883824) | [Coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093598939/artifacts/17969473131) · [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093598939/artifacts/17970180629) · [API perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093598939/artifacts/17970415035) |
| [main a105c02](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093196334) | [Build và drift](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093196334/job/161076565684) · [Audit](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093196334/job/161076565752) · [Compose](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093196334/job/161076565762) · [DB](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093196334/job/161076565432) · [Mock 184](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093196334/job/161076565784) | [Coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093196334/artifacts/17969851609) · [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093196334/artifacts/17970195482) · [API perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/52093196334/artifacts/17969582859) |
| [main f0da1b6](https://github.com/DucPham-it/cinema-order-web/actions/runs/52092115550) | [Build và drift](https://github.com/DucPham-it/cinema-order-web/actions/runs/52092115550/job/161073095263) · [Audit](https://github.com/DucPham-it/cinema-order-web/actions/runs/52092115550/job/161073094644) · [Compose](https://github.com/DucPham-it/cinema-order-web/actions/runs/52092115550/job/161073094816) · [DB](https://github.com/DucPham-it/cinema-order-web/actions/runs/52092115550/job/161073094702) · [Mock 184](https://github.com/DucPham-it/cinema-order-web/actions/runs/52092115550/job/161073094828) | [Coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/52092115550/artifacts/17969580725) · [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/52092115550/artifacts/17969221984) · [API perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/52092115550/artifacts/17968798200) |
| [main f67a68c](https://github.com/DucPham-it/cinema-order-web/actions/runs/52088174259) | [Build và drift](https://github.com/DucPham-it/cinema-order-web/actions/runs/52088174259/job/161060436197) · [Audit](https://github.com/DucPham-it/cinema-order-web/actions/runs/52088174259/job/161060436506) · [Compose](https://github.com/DucPham-it/cinema-order-web/actions/runs/52088174259/job/161060436528) · [DB](https://github.com/DucPham-it/cinema-order-web/actions/runs/52088174259/job/161060436476) · [Mock 180](https://github.com/DucPham-it/cinema-order-web/actions/runs/52088174259/job/161060436582) | [Coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/52088174259/artifacts/17967725950) · [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/52088174259/artifacts/17967312645) · [API perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/52088174259/artifacts/17967541481) |
| [#94 1d660ac](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089189743) | [Build và drift](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089189743/job/161063669709) · [Audit](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089189743/job/161063669644) · [Compose](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089189743/job/161063669696) · [DB](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089189743/job/161063669421) · [Mock 180](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089189743/job/161063669659) | [Coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089189743/artifacts/17967614335) · [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089189743/artifacts/17968155881) · [API perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089189743/artifacts/17967639244) |
| [#95 cd3e53a](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089764452) | [Build và drift](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089764452/job/161065539850) · [Audit](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089764452/job/161065540215) · [Compose](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089764452/job/161065540064) · [DB](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089764452/job/161065540079) · [Mock 184](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089764452/job/161065540099) | [Coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089764452/artifacts/17968282588) · [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089764452/artifacts/17967962364) · [API perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/52089764452/artifacts/17968147355) |

Sau khi #94 được merge, [main a105c02](https://github.com/DucPham-it/cinema-order-web/commit/a105c02f2f91e28d096c6acee372b42f1a20c4a5) có cùng cây Git với bản ghép thử. CI trong bảng kiểm tra các SHA nguồn và main, chưa gồm tài liệu và kiểm thử local của nhánh bàn giao. Khi chốt SHA phát hành, N5 đối chiếu lại CI, artifact, sơ đồ, báo cáo REP-01–07, kết quả hiệu năng web của N1 và số đo API trước/sau của N2. Chờ xác nhận reviewer trước khi chốt AC24. [Review chéo N5](https://github.com/DucPham-it/cinema-order-web/blob/1d660ace28540db19a8a164f776fd14dcd263df4/docs/evidence/release.md#n5-review-2712) nằm trên #94. #94 và #95 do N5 tạo, không tính vào review chéo của N5.

<a id="n5-handoff-e2e"></a>
### Năm luồng theo mục 2.2

Đối chiếu [bảng AC của nhóm](../notes/ac-evidence.md) và kết quả do chủ sở hữu bàn giao, không chạy lại nghiệp vụ của từng thành viên. Các nhóm dùng chung báo cáo chỉ được tính một lần.

| Luồng | Minh chứng hiện có | Còn cần xác nhận trên bản chốt |
|---|---|---|
| Thiết lập hệ thống | N2 AC11, [Admin](../../tests/e2e-compose/n2-admin.spec.js) tạo dữ liệu rạp, phòng, ghế, phim, giá, combo và suất nháp. [Nhóm Operations](w3-n2-operations.json) đạt 2/2 trên nền d6d9b1d có thay đổi local. | Spec dùng `genreIds: []`. Cần minh chứng tạo thể loại và hoàn thành lịch chiếu trên bản phát hành. |
| Đăng ký | N1 AC13, [Auth Customer](../../tests/e2e-compose/auth-customer.spec.js) tại 37d3e67 đạt 1/1, đăng ký, Mailpit, xác thực, đăng nhập. | Nối bước xem lịch sử sau đăng nhập với minh chứng N4 trên cùng phiên. |
| Đặt vé Customer | N4 AC13, [Booking](w3-n4.md#hồi-quy-n4-ngày-21122026) đạt 10/10 cho cả nhóm, gồm 6 ca N4. Có thanh toán, lịch sử, QR và từ chối sai chủ. | Chứng minh liên tục từ tìm suất, chọn ghế và combo tới nhận vé. |
| Đặt vé Guest | N4 AC11, [cùng bộ Booking](../../tests/e2e-compose/booking-flow.spec.js) có thanh toán, tra cứu mã, QR và hủy sau 202. | Đối chiếu bước tìm suất, chọn combo và thông tin khách trước thanh toán. |
| Vận hành suất | N2 AC12, [soát vé](../../tests/e2e-compose/n2-operations.spec.js) trong cùng nhóm Operations. Kiểm tra phạm vi rạp và 404/201/409. Xem riêng lượt 422/429 ngày 26/12 dưới bảng. | Cần chuỗi Manager tạo và mở bán, đặt vé, Staff soát vé, chuyển `started` rồi `completed` trên cùng suất. |

<a id="n5-handoff-staff"></a>
#### Tài khoản nhân viên và soát vé

- **W3-N5-AC05 và AC09.** N1 báo cáo [W3-N1-AC14 tại 6c6936a](https://github.com/DucPham-it/cinema-order-web/blob/6c6936aac17371cfe50ed3f8834b7647b22f3b2d/tests/e2e-compose/auth-staff.spec.js) đạt 2/2 trên Compose local. Admin tạo Staff và Manager bằng mật khẩu ban đầu. Người dùng đăng nhập trực tiếp, làm mới phiên và giữ đúng vai trò, phạm vi rạp. Ca thứ hai kiểm tra Staff đổi mật khẩu, Admin đặt lại mật khẩu, thu hồi phiên cũ và khóa tài khoản. Đây là minh chứng bổ sung cho khâu thiết lập, không tính thành luồng thứ sáu.
- **W3-N5-AC11, ngày 25/12.** [Báo cáo Operations](w3-n2-operations.json) ghi 2/2 ca đạt trên nền `d6d9b1d` có thay đổi local. Đây là tổng của cả nhóm Admin và Operations. Tệp chỉ ghi số ca, không liệt kê từng mã HTTP.
- **W3-N5-AC11, ngày 26/12.** N2 bổ sung [kịch bản tại eddda44](https://github.com/DucPham-it/cinema-order-web/blob/eddda44a9746b24b21fb28c4977ab0455d2c7fc2/tests/e2e-compose/n2-operations.spec.js) và [ghi nhận tại W3-N2-AC12](https://github.com/DucPham-it/cinema-order-web/commit/eddda44a9746b24b21fb28c4977ab0455d2c7fc2). Staff02 nhận 422 qua HTTP, sau đó form hiển thị 429 từ Core và giữ mã đã nhập. JSON ngày 25/12 không chứng minh lượt này. Cần báo cáo gắn với SHA phát hành để xác nhận lại.

Các khoảng trống trên mô tả giới hạn minh chứng. Chưa đủ căn cứ xác nhận 5/5 luồng trên cùng SHA.
