import { Router } from "express";

/**
 * Tickets route exports (N3 scope).
 *
 * Public/Customer ticket viewing & QR derivation are served via Booking lookup/detail routes
 * (`POST /bookings/lookup`, `GET /bookings/:bookingId`) in `modules/booking/routes.js`.
 * Staff/Manager/Admin check-in (`POST /ticket-check-ins`) and attendees
 * (`GET /operations/showtimes/:showtimeId/attendees`) are strictly owned by N2 (`modules/operations/`).
 */
export const ticketsPaths = Object.freeze([]);

export function createTicketsRouter() {
  return Router();
}
