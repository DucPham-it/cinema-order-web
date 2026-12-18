# Tuần 3 · Final cục bộ API seats

Đo tại 2026-12-15T02:21:41.039Z trên PostgreSQL 17.12 cô lập và Node v26.15.0. Script dùng fixture phiên bản 2 với 2 rạp, 2 phòng, 30 phim, 120 suất và 7.200 dòng kho ghế. Cả hai lượt đo dùng cùng manifest và HTTP router Catalog trên loopback.

Mỗi endpoint có 3 lần cold với Express server và pool mới, sau đó 5 warm-up và 30 lượt warm. Cache hệ điều hành và PostgreSQL được giữ lại.

| Lượt đo | Median warm (ms) | p95 warm (ms) | Median cold (ms) | p95 cold (ms) |
|---|---:|---:|---:|---:|
| Baseline | 4.309 | 7.610 | 17.811 | 19.134 |
| Final cục bộ | 6.332 | 9.044 | 28.068 | 33.845 |

p95 warm nằm dưới ngưỡng 100 ms. Mỗi request dùng 2 truy vấn SQL. EXPLAIN ANALYZE ghi thời gian thực thi của từng truy vấn là 0.054 ms và 0.336 ms.

Mốc đo trên nhánh Tuần 3 với cùng fixture. N5 sẽ dùng kết quả này để đối chiếu khi chạy bản tích hợp phát hành.

[Raw samples và EXPLAIN ANALYZE](t3-final-local-api-raw.json)
