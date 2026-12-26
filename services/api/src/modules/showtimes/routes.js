
import { Router } from "express";
import {
  operationsShowtimeFilters, showtimeBody, showtimeStatusBody, uuid,
} from "../../../../../packages/contracts/schemas/catalog.js";
import { AppError, send } from "../../../../../packages/server/http.js";

import {
  authorize,
  cinemaScope,
  scopeToCinema,
} from "../auth/middleware.js";

export const operationsShowtimesPaths = [
  "/operations/showtimes",
  "/operations/showtimes/{showtimeId}",
  "/operations/showtimes/{showtimeId}/status",
];

export function createShowtimesRouter(showtimes, repository) {
  const router = Router();

  // Kiểm tra rạp sở hữu suất chiếu hiện tại.
  const checkExistingCinema = scopeToCinema(async (req) => {
    const showtimeId = uuid.parse(req.params.showtimeId);
    const showtime = await showtimes.getShowtimeAdmin(showtimeId);
    return showtime.cinemaId;
  });

  // Kiểm tra rạp sở hữu phòng chiếu trong request body.
  const checkTargetCinema = scopeToCinema(async (req) => {
    const body = showtimeBody.parse(req.body);
    const auditorium = await repository.getAuditorium(
      body.auditoriumId,
    );
    return auditorium?.cinemaId;
  });

  // GET: Staff, Manager, Admin
  router.get(
    "/operations/showtimes",
    authorize("staff", "manager", "admin"),
    async (req, res) => {
      const filters = operationsShowtimeFilters.parse(req.query);
      const allowedCinemaId = cinemaScope(req.user);

      if (allowedCinemaId !== null) {
        if (
          filters.cinemaId &&
          filters.cinemaId !== allowedCinemaId
        ) {
          throw new AppError(
            403,
            "FORBIDDEN",
            "Không được xem suất chiếu của rạp khác",
          );
        }

        filters.cinemaId = allowedCinemaId;
      }

      const data = await showtimes.listShowtimesAdmin(filters);
      return send(res, 200, data);
    },
  );

  // POST: Admin hoặc Manager đúng rạp
  router.post(
    "/operations/showtimes",
    authorize("admin", "manager"),
    checkTargetCinema,
    async (req, res) => {
      const data = await showtimes.createShowtime(
        showtimeBody.parse(req.body),
        req.user,
      );
      return send(res, 201, data, "OK");
    },
  );

  // PUT: Kiểm tra cả rạp hiện tại và rạp đích
  router.put(
    "/operations/showtimes/:showtimeId",
    authorize("admin", "manager"),
    checkExistingCinema,
    checkTargetCinema,
    async (req, res) => {
      const data = await showtimes.updateShowtime(
        uuid.parse(req.params.showtimeId),
        showtimeBody.parse(req.body),
        req.user,
      );
      return send(res, 200, data, "OK");
    },
  );

  // DELETE: Admin hoặc Manager đúng rạp
  router.delete(
    "/operations/showtimes/:showtimeId",
    authorize("admin", "manager"),
    checkExistingCinema,
    async (req, res) => {
      const data = await showtimes.deleteShowtime(
        uuid.parse(req.params.showtimeId),
        req.user,
      );
      return send(res, 200, data, "OK");
    },
  );

  // PUT STATUS: Admin hoặc Manager đúng rạp
  router.put(
    "/operations/showtimes/:showtimeId/status",
    authorize("admin", "manager"),
    checkExistingCinema,
    async (req, res) => {
      const { status } = showtimeStatusBody.parse(req.body);

      const data = await showtimes.changeStatus(
        uuid.parse(req.params.showtimeId),
        status,
        req.user,
      );

      return send(res, 200, data, "OK");
    },
  );

  return router;
}
