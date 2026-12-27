import { randomUUID } from "node:crypto";
import { AppError } from "../../../../../packages/server/http.js";
import { assertCinemaScope } from "../auth/middleware.js";

const ALLOWED_TRANSITIONS = {
  draft: ["on_sale"],
  on_sale: ["started"],
  started: ["completed"],
};

function throwShowtimeConflict(error) {
  if (error.code === "23P01") {
    throw new AppError(409, "SHOWTIME_OVERLAP", "Lịch trùng với suất khác trong phòng (khoản 15 phút dọn)");
  }
  throw error;
}

export function createShowtimesService(repository) {
  function assertWriteActor(actor) {
    if (!actor) throw new AppError(401, "UNAUTHENTICATED", "Yêu cầu xác thực");
    if (actor.role !== "admin" && (actor.role !== "manager" || !actor.cinemaId)) {
      throw new AppError(403, "FORBIDDEN", "Không có quyền thao tác");
    }
  }

  function withScopedShowtime(showtimeId, actor, operation) {
    assertWriteActor(actor);
    return repository.withLockedShowtime(showtimeId, async (showtime, locked) => {
      if (!showtime) throw new AppError(404, "NOT_FOUND", "Không tìm thấy suất");
      const auditorium = await locked.getAuditorium(showtime.auditoriumId, true);
      assertCinemaScope(actor, auditorium?.cinemaId);
      return operation(showtime, locked, auditorium);
    });
  }

  return {
    async listShowtimesAdmin(filters) {
      return repository.listShowtimesAdmin(filters);
    },

    async getShowtimeAdmin(showtimeId) {
      const showtime = await repository.getShowtimeAdmin(showtimeId);
      if (!showtime) throw new AppError(404, "NOT_FOUND", "Không tìm thấy suất");
      return showtime;
    },

    async createShowtime({ movieId, auditoriumId, startsAt, format }, actor) {
      assertWriteActor(actor);
      return repository.withTransaction(async (repository) => {
        const auditorium = await repository.getAuditorium(auditoriumId, true);
        assertCinemaScope(actor, auditorium?.cinemaId);

        const movie = await repository.getMovie(movieId);
        if (!movie) throw new AppError(404, "NOT_FOUND", "Phim không tồn tại");
        if (movie.status === "archived") throw new AppError(409, "RESOURCE_INACTIVE", "Phim đã lưu trữ");

        if (auditorium.cinemaStatus !== "active" || auditorium.auditoriumStatus !== "active") {
          throw new AppError(409, "RESOURCE_INACTIVE", "Rạp hoặc phòng chưa active");
        }

        const start = new Date(startsAt);
        if (isNaN(start.getTime()) || start <= new Date()) {
          throw new AppError(422, "VALIDATION_ERROR", "startsAt phải là thời điểm trong tương lai");
        }
        const endsAt = new Date(start.getTime() + movie.durationMinutes * 60 * 1000);

        const conflict = await repository.findOverlappingShowtime(auditoriumId, start, endsAt);
        if (conflict) {
          throw new AppError(409, "SHOWTIME_OVERLAP", "Lịch trùng với suất khác trong phòng (khoản 15 phút dọn)");
        }

        const id = randomUUID();
        try {
          await repository.insertShowtime({ id, movieId, auditoriumId, startsAt: start, endsAt, format, status: "draft" });
        } catch (error) {
          throwShowtimeConflict(error);
        }
        return {
          id, movieId, cinemaId: auditorium.cinemaId, auditoriumId, auditoriumName: auditorium.auditoriumName,
          startsAt: start, endsAt, format, status: "draft",
        };
      });
    },

    async updateShowtime(showtimeId, { movieId, auditoriumId, startsAt, format }, actor) {
      return withScopedShowtime(showtimeId, actor, async (showtime, repository) => {
        if (showtime.status !== "draft") throw new AppError(409, "SHOWTIME_NOT_DRAFT", "Chỉ suất draft được sửa");

        const movie = await repository.getMovie(movieId);
        if (!movie) throw new AppError(404, "NOT_FOUND", "Phim không tồn tại");
        if (movie.status === "archived") throw new AppError(409, "RESOURCE_INACTIVE", "Phim đã lưu trữ");

        const auditorium = await repository.getAuditorium(auditoriumId, true);
        assertCinemaScope(actor, auditorium?.cinemaId);
        if (auditorium.cinemaStatus !== "active" || auditorium.auditoriumStatus !== "active") {
          throw new AppError(409, "RESOURCE_INACTIVE", "Rạp hoặc phòng chưa active");
        }

        const start = new Date(startsAt);
        if (isNaN(start.getTime()) || start <= new Date()) {
          throw new AppError(422, "VALIDATION_ERROR", "startsAt phải là thời điểm trong tương lai");
        }
        const endsAt = new Date(start.getTime() + movie.durationMinutes * 60 * 1000);

        const conflict = await repository.findOverlappingShowtime(auditoriumId, start, endsAt, showtimeId);
        if (conflict) {
          throw new AppError(409, "SHOWTIME_OVERLAP", "Lịch trùng với suất khác trong phòng (khoản 15 phút dọn)");
        }

        try {
          await repository.updateShowtime(showtimeId, { movieId, auditoriumId, startsAt: start, endsAt, format });
        } catch (error) {
          throwShowtimeConflict(error);
        }
        return {
          id: showtimeId, movieId, cinemaId: auditorium.cinemaId, auditoriumId, auditoriumName: auditorium.auditoriumName,
          startsAt: start, endsAt, format, status: "draft",
        };
      });
    },

    async deleteShowtime(showtimeId, actor) {
      return withScopedShowtime(showtimeId, actor, async (showtime, repository) => {
        if (showtime.status !== "draft") throw new AppError(409, "SHOWTIME_NOT_DRAFT", "Chỉ suất draft được xóa");

        const bookings = await repository.countBookings(showtimeId);
        if (bookings > 0) {
          throw new AppError(409, "RESOURCE_REFERENCED", "Suất đã có giao dịch, không xóa được");
        }
        await repository.deleteShowtimeRows(showtimeId);
        return { id: showtimeId, deleted: true };
      });
    },

    async changeStatus(showtimeId, status, actor) {
      return withScopedShowtime(showtimeId, actor, async (showtime, repository, auditorium) => {
        const result = { ...showtime, cinemaId: auditorium.cinemaId, auditoriumName: auditorium.auditoriumName, status };
        if (status === showtime.status) return result;

        const allowed = ALLOWED_TRANSITIONS[showtime.status] || [];
        if (!allowed.includes(status)) {
          throw new AppError(409, "INVALID_SHOWTIME_TRANSITION", "Không chuyển trạng thái suất này");
        }

        const now = await repository.getCurrentTime();
        if (status === "on_sale") {
          if (now >= showtime.startsAt) {
            throw new AppError(409, "INVALID_SHOWTIME_TRANSITION", "Chỉ chuyển on_sale trước khi suất bắt đầu");
          }
          if (auditorium.cinemaStatus !== "active" || auditorium.auditoriumStatus !== "active") {
            throw new AppError(409, "RESOURCE_INACTIVE", "Rạp hoặc phòng chưa active");
          }
          const movie = await repository.getMovie(showtime.movieId);
          if (movie.status === "archived") throw new AppError(409, "RESOURCE_INACTIVE", "Phim đã lưu trữ");
        } else if (status === "started") {
          if (now < showtime.startsAt) {
            throw new AppError(409, "INVALID_SHOWTIME_TRANSITION", "Chưa đến giờ bắt đầu suất");
          }
        } else if (status === "completed") {
          if (now < showtime.endsAt) {
            throw new AppError(409, "INVALID_SHOWTIME_TRANSITION", "Chưa đến giờ kết thúc suất");
          }
        }

        const changed = await repository.transitionShowtime(showtimeId, showtime, auditorium.cinemaId, status);
        if (changed === "no-seats") throw new AppError(409, "RESOURCE_INACTIVE", "Phòng chiếu chưa có ghế active");
        if (changed === "no-prices") throw new AppError(409, "PRICE_UNAVAILABLE", "Thiếu quy tắc giá cho loại ghế của suất");
        return result;
      });
    },
  };
}
