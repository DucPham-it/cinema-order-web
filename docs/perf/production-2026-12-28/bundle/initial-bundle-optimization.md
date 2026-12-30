# Tối ưu initial frontend bundle

Production build chạy qua Vite preview với Mock Core đạt ngân sách JS/CSS của W3-N1-AC21 và QA-06 ở cả hai ngôn ngữ. Lần mở trang chủ tải 185.929 byte gzip ở VI và 199.942 byte ở EN. Bảng chính dùng các file `observed-network-*.json`, bao gồm stylesheet Google Fonts đã tải trong trình duyệt.

| Tài nguyên tải khi mở `/` | Before (byte gzip) | After VI (byte gzip) | After EN đã lưu (byte gzip) |
| --- | ---: | ---: | ---: |
| JavaScript | 243.501 | 170.450 | 184.463 |
| CSS của ứng dụng | 17.216 | 14.615 | 14.615 |
| Stylesheet Google Fonts | 864 | 864 | 864 |
| **Tổng** | **261.581** | **185.929** | **199.942** |
| Dưới ngưỡng 250.000 byte | Vượt 11.581 | Còn 64.071 | Còn 50.058 |
| Dưới mục tiêu 230.000 byte | Vượt 31.581 | Còn 44.071 | Còn 30.058 |

After giảm 75.652 byte ở VI (28,9%) và 61.639 byte ở EN (23,6%). Before tải cùng các tài nguyên ở VI và EN. Số tổng tính riêng tài nguyên của ứng dụng là 260.717 → 185.065 byte ở VI và 199.078 byte ở EN.

- Google Fonts tải thành công: [Before VI](./before/observed-network-vi.json), [Before EN](./before/observed-network-en.json), [After VI](./after/observed-network-vi.json), [After EN](./after/observed-network-en.json).
- Google Fonts bị chặn (`observed-vi.json` và `observed-en.json`): [Before VI](./before/observed-vi.json), [Before EN](./before/observed-en.json), [After VI](./after/observed-vi.json), [After EN](./after/observed-en.json).
- Lượt Before bị timeout khi chờ heading (`completed: false`) đã được loại khỏi bộ minh chứng nghiệm thu.

## Import graph

- `main.jsx` tải router, providers, stylesheet và i18n. Router tải shell bằng static import và lấy cấu hình Booking từ manifest. Providers cần React Query và Axios để khởi tạo phiên. Route `/` tiếp tục lazy-load danh sách phim. React Hook Form, React Query và mã Quick Book tiếp tục tải khi mở trang chủ vì form hiện ngay trên trang.
- Trước tối ưu, route `/` và `/movies/:movieId` cùng tải `catalog/pages.jsx`. Static import của trang chi tiết kéo theo bình luận cộng đồng, metadata phim, lịch chiếu, timeline đặt vé, CSS cộng đồng (2.601 byte gzip) và Zod qua `PostComposer` (chunk chung 26.337 byte gzip). Sau khi tách route, trình duyệt mới tải các phần này khi mở trang chi tiết. Quick Book tiếp tục tải resolver và schema Zod khi cần validate. Các schema hợp đồng cho Auth, Booking, Admin và Operations đã nằm ngoài graph của trang chủ, nên giữ nguyên chúng.
- Shell dùng trực tiếp lớp outline chung cho các nút logout. `tailwind-merge` và Radix Slot chuyển sang các route dùng `Button` có khả năng ghép hoặc ghi đè class. `Input` vẫn dùng `cn()`.
- Câu tiếng Việt là nội dung mặc định. Từ điển EN (14.013 byte gzip) tải khi chọn EN hoặc khi mở trang với lựa chọn EN đã lưu. Ngôn ngữ, metadata HTML và locale chỉ đổi khi tải xong từ điển. Nếu tải thất bại, ứng dụng dùng ngôn ngữ hiện có và báo lỗi khi người dùng đổi ngôn ngữ.
- Recharts nằm sau chart lazy của báo cáo, QRCode nằm trong luồng hiển thị vé và Google OAuth nằm ở route Auth. Axios vẫn phục vụ Catalog và session. Giảm byte đến từ việc các module rời khỏi graph tải ban đầu, với cấu hình chia chunk mặc định của Vite.

## Cách đo và Lighthouse

Đo trên Node 24.22.0, Vite 7.3.8 và Chromium 159.0.8154.6. Mỗi profile bắt đầu với cache trống, mở `/` không tương tác, chờ danh sách và carousel hiển thị, rồi quan sát thêm 1,5 giây. Đối chiếu body của mỗi JS/CSS nội bộ với file build và tính `gzipSync` một lần trên mỗi URL. Body stylesheet ngoài origin cũng được tính gzip. Font nhị phân, HTML, ảnh và API JSON nằm ngoài ngân sách JS/CSS.

### Đo lại initial bundle sau review

Đo ngày 29/12/2026 lúc 10:38 (UTC+7) trên production build chạy qua Vite preview với Mock Core, dùng phương pháp trên và để trình duyệt tải Google Fonts. Build dùng HEAD `436212e0bdaab285bbf52588686c4a586bbe16b1` của nhánh `improve`. Tại thời điểm đo, working tree có thay đổi chưa commit ở `apps/web/vite.config.js` để chỉ nạp visualizer khi đặt `BUNDLE_STATS_FILE`. Các file chưa theo dõi có sẵn thuộc công việc hiệu năng API. Hai build có và không có báo cáo visualizer cho đầu ra ứng dụng giống nhau từng byte. Phép đo dùng build thường.

| Tài nguyên tải khi mở `/` (byte gzip) | VI | EN đã lưu |
| --- | ---: | ---: |
| JavaScript | 170.506 | 184.519 |
| CSS của ứng dụng | 14.517 | 14.517 |
| Stylesheet Google Fonts | 864 | 984 |
| **Tổng** | **185.887** | **200.020** |
| Còn lại dưới ngưỡng 250.000 byte | 64.113 | 49.980 |

Raw JSON của lượt đo mới ghi thời gian, SHA, trạng thái working tree và kích thước theo từng URL. [VI](./recheck-436212e/observed-network-vi.json) · [EN](./recheck-436212e/observed-network-en.json)

### Benchmark

| Lighthouse 12.8.2 Desktop, 3 lượt cold | Before | After |
| --- | ---: | ---: |
| Performance từng lượt | 95, 97, 97 | 97, 97, 96 |
| **Median Performance** | **97/100** | **97/100** |
| Median FCP | 923 ms | 915 ms |
| Median LCP | 1.043 ms | 1.031 ms |

Benchmark dùng preset Desktop với simulated throttling và chặn Google Fonts ở cả hai bản. Minh chứng Before: [lượt 1](./before/lighthouse-1.json), [lượt 2](./before/lighthouse-2.json), [lượt 3](./before/lighthouse-3.json). Minh chứng After: [lượt 1](./after/lighthouse-1.json), [lượt 2](./after/lighthouse-2.json), [lượt 3](./after/lighthouse-3.json).

Median Desktop 96/100 từ [đợt đo production ngày 28/12](../readme.md#42-kết-quả-điểm-lighthouse) là mốc lịch sử trên Vercel.

## Kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| Vite production build | Thành công. Vite vẫn báo cảnh báo annotation trong Zod. |
| Vitest frontend | 344/344 ca trên 17 file khi chạy riêng. Ba ca chạm timeout ở lần chạy đồng thời với Playwright đều đạt khi chạy lại. |
| Playwright trên Vite dev với Mock Core | 205/205 ca, gồm đăng nhập thường, refresh, logout, tìm kiếm, Booking, Payment, Admin và Operations. |
| Playwright trên production preview với Mock Core | 148/148 ca Catalog, session, responsive, Admin/Operations và acceptance. Thêm 6/6 ca Booking/Payment chạy trên shell production. |
| Playwright Google Login/Registration với SDK giả lập | 24/24 ca trên VI/EN, light/dark và ba viewport. Vitest kiểm tra thêm luồng credential và các tình huống callback cũ. |
| Smoke trên production preview | Chuyển EN/VI, lưu lựa chọn EN và dark qua reload, chuyển lại light và fallback khi request từ điển EN thất bại đều đạt. |

## File thay đổi

- Bootstrap và routing gồm `apps/web/src/main.jsx` và `apps/web/src/app/router.jsx`.
- Catalog gồm `pages.jsx`, `catalog-data.js`, `movie-page.jsx` và `movie-page.test.jsx` trong `apps/web/src/features/catalog/`.
- i18n gồm `i18n.js`, `i18n-en.js`, `i18n.test.jsx` và `auth-language.test.jsx` trong `apps/web/src/lib/`.
- Shared UI gồm `apps/web/src/app/cinema-shell.jsx`, `apps/web/src/components/ui/button-variants.js` và `apps/web/src/components/ui/button.jsx`.
- Test đổi ngôn ngữ gồm `features/admin/users.test.jsx`, `features/auth/forms.test.jsx`, `features/auth/google-login.test.jsx`, `features/checkout/booking-flow.test.jsx` và `features/operations/workspace.test.jsx` dưới `apps/web/src/`.
- `apps/web/vite.config.js` cho phép đặt `BUNDLE_STATS_FILE` để ghi báo cáo phân tích theo từng build. Các thay đổi package, lockfile và cấu hình visualizer đã có trong working tree trước tối ưu. Baseline build đã tạo lại `apps/web/bundle-stats.html` theo cấu hình visualizer hiện có.

## Rủi ro và giới hạn

- Lần mở chi tiết phim và lần chuyển EN đầu tiên có thêm tải chunk. Nếu chunk EN lỗi khi tải, phiên hiện tại vẫn dùng được tiếng Việt. Người dùng đã chọn EN có thể phải tải lại ứng dụng sau khi kết nối hoặc triển khai ổn định.
- Core, thanh toán và Google SDK trong kiểm thử dùng fixture hoặc mock. Docker engine cục bộ không hoạt động, nên chưa xác minh Compose/Core thật, Google OAuth bằng tài khoản thật hay giao dịch production. Kết luận ngân sách áp dụng cho production build đã đo qua preview với Mock Core. Nghiệm thu cuối trên Vercel cần phép đo riêng.

## Phiên bản mã nguồn

- Before base SHA: `c9d5888f97942a55a68cc571225c8b1004bdd903`.
- After implementation SHA: `933109f1af83deea59885b9a032ad21b0a41c98a`.
- Các phép đo được thực hiện trên working tree trước khi commit. SHA trên dùng để đối chiếu phiên bản mã nguồn, không khẳng định phép đo được thực hiện từ clean checkout.
- Raw evidence: [Before](./before/) và [After](./after/).

### Lighthouse Desktop sau tối ưu

- Production build + Mock Core (Lighthouse 12.8.2):
  median 97/100.
- Production build + Core thật trên Render (Lighthouse 13.6.0):
  median 96/100.

Minh chứng:
- [Mock Core](./after/)
- [Real Core](./lighthouse-real-core/)
