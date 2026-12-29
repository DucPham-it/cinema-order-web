# Tối ưu ảnh trang chủ trên PR #111

Baseline cục bộ dùng production build của `c033f8a`. Hai bản sau dùng cùng mã frontend tại `f77a263`, một bản với bộ tối ưu Vercel tắt và một bản bật. Bảng dùng trung vị của ba lượt cold-browser cho mỗi cấu hình desktop và mobile. Dung lượng tính theo byte thập phân.

| Chỉ số | Production trước | Baseline cục bộ | Sau, ảnh gốc | Sau, WebP cục bộ |
| --- | ---: | ---: | ---: | ---: |
| Lighthouse Desktop | 89 | 87 | 97 | 98 |
| LCP Desktop | 2,09 s | 2,14 s | 1,11 s | 1,01 s |
| Ảnh Desktop | 3,65 MB | 3,65 MB | 0,88 MB | 0,18 MB |
| Lighthouse Mobile | 75 | 70 | 70 | 71 |
| LCP Mobile | 5,83 s | 5,17 s | 5,41 s | 5,11 s |
| Ảnh Mobile | — | 0,88 MB | 0,78 MB | 0,11 MB |
| Initial JS + CSS gzip, VI | — | 185.019 B | 185.777 B | 185.887 B |
| Initial JS + CSS gzip, EN | — | 199.032 B | 199.790 B | 199.900 B |

Trong lab, lịch tải mới giảm 75,8% dung lượng ảnh desktop khi dùng URL gốc. Bản WebP giảm 95,1% trên desktop và 87,8% trên mobile so với baseline cục bộ. Bundle ban đầu lớn nhất là 199.900 B gzip trên EN, thấp hơn giới hạn 250.000 B.

Lighthouse ghi nhận độ trễ từ TTFB đến lúc yêu cầu ảnh LCP trên mobile giảm từ 296 ms xuống 236 ms với ảnh gốc và 228 ms với WebP trong trace cục bộ. Bảng LCP dùng chỉ số mô phỏng do Lighthouse chấm điểm. Trace cục bộ và tỷ lệ khoảng 65% trong báo cáo production dùng điều kiện mạng khác nhau. LCP mobile với ảnh gốc tăng 233 ms trong lab. Bản WebP giảm 65 ms so với baseline và vẫn ở khoảng 5,1 s.

## Phương pháp và dữ liệu

- Lighthouse 12.8.2, Chromium Headless 159, Node.js 24.22.0, Windows, cấu hình desktop và mobile mặc định của Lighthouse với simulated throttling. Tắt tải Google Fonts để giữ điều kiện mạng như nhau. Các lượt đo đầu của baseline trùng thời gian chạy phần cuối bộ frontend tests, nên chênh lệch nhỏ về thời gian cần được diễn giải thận trọng.
- Cùng snapshot Catalog công khai gồm 20 phim và 18 URL poster duy nhất, kèm snapshot thể loại. Máy chủ loopback phục vụ build Vite, snapshot API với độ trễ cố định 100 ms cho `/api/v1/movies` và bản sao các poster. Dung lượng ảnh là tổng `transferSize` trong audit `network-requests`.
- Ở lượt WebP, máy chủ loopback phục vụ các bản resize sẵn theo đúng width/quality mà frontend yêu cầu qua `/_vercel/image`. Lab dùng Chromium để mã hóa WebP chất lượng 0,75. Kết quả không bao gồm cache miss, thời gian chuyển đổi hoặc độ trễ CDN của Vercel.
- Phép đo bundle dùng Chromium với context mới cho VI và EN. Đối chiếu nội dung từng response JS/CSS thực tế với file trong `dist`, khử trùng lặp URL và cộng số byte sau `gzipSync`. Chunk trang chủ vẫn được tải động.
- Dữ liệu từng lượt và danh sách asset nằm trong các file JSON cùng thư mục. Mốc production trước lấy từ báo cáo hiện có và cột baseline cục bộ là mốc đối chiếu cho phần trăm thay đổi trong lab.

## Kiểm thử

- `npm --prefix apps/web run test` đạt 350 tests trong 18 files. Năm test mới kiểm tra preload sớm, thứ tự và ưu tiên tải ảnh banner, lazy loading, fallback và allowlist.
- `npm --prefix apps/web run build` thành công với cả hai giá trị của biến tối ưu ảnh. Build mặc định sau khi đồng bộ #113 có cùng entry và chunk hashes với bản đã đo.
- `node --test test/n5-cloud-origins.test.js` đạt 5/5 sau khi đồng bộ #113.
- `npm run test:e2e -- tests/e2e/n5-catalog.spec.js --workers=2 --reporter=list --output=perf-results/poster-catalog-e2e-final` đạt 24/24. Có kiểm tra trang chủ vẫn yêu cầu poster trong lúc chunk trang chủ bị chặn, cùng các luồng lọc, tìm kiếm, bàn phím, chuyển ngôn ngữ và điều hướng hiện có.

## Vercel Preview và kích hoạt tối ưu

Vercel đã build Preview của PR #111. URL Preview công khai trả HTTP 302 đến trang đăng nhập của Vercel, nên chưa đo được số liệu sau thay đổi trên hạ tầng thật hoặc xác nhận response WebP của Vercel. Production chưa được triển khai lại.

`apps/web/vercel-config.mjs` giữ các rewrite từ #113, dùng `CORE_API_ORIGIN` cho `/api/v1` và `/share`. Image Optimization giới hạn HTTPS ở thư mục poster Cinestar, dùng bốn kích thước 256, 384, 640 và 960 px, một mức chất lượng 75 và định dạng WebP. Các URL ngoài allowlist, chẳng hạn Wikimedia, dùng ảnh gốc. Nếu request tối ưu lỗi thì tải ảnh gốc, rồi hiển thị placeholder khi ảnh gốc cũng lỗi.

Chỉ đặt `VITE_VERCEL_IMAGE_OPTIMIZATION=true` ở phạm vi **Preview** sau khi xác nhận dự án dùng hạn mức miễn phí phù hợp. Biến Vite được đọc lúc build. Khi đã có quyền truy cập Preview, có thể xác minh `/_vercel/image` trả WebP cho poster Cinestar khi gửi `Accept: image/webp`, rồi đo lại trên Preview. Giữ mặc định tắt nếu dự án có tính phí theo mức sử dụng. Vercel Hobby trả lỗi tối ưu khi vượt hạn mức và frontend sẽ dùng URL gốc. [Cấu hình ảnh Vercel](https://vercel.com/docs/project-configuration/vercel-json#images), [hạn mức và giá](https://vercel.com/docs/image-optimization/limits-and-pricing).
