# Phim và lịch chiếu

`HomePage`, `MoviePage`, `BookPage`, `SchedulePage` và `CinemasPage` phục vụ `/`, `/movies/:movieId`, `/book`, `/book/:movieId`, `/schedule` và `/cinema`.

## API và trạng thái

Loader và TanStack Query đọc `/movies`, `/movies/suggestions`, `/genres`, `/cinemas` và `/showtimes`. Bộ lọc lịch chiếu đưa vào URL.

## Kiểm thử

`npm --prefix apps/web run test -- src/features/catalog`
