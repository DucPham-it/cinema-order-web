import { Router } from "express";
import { z } from "zod";
import { send } from "../../../../../packages/server/http.js";

const uuid = z.string().uuid();

const page = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const showtimeListFilters = page.extend({
  cinemaId: uuid.optional(),
  date: z.iso.date().optional(),
  status: z.enum(["draft", "on_sale", "started", "completed", "cancelled"]).optional(),
});

const showtimeBody = z.object({
  movieId: uuid,
  auditoriumId: uuid,
  startsAt: z.string().datetime(),
  format: z.enum(["2D", "3D", "IMAX"]),
});

const showtimeStatusBody = z.object({
  status: z.enum(["on_sale", "started", "completed"]),
});

export const operationsShowtimesPaths = [
  "/operations/showtimes", "/operations/showtimes/{showtimeId}",
  "/operations/showtimes/{showtimeId}/status",
];

export function createShowtimesRouter(showtimes) {
  const router = Router();

  router.get("/operations/showtimes", async (req, res) =>
    send(res, 200, await showtimes.listShowtimesAdmin(showtimeListFilters.parse(req.query))));

  router.post("/operations/showtimes", async (req, res) => {
    const data = await showtimes.createShowtime(showtimeBody.parse(req.body));
    return send(res, 201, data, "OK");
  });

  router.put("/operations/showtimes/:showtimeId", async (req, res) => {
    const data = await showtimes.updateShowtime(uuid.parse(req.params.showtimeId), showtimeBody.parse(req.body), req.user);
    return send(res, 200, data, "OK");
  });

  router.delete("/operations/showtimes/:showtimeId", async (req, res) =>
    send(res, 200, await showtimes.deleteShowtime(uuid.parse(req.params.showtimeId), req.user), "OK"));

  router.put("/operations/showtimes/:showtimeId/status", async (req, res) => {
    const data = await showtimes.changeStatus(uuid.parse(req.params.showtimeId), showtimeStatusBody.parse(req.body).status, req.user);
    return send(res, 200, data, "OK");
  });

  return router;
}
