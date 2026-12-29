# Catalog pagination trên PostgreSQL

Baseline là `3363b3d` từ `main`, đã bao gồm PR #114. Thay đổi này chỉ áp dụng cho 12 nơi gọi `paginate()`.

| Nhóm endpoint | SQL trước | SQL sau |
| --- | ---: | ---: |
| Public Movies, Genres, Cinemas, Showtimes | 2 | 1 |
| Public Combos của rạp đang hoạt động | 3 | 1 |
| Public Combos của rạp không hoạt động hoặc không tồn tại | 1 | 1 |
| Admin Cinemas, Auditoriums, Seats, Genres, Movies, Price Rules, Combos | 2 | 1 |

Một statement dùng subquery `COUNT(*)` làm phía trái của `LEFT JOIN` và subquery `ORDER BY … LIMIT … OFFSET …` làm phía phải. Count luôn có một hàng cho một scope hợp lệ, kể cả khi trang không có dữ liệu. Điều kiện rạp hoạt động cho public Combos dùng `HAVING EXISTS` trên phần count để giữ nguyên 404. `ORDER BY` ngoài cùng dùng các alias đã chiếu để bảo đảm thứ tự trả về, kể cả tie-break bằng ID. Các cột vẫn đi qua PostgreSQL driver với kiểu dữ liệu cũ, các giá trị lọc và giới hạn trang vẫn dùng Knex bindings.

## Median và P95

Mỗi ô là median / P95, tính bằng ms. RTT là độ trễ **bổ sung** cho kết nối database.

| RTT | Request | Trước | Sau |
| ---: | --- | ---: | ---: |
| 0 ms | Movies | 6,34 / 8,38 | 4,55 / 6,06 |
| 0 ms | Movies vượt trang cuối | 4,74 / 10,96 | 3,23 / 7,39 |
| 0 ms | Genres | 4,15 / 5,56 | 2,90 / 4,25 |
| 0 ms | Showtimes kết hợp bộ lọc | 4,97 / 7,33 | 3,57 / 5,36 |
| 0 ms | Public Combos | 5,77 / 9,58 | 3,34 / 4,52 |
| 20 ms | Movies | 46,64 / 49,25 | 24,11 / 27,27 |
| 20 ms | Movies vượt trang cuối | 46,05 / 47,87 | 23,97 / 24,64 |
| 20 ms | Genres | 46,08 / 47,82 | 23,86 / 24,92 |
| 20 ms | Showtimes kết hợp bộ lọc | 47,28 / 52,80 | 24,59 / 28,30 |
| 20 ms | Public Combos | 68,37 / 72,03 | 23,78 / 25,16 |
| 60 ms | Movies | 128,11 / 131,14 | 64,63 / 66,07 |
| 60 ms | Movies vượt trang cuối | 128,39 / 147,31 | 65,59 / 70,58 |
| 60 ms | Genres | 127,47 / 165,99 | 64,56 / 76,76 |
| 60 ms | Showtimes kết hợp bộ lọc | 128,53 / 138,56 | 65,49 / 78,04 |
| 60 ms | Public Combos | 191,08 / 195,59 | 65,00 / 67,32 |

## Execution plan

`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` chạy lại SQL và bindings được thu từ request thực. Các con số dưới đây là tổng execution time của các statement cũ và execution time của statement mới. Mỗi plan là một lần đo trong cache đã làm nóng, tách khỏi phân phối HTTP phía trên.

| Request | PostgreSQL execution trước → sau | Shared hit blocks trước → sau |
| --- | ---: | ---: |
| Movies | 0,184 → 0,128 ms | 8 → 2 |
| Movies vượt trang cuối | 0,116 → 0,114 ms | 2 → 2 |
| Genres | 0,057 → 0,043 ms | 2 → 2 |
| Showtimes kết hợp bộ lọc | 0,096 → 0,108 ms | 19 → 16 |
| Public Combos | 0,113 → 0,076 ms | 3 → 3 |

Planner vẫn thực thi nhánh aggregate và nhánh lấy trang riêng. Trên fixture nhỏ, các bảng dùng chủ yếu sequential scan, kết quả trang dùng `Limit` và `Sort`, rồi ghép với count bằng `Nested Loop Left Join`. Query Showtimes mới thêm một lượt sort trên kết quả trang để giữ thứ tự ở query ngoài. Combos kiểm tra rạp bằng init plan trong cùng statement. Khi vượt trang, nhánh `Limit` trả 0 hàng nhưng nhánh count vẫn trả tổng số. CTE materialized trên toàn bộ dữ liệu lọc có thể tăng chi phí lưu kết quả trung gian, còn `COUNT(*) OVER ()` đơn thuần sẽ mất total khi trang rỗng. Thiết kế hai nhánh cho phép PostgreSQL chọn kế hoạch riêng cho count và page. [Tài liệu CTE](https://www.postgresql.org/docs/current/queries-with.html), [tài liệu EXPLAIN PostgreSQL 17](https://www.postgresql.org/docs/17/using-explain.html).

## Cách đo và giới hạn

- PostgreSQL 17.7 trong Docker Desktop, Node.js 24.22.0. Nạp fixture Week 3 cùng `database/perf-fixture/seed.sql` vào database benchmark riêng rồi chạy `ANALYZE`. Snapshot có 35 phim, 5 thể loại, 7 rạp, 7 phòng, 125 suất, 11 combo và 7.206 ghế theo suất.
- Hai HTTP server loopback dùng cùng Catalog Router. Bản trước nạp repository từ Git, bản sau nạp repository hiện tại. Cả hai dùng cùng database, pool một connection mỗi phiên bản và không sửa dữ liệu trong khi đo. Runner kiểm tra response trước/sau bằng deep equality, đồng thời đếm các sự kiện SQL đã thực thi cho từng mẫu.
- Có 8 lượt làm nóng và 45 mẫu cho mỗi biến thể, endpoint và mức RTT. Luân phiên thứ tự trước/sau giữa các mẫu, chạy tuần tự. Percentile dùng nearest rank. Toxiproxy 2.13.0 thêm nửa RTT theo mỗi hướng, không jitter. Median của `SELECT 1` có binding qua proxy là 2,19 / 22,83 / 62,42 ms tương ứng với 0 / 20 / 60 ms bổ sung.
- Chạy lại bằng `node scripts/perf/catalog-pagination.mjs 3363b3d <thư-mục-mới>` với `CATALOG_BENCH_DATABASE_URL` trỏ tới PostgreSQL loopback, tên database kết thúc bằng `_bench_test`. Để mô phỏng RTT, thêm `CATALOG_BENCH_TOXIPROXY=true`. Toxiproxy control API chạy ở loopback port 18474, forward port 15432 của container được publish ra host, upstream trỏ tới `cinema-catalog-pagination-db:5432`. Runner yêu cầu thư mục kết quả mới để bảo toàn số liệu cũ.
- Các số đo là latency HTTP cục bộ, chưa bao gồm TLS, pooler, tải đồng thời hoặc đường mạng Render–Supabase. Query vẫn phải đếm toàn bộ tập phù hợp và đi qua OFFSET. Execution plan của fixture không đại diện cho bảng production lớn. Không có thay đổi index hay schema.

## Kiểm thử

- 963 test regression đã qua, gồm 86 Node.js tests và 877 Vitest tests trên 51 file. Các PostgreSQL suites chạy với database test đã migrate và seed. File thử nghiệm chưa được theo dõi từ lượt đo cũ được giữ riêng.
- Năm test PostgreSQL/HTTP mới bao phủ đủ 12 caller, trang rỗng và vượt trang, bộ lọc kết hợp có binding, thứ tự tie-break, timestamp, UUID array, tiền kiểu number và 404 của Combos. Các test kiểm tra đúng một SQL statement đã thực thi trên từng request Catalog.
- OpenAPI check, generate và lint đều qua. Cả ba spec giữ nguyên nội dung. Redocly báo ba cảnh báo có sẵn về URL mock localhost.
- Contract mock smoke qua 807 ví dụ, Secret Hygiene và scan artifact benchmark đều qua.

Kết quả từng mẫu nằm trong [benchmark.json](benchmark.json). Kế hoạch đầy đủ nằm trong [explain-analyze.json](explain-analyze.json).
