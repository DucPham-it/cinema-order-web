import { Router } from "express";

import { send } from "../../../../../packages/server/http.js";
import {
  adminCancelBookingBodySchema,
  bookingIdParamSchema,
  bookingPaymentParamsSchema,
  createBookingBodySchema,
  createHoldBodySchema,
  createHoldHeadersSchema,
  holdIdParamSchema,
  lookupBookingBodySchema,
  operationsBookingsQuerySchema,
  paginationQuerySchema,
  showtimeIdParamSchema,
  simulatePaymentBodySchema,
  updateHoldBodySchema,
} from "../../../../../packages/contracts/schemas/booking-tickets.js";
import { authorize } from "../auth/middleware.js";
import { createCredentialCrypto } from "../credentials/crypto.js";
import { createTicketsRepository } from "../tickets/repository.js";
import { createTicketsService } from "../tickets/service.js";
import { createBookingOutboxWorker } from "./outbox-worker.js";
import { createBookingRepository } from "./repository.js";
import { createBookingService } from "./service.js";

export const bookingPaths = Object.freeze([
  "/showtimes/{showtimeId}/holds",
  "/holds/{holdId}",
  "/bookings",
  "/bookings/lookup",
  "/me/bookings",
  "/bookings/{bookingId}",
  "/bookings/{bookingId}/payments",
  "/bookings/{bookingId}/payments/{paymentId}/simulations",
  "/bookings/{bookingId}/cancellations",
  "/operations/bookings",
  "/operations/bookings/{bookingId}",
  "/operations/bookings/{bookingId}/cancellations",
]);

/**
 * Creates the Express router for all Booking & Ticket lookup endpoints (N3 scope).
 * Intended to be mounted by N1 in `services/api/src/app.js`.
 */
export function createBookingRouter({ bookingService, auth }) {
  if (!bookingService) throw new TypeError("bookingService is required");
  if (!auth?.authenticate || !auth?.optionalAuthenticate) {
    throw new TypeError("auth middleware (authenticate, optionalAuthenticate) is required");
  }

  const router = Router();

  // 1. POST /showtimes/:showtimeId/holds (Guest X-Guest-Session / Customer JWT)
  router.post(
    "/showtimes/:showtimeId/holds",
    auth.optionalAuthenticate,
    async (req, res) => {
      const { showtimeId } = showtimeIdParamSchema.parse(req.params);
      const headers = createHoldHeadersSchema.parse({
        "idempotency-key": req.get("Idempotency-Key"),
        "x-guest-session": req.get("X-Guest-Session") ?? undefined,
      });
      const { seatIds } = createHoldBodySchema.parse(req.body);

      const data = await bookingService.createHold({
        showtimeId,
        actor: req.user ?? null,
        guestSession: headers["x-guest-session"] ?? null,
        idempotencyKey: headers["idempotency-key"],
        seatIds,
      });

      return send(res, 201, data, "OK");
    },
  );

  // 2. PATCH /holds/:holdId (Customer owner / Guest X-Hold-Token)
  router.patch(
    "/holds/:holdId",
    auth.optionalAuthenticate,
    async (req, res) => {
      const { holdId } = holdIdParamSchema.parse(req.params);
      const { seatIds, expectedVersion } = updateHoldBodySchema.parse(req.body);

      const data = await bookingService.updateHold({
        holdId,
        actor: req.user ?? null,
        holdToken: req.get("X-Hold-Token") ?? null,
        seatIds,
        expectedVersion,
      });

      return send(res, 200, data, "OK");
    },
  );

  // 3. DELETE /holds/:holdId (Customer owner / Guest X-Hold-Token)
  router.delete(
    "/holds/:holdId",
    auth.optionalAuthenticate,
    async (req, res) => {
      const { holdId } = holdIdParamSchema.parse(req.params);

      const data = await bookingService.releaseHold({
        holdId,
        actor: req.user ?? null,
        holdToken: req.get("X-Hold-Token") ?? null,
      });

      return send(res, 200, data, "OK");
    },
  );

  // 4. POST /bookings (Customer owner / Guest X-Hold-Token)
  router.post(
    "/bookings",
    auth.optionalAuthenticate,
    async (req, res) => {
      const { holdId, holdVersion, combos, contact } =
        createBookingBodySchema.parse(req.body);

      const data = await bookingService.createBooking({
        actor: req.user ?? null,
        holdToken: req.get("X-Hold-Token") ?? null,
        holdId,
        holdVersion,
        combos,
        contact,
      });

      return send(res, 201, data, "OK");
    },
  );

  // 5. POST /bookings/lookup (Public + Guest bookingCode in body)
  router.post("/bookings/lookup", async (req, res) => {
    const { bookingCode } = lookupBookingBodySchema.parse(req.body);
    const data = await bookingService.lookupGuestBooking({ bookingCode });
    return send(res, 200, data, "OK");
  });

  // 6. GET /me/bookings (Customer)
  router.get(
    "/me/bookings",
    auth.authenticate,
    authorize("customer"),
    async (req, res) => {
      const { page, pageSize } = paginationQuerySchema.parse(req.query);
      const data = await bookingService.listCustomerBookings({
        actor: req.user,
        page,
        pageSize,
      });
      return send(res, 200, data, "OK");
    },
  );

  // 7. GET /bookings/:bookingId (Customer owner)
  router.get(
    "/bookings/:bookingId",
    auth.authenticate,
    authorize("customer"),
    async (req, res) => {
      const { bookingId } = bookingIdParamSchema.parse(req.params);
      const data = await bookingService.getCustomerBooking({
        actor: req.user,
        bookingId,
      });
      return send(res, 200, data, "OK");
    },
  );

  // 8. POST /bookings/:bookingId/payments (Customer owner / Guest X-Booking-Code)
  router.post(
    "/bookings/:bookingId/payments",
    auth.optionalAuthenticate,
    async (req, res) => {
      const { bookingId } = bookingIdParamSchema.parse(req.params);
      const { statusCode, data } = await bookingService.initiatePayment({
        actor: req.user ?? null,
        bookingCode: req.get("X-Booking-Code") ?? null,
        bookingId,
      });
      return send(res, statusCode, data, "OK");
    },
  );

  // 9. POST /bookings/:bookingId/payments/:paymentId/simulations (Demo only)
  router.post(
    "/bookings/:bookingId/payments/:paymentId/simulations",
    auth.optionalAuthenticate,
    async (req, res) => {
      const { bookingId, paymentId } = bookingPaymentParamsSchema.parse(req.params);
      const { outcome } = simulatePaymentBodySchema.parse(req.body);
      const data = await bookingService.simulatePayment({
        actor: req.user ?? null,
        bookingCode: req.get("X-Booking-Code") ?? null,
        bookingId,
        paymentId,
        outcome,
      });
      return send(res, 202, data, "OK");
    },
  );

  // 10. POST /bookings/:bookingId/cancellations (Customer owner / Guest X-Booking-Code)
  router.post(
    "/bookings/:bookingId/cancellations",
    auth.optionalAuthenticate,
    async (req, res) => {
      const { bookingId } = bookingIdParamSchema.parse(req.params);
      const { statusCode, data } = await bookingService.cancelBooking({
        actor: req.user ?? null,
        bookingCode: req.get("X-Booking-Code") ?? null,
        bookingId,
      });
      return send(res, statusCode, data, "OK");
    },
  );

  // 11. GET /operations/bookings (Manager@cinema / Admin)
  router.get(
    "/operations/bookings",
    auth.authenticate,
    authorize("manager", "admin"),
    async (req, res) => {
      const filters = operationsBookingsQuerySchema.parse(req.query);
      const data = await bookingService.listOperationsBookings({
        actor: req.user,
        filters,
      });
      return send(res, 200, data, "OK");
    },
  );

  // 12. GET /operations/bookings/:bookingId (Manager@cinema / Admin)
  router.get(
    "/operations/bookings/:bookingId",
    auth.authenticate,
    authorize("manager", "admin"),
    async (req, res) => {
      const { bookingId } = bookingIdParamSchema.parse(req.params);
      const data = await bookingService.getOperationsBooking({
        actor: req.user,
        bookingId,
      });
      return send(res, 200, data, "OK");
    },
  );

  // 13. POST /operations/bookings/:bookingId/cancellations (Admin support cancel)
  router.post(
    "/operations/bookings/:bookingId/cancellations",
    auth.authenticate,
    authorize("admin"),
    async (req, res) => {
      const { bookingId } = bookingIdParamSchema.parse(req.params);
      const { reason } = adminCancelBookingBodySchema.parse(req.body);
      const { statusCode, data } = await bookingService.adminCancelBooking({
        actor: req.user,
        bookingId,
        reason,
      });
      return send(res, statusCode, data, "OK");
    },
  );

  return router;
}

/**
 * Convenience factory exporting router, service (including `handlePaymentEvent` for N4),
 * ticketsService, and sequential outboxWorker for N1 to wire into `services/api/src/app.js`.
 */
export function createBookingModule({
  db,
  auth,
  env = process.env,
  paymentClient = null,
  notificationClient = null,
  publishSeatUpdate,
  simulationEnabled = env.PAYMENT_SIMULATION_ENABLED === "true",
}) {
  const credentials = createCredentialCrypto(env);
  const bookingRepository = createBookingRepository(db, { publishSeatUpdate });
  const ticketsRepository = createTicketsRepository(db);
  const ticketsService = createTicketsService({
    repository: ticketsRepository,
    credentials,
  });
  const bookingService = createBookingService({
    repository: bookingRepository,
    ticketsService,
    credentials,
    paymentClient,
    simulationEnabled,
  });
  const outboxWorker = createBookingOutboxWorker({
    repository: bookingRepository,
    ticketsService,
    paymentClient,
    notificationClient,
  });
  const router = createBookingRouter({ bookingService, auth });

  return {
    router,
    bookingService,
    ticketsService,
    outboxWorker,
    handlePaymentEvent: bookingService.handlePaymentEvent,
  };
}
