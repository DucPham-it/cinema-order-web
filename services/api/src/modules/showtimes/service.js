import { randomUUID } from "node:crypto";
import { AppError } from "../../../../../packages/server/http.js";

const ALLOWED_TRANSITIONS = {
  draft: ["on_sale"],
  on_sale: ["started"],
  started: ["completed"],
};

export function createShowtimesService(repository) {
  return {
    async listShowtimesAdmin(filters) {
      return repository.listShowtimesAdmin(filters);
    },

    async getShowtimeAdmin(showtimeId) {
      const showtime = await repository.getShowtimeAdmin(showtimeId);
      if (!showtime) throw new AppError(404, "NOT_FOUND", "Không tìm thấy suất");
      return showtime;
    },

    async createShowtime({ movieId, auditoriumId, startsAt, format }) {
      const movie = await repository.getMovie(movieId);
      if (!movie) throw new AppError(404, "NOT_FOUND", "Phim không tồn tại");
      if (movie.status === "archived") throw new AppError(409, "RESOURCE_INACTIVE", "Phim đã lưu trữ");

      const auditorium = await repository.getAuditorium(auditoriumId);
      if (!auditorium) throw new AppError(404, "NOT_FOUND", "Phòng chiếu không tồn tại");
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
      await repository.insertShowtime({ id, movieId, auditoriumId, startsAt: start, endsAt, format, status: "draft" });
      return { id, movieId, auditoriumId, startsAt: start, endsAt, format, status: "draft" };
    },

    async updateShowtime(showtimeId, { movieId, auditoriumId, startsAt, format }) {
      const showtime = await repository.getShowtime(showtimeId);
      if (!showtime) throw new AppError(404, "NOT_FOUND", "Không tìm thấy suất");
      if (showtime.status !== "draft") throw new AppError(409, "SHOWTIME_NOT_DRAFT", "Chỉ suất draft được sửa");

      const movie = await repository.getMovie(movieId);
      if (!movie) throw new AppError(404, "NOT_FOUND", "Phim không tồn tại");
      if (movie.status === "archived") throw new AppError(409, "RESOURCE_INACTIVE", "Phim đã lưu trữ");

      const auditorium = await repository.getAuditorium(auditoriumId);
      if (!auditorium) throw new AppError(404, "NOT_FOUND", "Phòng chiếu không tồn tại");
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

      await repository.updateShowtime(showtimeId, { movieId, auditoriumId, startsAt: start, endsAt, format });
      return { id: showtimeId, movieId, auditoriumId, startsAt: start, endsAt, format, status: "draft" };
    },

    async deleteShowtime(showtimeId) {
      const showtime = await repository.getShowtime(showtimeId);
      if (!showtime) throw new AppError(404, "NOT_FOUND", "Không tìm thấy suất");
      if (showtime.status !== "draft") throw new AppError(409, "SHOWTIME_NOT_DRAFT", "Chỉ suất draft được xóa");

      const bookings = await repository.countBookings(showtimeId);
      if (bookings > 0) {
        throw new AppError(409, "RESOURCE_REFERENCED", "Suất đã có giao dịch, không xóa được");
      }
      await repository.deleteShowtimeRows(showtimeId);
      return { id: showtimeId, deleted: true };
    },

    async changeStatus(showtimeId, status) {
      const showtime = await repository.getShowtime(showtimeId);
      if (!showtime) throw new AppError(404, "NOT_FOUND", "Không tìm thấy suất");

      const now = new Date();
      const allowed = ALLOWED_TRANSITIONS[showtime.status] || [];
      if (!allowed.includes(status)) {
        throw new AppError(409, "INVALID_SHOWTIME_TRANSITION", "Không chuyển trạng thái suất này");
      }

      if (status === "on_sale") {
        if (now >= showtime.startsAt) {
          throw new AppError(409, "INVALID_SHOWTIME_TRANSITION", "Chỉ chuyển on_sale trước khi suất bắt đầu");
        }
        await repository.createSeatSnapshot(showtimeId, showtime.auditoriumId);
      } else if (status === "started") {
        if (now < showtime.startsAt) {
          throw new AppError(409, "INVALID_SHOWTIME_TRANSITION", "Chưa đến giờ bắt đầu suất");
        }
      } else if (status === "completed") {
        if (now < showtime.endsAt) {
          throw new AppError(409, "INVALID_SHOWTIME_TRANSITION", "Chưa đến giờ kết thúc suất");
        }
      }

      await repository.changeStatus(showtimeId, status);
      return { id: showtimeId, status };
    },
  };
}
