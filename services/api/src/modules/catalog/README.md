# Catalog

Đọc phim, thể loại, rạp, combo, suất chiếu và sơ đồ ghế. Quản trị viên quản lý dữ liệu danh mục qua các route Admin.

## Giao diện

Các đường dẫn HTTP dưới `/api/v1`.

`GET /movies`, `/movies/suggestions`, `/movies/:movieId`, `/genres`, `/cinemas`, `/cinemas/:cinemaId/combos`, `/showtimes`, `/showtimes/:showtimeId` và `/showtimes/:showtimeId/seats`. `/admin/` cung cấp CRUD cho phim, thể loại, rạp, phòng, ghế, combo và quy tắc giá.

## Dữ liệu

`movies`, `genres`, `movie_genres`, `cinemas`, `auditoriums`, `seats`, `combos`, `price_rules`, `showtimes` và `showtime_seats`.

## Kiểm thử

Chạy từ thư mục gốc.

```sh
npx vitest run services/api/test/catalog-showtime-regressions.test.js services/api/test/catalog-
```
