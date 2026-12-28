import { randomUUID } from "node:crypto";

import { AppError } from "../../../../../packages/server/http.js";
import {
  assertCinemaScope,
  cinemaScope,
} from "../auth/middleware.js";
import {
  hashCredential,
  verifyCredentialHash,
} from "../credentials/crypto.js";
import {
  assertNoNewOrphanSeats,
  calculateBookingPricing,
  computeHoldExpiresAt,
  hashPaymentEventPayload,
  hashSeatIds,
  isBookingPayloadMatchingSnapshot,
  isWithinCancellationWindow,
  maskContact,
  normalizeContact,
} from "./rules.js";

const VALID_REFUND_REASONS = new Set(["booking_cancellation", "late_payment"]);

export function createBookingService({
  repository,
  ticketsService,
  credentials,
  paymentClient = null,
  simulationEnabled = false,
}) {
  if (!repository) throw new TypeError("Booking repository is required");
  if (!ticketsService) throw new TypeError("Tickets service is required");
  if (!credentials) throw new TypeError("Credential crypto helper is required");

  function assertCheckoutRole(actor) {
    if (actor && actor.role !== "customer") {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Tài khoản vận hành không được phép giữ ghế hoặc đặt vé",
      );
    }
  }

  function assertHoldOwnership(hold, { actor, holdToken }) {
    assertCheckoutRole(actor);
    if (!actor && !holdToken) {
      throw new AppError(
        401,
        "UNAUTHENTICATED",
        "Yêu cầu xác thực chủ phiên giữ ghế",
      );
    }
    if (!hold) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy phiên giữ ghế");
    }
    if (actor) {
      if (hold.customerId !== actor.id) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy phiên giữ ghế");
      }
      return;
    }
    if (
      !hold.guestSecretHash ||
      !verifyCredentialHash(holdToken, hold.guestSecretHash)
    ) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy phiên giữ ghế");
    }
  }

  function assertBookingOwnership(booking, { actor, bookingCode }) {
    assertCheckoutRole(actor);
    if (!actor && !bookingCode) {
      throw new AppError(
        401,
        "UNAUTHENTICATED",
        "Yêu cầu xác thực chủ đơn đặt vé",
      );
    }
    if (!booking) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn đặt vé");
    }
    if (actor) {
      if (booking.userId !== actor.id) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn đặt vé");
      }
      return;
    }
    if (
      !booking.bookingCodeHash ||
      !verifyCredentialHash(bookingCode, booking.bookingCodeHash)
    ) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn đặt vé");
    }
  }

  function issueCredentialSafely(purpose, id) {
    try {
      return credentials.issueCredential(purpose, id);
    } catch {
      throw new AppError(
        503,
        "SERVICE_UNAVAILABLE",
        "Không thể cấp mã bảo mật từ cấu hình hệ thống",
      );
    }
  }

  async function refreshBookingIfExpired(booking) {
    if (
      booking.status !== "pending_payment" ||
      booking.isOverdue === false
    ) {
      return booking;
    }

    return repository.withLockedShowtime(
      booking.showtimeId,
      async ({ trx, dbNow }) => {
        await repository.expireStaleForShowtime(
          trx,
          booking.showtimeId,
          dbNow,
        );

        return repository.lockBookingById(
          trx,
          booking.id,
        );
      },
    );
  }

  async function buildBookingDetailView(booking, { masked, includeQr }) {
    const showtime = await repository.getShowtimeById(
      repository.db,
      booking.showtimeId,
    );
    const seats = await repository.findBookingSeats(repository.db, booking.id);
    const combos = await repository.findBookingCombos(repository.db, booking.id);
    const rawTickets = await ticketsService.findTicketsByBookingId(
      repository.db,
      booking.id,
    );

    const ticketSubtotalVnd = seats.reduce((sum, s) => sum + s.priceVnd, 0);
    const comboSubtotalVnd = combos.reduce(
      (sum, c) => sum + c.unitPriceVnd * c.quantity,
      0,
    );

    const rawContact = {
      name: booking.contactName,
      email: booking.contactEmail,
      phone: booking.contactPhone,
    };

    return {
      id: booking.id,
      showtimeId: booking.showtimeId,
      status: booking.status,
      totalVnd: booking.totalVnd,
      createdAt: booking.createdAt,
      expiresAt: booking.expiresAt,
      showtime: booking.showtimeSnapshot ? { ...showtime, ...booking.showtimeSnapshot } : showtime,
      contact: masked ? maskContact(rawContact) : rawContact,
      seats,
      combos,
      ticketSubtotalVnd,
      comboSubtotalVnd,
      tickets: includeQr
        ? ticketsService.formatTicketsForOwner(rawTickets, booking.status)
        : ticketsService.formatTicketsForOperations(rawTickets),
      confirmedAt: booking.confirmedAt,
      cancelledAt: booking.cancelledAt,
    };
  }

  async function executeCancellation({
    bookingId,
    actor = null,
    bookingCode = null,
    isAdmin = false,
    reason = null,
  }) {
    if (isAdmin) {
      if (!actor || actor.role !== "admin") {
        throw new AppError(403, "FORBIDDEN", "Chỉ Admin được hủy hỗ trợ đơn");
      }
    } else {
      assertCheckoutRole(actor);
      if (!actor && !bookingCode) {
        throw new AppError(
          401,
          "UNAUTHENTICATED",
          "Yêu cầu xác thực chủ đơn đặt vé",
        );
      }
    }

    const showtimeId = await repository.findBookingShowtimeId(bookingId);
    if (!showtimeId) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn đặt vé");
    }

    return repository.withLockedShowtime(
      showtimeId,
      async ({ trx, showtime, dbNow }) => {
        let booking = await repository.lockBookingById(trx, bookingId);
        if (!isAdmin) {
          assertBookingOwnership(booking, { actor, bookingCode });
        } else if (!booking) {
          throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn đặt vé");
        }

        await repository.expireStaleForShowtime(trx, showtimeId, dbNow);
        booking = await repository.lockBookingById(trx, bookingId);

        // DB-02 state-based idempotency (do not create second refund or overwrite audit fields)
        if (booking.status === "cancelled") {
          return {
            statusCode: 200,
            data: { id: booking.id, status: "cancelled" },
          };
        }
        if (booking.status === "cancellation_pending") {
          return {
            statusCode: 202,
            data: { id: booking.id, status: "cancellation_pending" },
          };
        }

        // Branch 1: pending_payment -> immediate cancel & release held seats
        if (booking.status === "pending_payment") {
          await repository.updateBooking(trx, booking.id, {
            status: "cancelled",
            cancelled_at: dbNow,
            cancellation_requested_at: dbNow,
            cancellation_reason: reason,
            cancelled_by_user_id: isAdmin ? actor.id : null,
          });
          await repository.releaseSeatsForBooking(trx, {
            showtimeId,
            bookingId: booking.id,
            fromStatus: "held",
          });
          return {
            statusCode: 200,
            data: { id: booking.id, status: "cancelled" },
          };
        }

        // Branch 2: confirmed -> same policy for Guest, Customer, and Admin (no override)
        if (booking.status === "confirmed") {
          if (!isWithinCancellationWindow(dbNow, showtime.startsAt)) {
            throw new AppError(
              409,
              "CANCELLATION_NOT_ALLOWED",
              "Chỉ được hủy đơn đã xác nhận trước giờ chiếu tối thiểu 120 phút",
            );
          }

          // Locks tickets ORDER BY id ASC FOR UPDATE, rejects if any checked_in, voids valid tickets
          await ticketsService.lockAndVoidTickets(trx, booking.id);

          if (booking.totalVnd === 0) {
            await repository.updateBooking(trx, booking.id, {
              status: "cancelled",
              cancelled_at: dbNow,
              cancellation_requested_at: dbNow,
              cancellation_reason: reason,
              cancelled_by_user_id: isAdmin ? actor.id : null,
            });
            await repository.releaseSeatsForBooking(trx, {
              showtimeId,
              bookingId: booking.id,
              fromStatus: "sold",
            });
            return {
              statusCode: 200,
              data: { id: booking.id, status: "cancelled" },
            };
          }

          // Paid confirmed booking -> cancellation_pending + 100% refund outbox; seats stay sold until refund.succeeded
          const attempt = await repository.lockPaymentAttemptByBookingId(
            trx,
            booking.id,
          );
          if (!attempt || !attempt.externalPaymentId) {
            throw new AppError(
              409,
              "CANCELLATION_NOT_ALLOWED",
              "Không tìm thấy giao dịch thanh toán để hoàn tiền",
            );
          }

          await repository.updateBooking(trx, booking.id, {
            status: "cancellation_pending",
            cancellation_requested_at: dbNow,
            cancellation_reason: reason,
            cancelled_by_user_id: isAdmin ? actor.id : null,
          });

          await repository.insertOutboxEvent(trx, {
            kind: "payment.refund",
            dedupKey: `refund:booking_cancellation:${booking.id}`,
            payload: {
              bookingId: booking.id,
              paymentId: attempt.externalPaymentId,
              attemptRef: attempt.id,
              amountVnd: booking.totalVnd,
              currency: "VND",
              reason: "booking_cancellation",
            },
            now: dbNow,
          });

          return {
            statusCode: 202,
            data: { id: booking.id, status: "cancellation_pending" },
          };
        }

        throw new AppError(
          409,
          "CANCELLATION_NOT_ALLOWED",
          "Đơn ở trạng thái không thể hủy",
        );
      },
    );
  }

  return {
    // 1. POST /showtimes/:showtimeId/holds
    async createHold({
      showtimeId,
      actor = null,
      guestSession = null,
      idempotencyKey,
      seatIds,
    }) {
      assertCheckoutRole(actor);

      if (!actor && !guestSession) {
        throw new AppError(
          422,
          "VALIDATION_ERROR",
          "Guest bắt buộc gửi header X-Guest-Session",
          [{ field: "x-guest-session", code: "required" }],
        );
      }

      const guestSessionHash = actor ? null : hashCredential(guestSession);
      const actorKey = actor
        ? `customer:${actor.id}`
        : `guest:${guestSessionHash}`;
      const createHash = hashSeatIds(seatIds);

      return repository.withLockedShowtime(
        showtimeId,
        async ({ trx, showtime, dbNow }) => {
          if (!showtime) {
            throw new AppError(404, "NOT_FOUND", "Không tìm thấy suất chiếu");
          }

          await repository.expireStaleForShowtime(trx, showtimeId, dbNow);

          // DB-02 hold idempotency check under showtime lock
          const existing = await repository.findHoldByIdempotencyKey(trx, {
            actorKey,
            showtimeId,
            createKey: idempotencyKey,
          });

          if (existing) {
            if (existing.createHash !== createHash) {
              throw new AppError(
                409,
                "IDEMPOTENCY_MISMATCH",
                "Idempotency-Key đã được dùng với danh sách ghế khác",
              );
            }
            if (
              existing.status !== "active" ||
              new Date(existing.expiresAt).getTime() <= dbNow.getTime()
            ) {
              throw new AppError(
                409,
                "HOLD_ALREADY_ACTIVE",
                "Phiên giữ ghế của Idempotency-Key này đã kết thúc",
              );
            }

            const seats = await repository.lockShowtimeSeats(trx, showtimeId);
            const heldSeatIds = seats
              .filter((s) => s.status === "held" && s.holdId === existing.id)
              .map((s) => s.seatId);

            const holdToken = actor
              ? null
              : issueCredentialSafely("hold", existing.id).token;

            return {
              id: existing.id,
              showtimeId: existing.showtimeId,
              seatIds: heldSeatIds,
              version: existing.version,
              expiresAt: existing.expiresAt,
              holdToken,
            };
          }

          if (
            showtime.status !== "on_sale" ||
            dbNow.getTime() >= new Date(showtime.startsAt).getTime()
          ) {
            throw new AppError(
              409,
              "SHOWTIME_NOT_BOOKABLE",
              "Suất chiếu không ở trạng thái mở bán hoặc đã quá giờ chiếu",
            );
          }

          const hasActive =
            await repository.hasActiveHoldOrPendingBookingForActor(trx, {
              showtimeId,
              actorKey,
              dbNow,
            });
          if (hasActive) {
            throw new AppError(
              409,
              "HOLD_ALREADY_ACTIVE",
              "Mỗi khách chỉ được giữ tối đa một phiên cho mỗi suất chiếu",
            );
          }

          const allSeats = await repository.lockShowtimeSeats(trx, showtimeId);
          const seatsById = new Map(allSeats.map((s) => [s.seatId, s]));

          const requestedSeats = [];
          for (const seatId of seatIds) {
            const seat = seatsById.get(seatId);
            if (!seat || seat.status !== "available") {
              throw new AppError(
                409,
                "SEAT_UNAVAILABLE",
                "Một hoặc nhiều ghế đã được giữ hoặc bán",
                [{ field: "seatIds", code: "SEAT_UNAVAILABLE" }],
              );
            }
            requestedSeats.push(seat);
          }

          const priceByKind = await repository.getActivePriceRulesMap(
            trx,
            showtime.cinemaId,
            showtime.format,
          );
          for (const seat of requestedSeats) {
            if (!priceByKind.has(seat.seatKind)) {
              throw new AppError(
                409,
                "PRICE_UNAVAILABLE",
                `Chưa cấu hình giá cho loại ghế ${seat.seatKind}`,
              );
            }
          }

          assertNoNewOrphanSeats(allSeats, {
            acquireSeatIds: seatIds,
            now: dbNow,
          });

          const holdId = randomUUID();
          const expiresAt = computeHoldExpiresAt(dbNow, showtime.startsAt);
          const guestCred = actor ? null : issueCredentialSafely("hold", holdId);

          const inserted = await repository.insertHold(trx, {
            id: holdId,
            showtimeId,
            customerId: actor ? actor.id : null,
            guestSecretHash: guestCred ? guestCred.tokenHash : null,
            guestSessionHash,
            expiresAt,
            status: "active",
            version: 1,
            actorKey,
            createKey: idempotencyKey,
            createHash,
          });

          const sortedSeatIds = [...seatIds].sort();
          await repository.updateSeatsToHeld(trx, {
            showtimeId,
            seatIds: sortedSeatIds,
            holdId: inserted.id,
            holdExpiresAt: expiresAt,
            bookingId: null,
          });

          return {
            id: inserted.id,
            showtimeId: inserted.showtimeId,
            seatIds: sortedSeatIds,
            version: inserted.version,
            expiresAt: inserted.expiresAt,
            holdToken: guestCred ? guestCred.token : null,
          };
        },
      );
    },

    // 2. PATCH /holds/:holdId
    async updateHold({
      holdId,
      actor = null,
      holdToken = null,
      seatIds,
      expectedVersion,
    }) {
      assertCheckoutRole(actor);
      if (!actor && !holdToken) {
        throw new AppError(
          401,
          "UNAUTHENTICATED",
          "Yêu cầu xác thực chủ phiên giữ ghế",
        );
      }

      const showtimeId = await repository.findHoldShowtimeId(holdId);
      if (!showtimeId) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy phiên giữ ghế");
      }

      return repository.withLockedShowtime(
        showtimeId,
        async ({ trx, showtime, dbNow }) => {
          let hold = await repository.lockHoldById(trx, holdId);
          assertHoldOwnership(hold, { actor, holdToken });

          await repository.expireStaleForShowtime(trx, showtimeId, dbNow);
          hold = await repository.lockHoldById(trx, holdId);

          if (
            hold.status === "expired" ||
            new Date(hold.expiresAt).getTime() <= dbNow.getTime()
          ) {
            throw new AppError(409, "HOLD_EXPIRED", "Phiên giữ ghế đã hết hạn");
          }
          if (hold.status !== "active") {
            throw new AppError(
              409,
              "HOLD_NOT_ACTIVE",
              "Phiên giữ ghế không còn ở trạng thái hoạt động",
            );
          }

          const allSeats = await repository.lockShowtimeSeats(trx, showtimeId);
          const seatsById = new Map(allSeats.map((s) => [s.seatId, s]));

          const currentSeatIds = allSeats
            .filter((s) => s.status === "held" && s.holdId === hold.id)
            .map((s) => s.seatId)
            .sort();
          const currentSet = new Set(currentSeatIds);
          const nextSeatIds = [...seatIds].sort();
          const nextSet = new Set(nextSeatIds);

          // Same seat set -> 200 OK no-op (do not bump version or extend TTL)
          const isSameSelection =
            currentSet.size === nextSet.size &&
            nextSeatIds.every((id) => currentSet.has(id));
          if (isSameSelection) {
            return {
              id: hold.id,
              showtimeId: hold.showtimeId,
              seatIds: currentSeatIds,
              version: hold.version,
              expiresAt: hold.expiresAt,
            };
          }

          if (expectedVersion !== hold.version) {
            throw new AppError(
              409,
              "HOLD_VERSION_CONFLICT",
              "Phiên giữ ghế đã thay đổi, vui lòng tải lại danh sách ghế",
            );
          }

          const toRelease = currentSeatIds.filter((id) => !nextSet.has(id));
          const toAcquire = nextSeatIds.filter((id) => !currentSet.has(id));

          for (const seatId of nextSeatIds) {
            const seat = seatsById.get(seatId);
            if (!seat) {
              throw new AppError(
                409,
                "SEAT_UNAVAILABLE",
                "Ghế không tồn tại trong kho suất chiếu",
              );
            }
            if (toAcquire.includes(seatId) && seat.status !== "available") {
              throw new AppError(
                409,
                "SEAT_UNAVAILABLE",
                "Một hoặc nhiều ghế mới đã được giữ hoặc bán",
              );
            }
          }

          const priceByKind = await repository.getActivePriceRulesMap(
            trx,
            showtime.cinemaId,
            showtime.format,
          );
          for (const seatId of nextSeatIds) {
            const seat = seatsById.get(seatId);
            if (!priceByKind.has(seat.seatKind)) {
              throw new AppError(
                409,
                "PRICE_UNAVAILABLE",
                `Chưa cấu hình giá cho loại ghế ${seat.seatKind}`,
              );
            }
          }

          assertNoNewOrphanSeats(allSeats, {
            releaseSeatIds: toRelease,
            acquireSeatIds: toAcquire,
            now: dbNow,
          });

          if (toRelease.length > 0) {
            await repository.releaseSeatsForHold(trx, {
              showtimeId,
              holdId: hold.id,
              seatIds: toRelease,
            });
          }
          if (toAcquire.length > 0) {
            await repository.updateSeatsToHeld(trx, {
              showtimeId,
              seatIds: toAcquire,
              holdId: hold.id,
              holdExpiresAt: new Date(hold.expiresAt),
              bookingId: null,
            });
          }

          const nextVersion = hold.version + 1;
          await repository.incrementHoldVersion(trx, hold.id, nextVersion);

          return {
            id: hold.id,
            showtimeId: hold.showtimeId,
            seatIds: nextSeatIds,
            version: nextVersion,
            expiresAt: hold.expiresAt,
          };
        },
      );
    },

    // 3. DELETE /holds/:holdId
    async releaseHold({ holdId, actor = null, holdToken = null }) {
      assertCheckoutRole(actor);
      if (!actor && !holdToken) {
        throw new AppError(
          401,
          "UNAUTHENTICATED",
          "Yêu cầu xác thực chủ phiên giữ ghế",
        );
      }

      const showtimeId = await repository.findHoldShowtimeId(holdId);
      if (!showtimeId) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy phiên giữ ghế");
      }

      return repository.withLockedShowtime(
        showtimeId,
        async ({ trx, dbNow }) => {
          let hold = await repository.lockHoldById(trx, holdId);
          assertHoldOwnership(hold, { actor, holdToken });

          await repository.expireStaleForShowtime(trx, showtimeId, dbNow);
          hold = await repository.lockHoldById(trx, holdId);

          if (hold.status === "converted") {
            throw new AppError(
              409,
              "HOLD_CONVERTED",
              "Phiên giữ ghế đã được chuyển thành đơn đặt vé",
            );
          }

          if (hold.status === "released" || hold.status === "expired") {
            return { id: hold.id, status: hold.status };
          }

          await repository.lockShowtimeSeats(trx, showtimeId);
          await repository.releaseSeatsForHold(trx, {
            showtimeId,
            holdId: hold.id,
          });
          await repository.updateHoldStatus(trx, hold.id, "released");

          return { id: hold.id, status: "released" };
        },
      );
    },

    // 4. POST /bookings
    async createBooking({
      actor = null,
      holdToken = null,
      holdId,
      holdVersion,
      combos = [],
      contact,
    }) {
      assertCheckoutRole(actor);
      if (!actor && !holdToken) {
        throw new AppError(
          401,
          "UNAUTHENTICATED",
          "Yêu cầu xác thực chủ phiên giữ ghế",
        );
      }

      const showtimeId = await repository.findHoldShowtimeId(holdId);
      if (!showtimeId) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy phiên giữ ghế");
      }

      return repository.withLockedShowtime(
        showtimeId,
        async ({ trx, showtime, dbNow }) => {
          let hold = await repository.lockHoldById(trx, holdId);
          assertHoldOwnership(hold, { actor, holdToken });

          await repository.expireStaleForShowtime(trx, showtimeId, dbNow);
          hold = await repository.lockHoldById(trx, holdId);

          // DB-02 booking idempotency via UNIQUE(hold_id)
          const existingBooking = await repository.lockBookingByHoldId(
            trx,
            hold.id,
          );
          if (existingBooking) {
            if (
              existingBooking.status === "pending_payment" ||
              existingBooking.status === "confirmed"
            ) {
              const existingCombos = await repository.findBookingCombos(
                trx,
                existingBooking.id,
              );
              const matches = isBookingPayloadMatchingSnapshot({
                incomingHoldVersion: holdVersion,
                holdVersion: hold.version,
                incomingContact: contact,
                existingContact: {
                  name: existingBooking.contactName,
                  email: existingBooking.contactEmail,
                  phone: existingBooking.contactPhone,
                },
                incomingCombos: combos,
                existingCombos,
              });

              if (!matches) {
                throw new AppError(
                  409,
                  "IDEMPOTENCY_MISMATCH",
                  "Thông tin đơn hàng không khớp với đơn đã tạo từ phiên giữ này",
                );
              }

              const existingSeats = await repository.findBookingSeats(
                trx,
                existingBooking.id,
              );
              const existingTickets =
                await ticketsService.findTicketsByBookingId(
                  trx,
                  existingBooking.id,
                );
              const ticketSubtotalVnd = existingSeats.reduce(
                (sum, s) => sum + s.priceVnd,
                0,
              );
              const comboSubtotalVnd = existingCombos.reduce(
                (sum, c) => sum + c.unitPriceVnd * c.quantity,
                0,
              );
              const bookingCode = actor
                ? null
                : issueCredentialSafely("booking", existingBooking.id).token;

              return {
                id: existingBooking.id,
                bookingCode,
                status: existingBooking.status,
                paymentRequired: existingBooking.status === "pending_payment",
                totalVnd: existingBooking.totalVnd,
                ticketSubtotalVnd,
                comboSubtotalVnd,
                expiresAt: existingBooking.expiresAt,
                ...(existingBooking.showtimeSnapshot && { showtime: { ...showtime, ...existingBooking.showtimeSnapshot } }),
                seats: existingSeats,
                combos: existingCombos,
                tickets: ticketsService.formatTicketsForOwner(
                  existingTickets,
                  existingBooking.status,
                ),
              };
            }

            throw new AppError(
              409,
              "HOLD_NOT_ACTIVE",
              "Đơn tạo từ phiên giữ này đã kết thúc",
            );
          }

          if (
            hold.status === "expired" ||
            new Date(hold.expiresAt).getTime() <= dbNow.getTime()
          ) {
            throw new AppError(409, "HOLD_EXPIRED", "Phiên giữ ghế đã hết hạn");
          }
          if (hold.status !== "active") {
            throw new AppError(
              409,
              "HOLD_NOT_ACTIVE",
              "Phiên giữ ghế không còn ở trạng thái hoạt động",
            );
          }
          if (holdVersion !== hold.version) {
            throw new AppError(
              409,
              "HOLD_VERSION_CONFLICT",
              "Danh sách ghế giữ đã thay đổi, vui lòng xác nhận lại",
            );
          }

          const allSeats = await repository.lockShowtimeSeats(trx, showtimeId);
          const heldSeats = allSeats.filter(
            (s) => s.status === "held" && s.holdId === hold.id,
          );
          if (heldSeats.length === 0) {
            throw new AppError(409, "HOLD_EXPIRED", "Không còn ghế nào thuộc phiên giữ");
          }

          const priceByKind = await repository.getActivePriceRulesMap(
            trx,
            showtime.cinemaId,
            showtime.format,
          );
          const combosById = await repository.getCombosMap(
            trx,
            showtime.cinemaId,
            combos.map((c) => c.comboId),
          );

          const pricing = calculateBookingPricing({
            seats: heldSeats,
            priceByKind,
            comboRequests: combos,
            combosById,
          });

          const normContact = normalizeContact(contact);
          const bookingId = randomUUID();
          const guestBookingCred = actor
            ? null
            : issueCredentialSafely("booking", bookingId);

          await repository.updateHoldStatus(trx, hold.id, "converted");

          const isFree = !pricing.paymentRequired;
          const bookingRow = await repository.insertBooking(trx, {
            id: bookingId,
            showtimeId,
            holdId: hold.id,
            userId: actor ? actor.id : null,
            bookingCodeHash: guestBookingCred ? guestBookingCred.tokenHash : null,
            contactName: normContact.name,
            contactEmail: normContact.email,
            contactPhone: normContact.phone,
            status: isFree ? "confirmed" : "pending_payment",
            totalVnd: pricing.totalVnd,
            expiresAt: new Date(hold.expiresAt),
            confirmedAt: isFree ? dbNow : null,
            cancelledAt: null,
            createdAt: dbNow,
          });

          await repository.insertBookingSeats(
            trx,
            bookingRow.id,
            showtimeId,
            pricing.seatSnapshots,
          );
          await repository.insertBookingCombos(
            trx,
            bookingRow.id,
            pricing.comboSnapshots,
          );

          const heldSeatIds = heldSeats.map((s) => s.seatId);

          if (isFree) {
            await repository.markBookingSeatsSold(trx, {
              showtimeId,
              bookingId: bookingRow.id,
              seatIds: heldSeatIds,
            });
            const { tickets } = await ticketsService.issueTicketsAndQueueEmail(
              trx,
              {
                bookingId: bookingRow.id,
                recipient: normContact.email,
                isGuest: !actor,
                seats: pricing.seatSnapshots,
                now: dbNow,
              },
            );

            return {
              id: bookingRow.id,
              bookingCode: guestBookingCred ? guestBookingCred.token : null,
              status: "confirmed",
              paymentRequired: false,
              totalVnd: 0,
              ticketSubtotalVnd: pricing.ticketSubtotalVnd,
              comboSubtotalVnd: pricing.comboSubtotalVnd,
              expiresAt: bookingRow.expiresAt,
              ...(bookingRow.showtimeSnapshot && { showtime: { ...showtime, ...bookingRow.showtimeSnapshot } }),
              seats: pricing.seatSnapshots,
              combos: pricing.comboSnapshots,
              tickets: ticketsService.formatTicketsForOwner(tickets, "confirmed"),
            };
          }

          await repository.updateSeatsToHeld(trx, {
            showtimeId,
            seatIds: heldSeatIds,
            holdId: hold.id,
            holdExpiresAt: new Date(hold.expiresAt),
            bookingId: bookingRow.id,
          });

          return {
            id: bookingRow.id,
            bookingCode: guestBookingCred ? guestBookingCred.token : null,
            status: "pending_payment",
            paymentRequired: true,
            totalVnd: pricing.totalVnd,
            ticketSubtotalVnd: pricing.ticketSubtotalVnd,
            comboSubtotalVnd: pricing.comboSubtotalVnd,
            expiresAt: bookingRow.expiresAt,
            ...(bookingRow.showtimeSnapshot && { showtime: { ...showtime, ...bookingRow.showtimeSnapshot } }),
            seats: pricing.seatSnapshots,
            combos: pricing.comboSnapshots,
            tickets: [],
          };
        },
      );
    },

    // 5. POST /bookings/lookup (Guest only)
    async lookupGuestBooking({ bookingCode }) {
      const codeHash = hashCredential(bookingCode);
      const found = await repository.findBookingByCodeHash(codeHash);

      if (
        !found ||
        found.userId !== null ||
        !verifyCredentialHash(bookingCode, found.bookingCodeHash)
      ) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn đặt vé");
      }

      const booking = await refreshBookingIfExpired(found);
      return buildBookingDetailView(booking, { masked: true, includeQr: true });
    },

    // 6. GET /me/bookings (Customer)
    async listCustomerBookings({ actor, page = 1, pageSize = 20, status }) {
      if (!actor || actor.role !== "customer") {
        throw new AppError(403, "FORBIDDEN", "Chỉ khách hàng được xem lịch sử đơn");
      }
      return repository.listCustomerBookings(actor.id, { page, pageSize, status });
    },

    // 7. GET /bookings/:bookingId (Customer owner)
    async getCustomerBooking({ actor, bookingId }) {
      if (!actor || actor.role !== "customer") {
        throw new AppError(403, "FORBIDDEN", "Chỉ khách hàng được xem chi tiết đơn");
      }
      const found = await repository.findBookingById(bookingId);
      if (!found || found.userId !== actor.id) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn đặt vé");
      }
      const booking = await refreshBookingIfExpired(found);
      return buildBookingDetailView(booking, { masked: false, includeQr: true });
    },

    // 8. POST /bookings/:bookingId/payments
    async initiatePayment({ actor = null, bookingCode = null, bookingId }) {
      assertCheckoutRole(actor);
      if (!actor && !bookingCode) {
        throw new AppError(
          401,
          "UNAUTHENTICATED",
          "Yêu cầu xác thực chủ đơn đặt vé",
        );
      }

      const showtimeId = await repository.findBookingShowtimeId(bookingId);
      if (!showtimeId) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn đặt vé");
      }

      const txResult = await repository.withLockedShowtime(
        showtimeId,
        async ({ trx, dbNow }) => {
          let booking = await repository.lockBookingById(trx, bookingId);
          assertBookingOwnership(booking, { actor, bookingCode });

          await repository.expireStaleForShowtime(trx, showtimeId, dbNow);
          booking = await repository.lockBookingById(trx, bookingId);

          if (
            booking.status !== "pending_payment" ||
            booking.totalVnd <= 0 ||
            dbNow.getTime() >= new Date(booking.expiresAt).getTime()
          ) {
            throw new AppError(
              409,
              "BOOKING_NOT_PAYABLE",
              "Đơn không ở trạng thái có thể thanh toán",
            );
          }

          const existingAttempt = await repository.lockPaymentAttemptByBookingId(
            trx,
            booking.id,
          );
          if (existingAttempt) {
            if (existingAttempt.externalPaymentId) {
              return {
                shouldCallGateway: false,
                statusCode: 201,
                data: {
                  paymentId: existingAttempt.id,
                  status: "pending",
                  checkoutPath: `/api/v1/bookings/${booking.id}/payments/${existingAttempt.id}/simulations`,
                },
              };
            }
            const existingOutbox = await repository.findPaymentCreateOutboxByBookingId?.(
              trx,
              booking.id,
            );
            if (existingOutbox?.status === "failed") {
              const claimed = repository.claimFailedPaymentCreateOutbox
                ? await repository.claimFailedPaymentCreateOutbox(trx, existingOutbox.id)
                : true;
              if (claimed) {
                return {
                  shouldCallGateway: true,
                  retryingFailedOutbox: true,
                  attemptId: existingAttempt.id,
                  outboxId: existingOutbox.id,
                  booking,
                };
              }
            }
            return {
              shouldCallGateway: false,
              statusCode: 202,
              data: {
                paymentId: existingAttempt.id,
                status: "processing",
              },
            };
          }

          const attemptId = randomUUID();
          await repository.insertPaymentAttempt(trx, {
            id: attemptId,
            bookingId: booking.id,
            externalPaymentId: null,
            amountVnd: booking.totalVnd,
            status: "pending",
            createdAt: dbNow,
            confirmedForBooking: false,
          });

          const outbox = await repository.insertOutboxEvent(trx, {
            kind: "payment.create",
            dedupKey: `payment_create:${booking.id}`,
            payload: {
              attemptRef: attemptId,
              bookingRef: booking.id,
              showtimeId,
              amountVnd: booking.totalVnd,
              currency: "VND",
              expiresAt: booking.expiresAt,
            },
            now: dbNow,
          });

          return {
            shouldCallGateway: true,
            attemptId,
            outboxId: outbox?.id ?? null,
            booking,
          };
        },
      );

      if (!txResult.shouldCallGateway) {
        return { statusCode: txResult.statusCode, data: txResult.data };
      }

      // Call Payment Service AFTER transaction commit (never hold DB tx across HTTP I/O)
      if (paymentClient) {
        try {
          const response = await paymentClient.createPayment({
            attemptRef: txResult.attemptId,
            bookingRef: txResult.booking.id,
            amountVnd: txResult.booking.totalVnd,
            currency: "VND",
            expiresAt: txResult.booking.expiresAt,
          });

          if (response.status >= 200 && response.status < 300 && response.data?.paymentId) {
            await repository.withLockedShowtime(showtimeId, async ({ trx }) => {
              const attempt = await repository.lockPaymentAttemptById(
                trx,
                txResult.attemptId,
              );
              if (attempt && !attempt.externalPaymentId) {
                await repository.updatePaymentAttempt(trx, attempt.id, {
                  external_payment_id: response.data.paymentId,
                });
              }
            });
            if (txResult.outboxId) {
              await repository.markOutboxSent(txResult.outboxId);
            }

            return {
              statusCode: 201,
              data: {
                paymentId: txResult.attemptId,
                status: "pending",
                checkoutPath: `/api/v1/bookings/${txResult.booking.id}/payments/${txResult.attemptId}/simulations`,
              },
            };
          }
        } catch {
          if (txResult.retryingFailedOutbox) {
            if (txResult.outboxId) {
              await repository.markOutboxFailed?.(txResult.outboxId, "PAYMENT_UNAVAILABLE");
            }
            throw new AppError(
              503,
              "PAYMENT_UNAVAILABLE",
              "Dịch vụ thanh toán tạm thời không khả dụng. Vui lòng thử lại sau.",
            );
          }
          // Leave outbox `pending` for worker retry; caller receives 202 processing.
        }
      }

      if (txResult.retryingFailedOutbox) {
        if (txResult.outboxId) {
          await repository.markOutboxFailed?.(txResult.outboxId, "PAYMENT_UNAVAILABLE");
        }
        throw new AppError(
          503,
          "PAYMENT_UNAVAILABLE",
          "Dịch vụ thanh toán tạm thời không khả dụng. Vui lòng thử lại sau.",
        );
      }

      return {
        statusCode: 202,
        data: {
          paymentId: txResult.attemptId,
          status: "processing",
        },
      };
    },

    // 9. POST /bookings/:bookingId/payments/:paymentId/simulations
    async simulatePayment({
      actor = null,
      bookingCode = null,
      bookingId,
      paymentId,
      outcome,
    }) {
      if (!simulationEnabled) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy tài nguyên");
      }

      assertCheckoutRole(actor);
      if (!actor && !bookingCode) {
        throw new AppError(
          401,
          "UNAUTHENTICATED",
          "Yêu cầu xác thực chủ đơn đặt vé",
        );
      }

      const showtimeId = await repository.findBookingShowtimeId(bookingId);
      if (!showtimeId) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn đặt vé");
      }

      const externalPaymentId = await repository.withLockedShowtime(
        showtimeId,
        async ({ trx, dbNow }) => {
          let booking = await repository.lockBookingById(trx, bookingId);
          assertBookingOwnership(booking, { actor, bookingCode });

          await repository.expireStaleForShowtime(trx, showtimeId, dbNow);
          booking = await repository.lockBookingById(trx, bookingId);

          if (
            booking.status !== "pending_payment" ||
            dbNow.getTime() >= new Date(booking.expiresAt).getTime()
          ) {
            throw new AppError(
              409,
              "BOOKING_NOT_PAYABLE",
              "Đơn không ở trạng thái có thể mô phỏng thanh toán",
            );
          }

          const attempt = await repository.lockPaymentAttemptByBookingId(
            trx,
            booking.id,
          );
          if (!attempt || attempt.id !== paymentId) {
            throw new AppError(
              404,
              "NOT_FOUND",
              "Không tìm thấy giao dịch thanh toán",
            );
          }
          if (!attempt.externalPaymentId) {
            throw new AppError(
              409,
              "PAYMENT_NOT_READY",
              "Giao dịch thanh toán chưa sẵn sàng để mô phỏng",
            );
          }
          if (attempt.status !== "pending") {
            throw new AppError(
              409,
              "PAYMENT_OUTCOME_CONFLICT",
              "Giao dịch thanh toán đã có kết quả cuối cùng",
            );
          }

          return attempt.externalPaymentId;
        },
      );

      if (paymentClient?.simulatePayment) {
        const res = await paymentClient.simulatePayment({
          paymentId: externalPaymentId,
          outcome,
        });
        if (res?.status === 409) {
          throw new AppError(
            409,
            "PAYMENT_OUTCOME_CONFLICT",
            "Kết quả mô phỏng xung đột với kết quả trước đó",
          );
        }
      }

      // 202 processing NEVER confirms booking directly; only verified webhook mutates booking state.
      return {
        paymentId,
        status: "processing",
      };
    },

    // 10. POST /bookings/:bookingId/cancellations
    async cancelBooking({ actor = null, bookingCode = null, bookingId }) {
      return executeCancellation({
        bookingId,
        actor,
        bookingCode,
        isAdmin: false,
        reason: null,
      });
    },

    // 11. GET /operations/bookings
    async listOperationsBookings({ actor, filters }) {
      const allowedCinemaId = cinemaScope(actor);
      const effectiveFilters = { ...filters };

      if (allowedCinemaId !== null) {
        if (
          effectiveFilters.cinemaId &&
          effectiveFilters.cinemaId !== allowedCinemaId
        ) {
          throw new AppError(
            403,
            "FORBIDDEN",
            "Không được xem danh sách đơn của rạp khác",
          );
        }
        effectiveFilters.cinemaId = allowedCinemaId;
      }

      return repository.listOperationsBookings(effectiveFilters);
    },

    // 12. GET /operations/bookings/:bookingId
    async getOperationsBooking({ actor, bookingId }) {
      cinemaScope(actor);
      const found = await repository.findBookingById(bookingId);
      if (!found) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn đặt vé");
      }

      const showtime = await repository.getShowtimeById(
        repository.db,
        found.showtimeId,
      );
      assertCinemaScope(actor, showtime?.cinemaId);

      const booking = await refreshBookingIfExpired(found);
      return buildBookingDetailView(booking, { masked: true, includeQr: false });
    },

    // 13. POST /operations/bookings/:bookingId/cancellations (Admin support cancel)
    async adminCancelBooking({ actor, bookingId, reason }) {
      return executeCancellation({
        bookingId,
        actor,
        bookingCode: null,
        isAdmin: true,
        reason,
      });
    },

    // 14. Verified Payment Webhook Business Handler (forwarded by N4 transport adapter)
    async handlePaymentEvent(event) {
      if (
        !event ||
        !event.eventId ||
        !event.type ||
        !event.paymentId ||
        !event.attemptRef ||
        !event.bookingRef ||
        !Number.isSafeInteger(event.amountVnd) ||
        event.amountVnd <= 0 ||
        event.currency !== "VND"
      ) {
        throw new AppError(
          409,
          "IDENTITY_MISMATCH",
          "Dữ liệu định danh sự kiện thanh toán không hợp lệ",
        );
      }

      const showtimeId = await repository.findBookingShowtimeId(event.bookingRef);
      if (!showtimeId) {
        throw new AppError(
          409,
          "IDENTITY_MISMATCH",
          "Không tìm thấy đơn tương ứng với sự kiện thanh toán",
        );
      }

      return repository.withLockedShowtime(
        showtimeId,
        async ({ trx, dbNow }) => {
          await repository.expireStaleForShowtime(trx, showtimeId, dbNow);

          const booking = await repository.lockBookingById(trx, event.bookingRef);
          let attempt = await repository.lockPaymentAttemptByBookingId(
            trx,
            event.bookingRef,
          );

          if (!booking || !attempt) {
            throw new AppError(
              409,
              "IDENTITY_MISMATCH",
              "Không tìm thấy giao dịch thanh toán khớp với đơn",
            );
          }

          // Strict economic identity check before any bind or mutation
          if (
            event.attemptRef !== attempt.id ||
            event.amountVnd !== attempt.amountVnd ||
            event.amountVnd !== booking.totalVnd
          ) {
            throw new AppError(
              409,
              "IDENTITY_MISMATCH",
              "Sai lệch mã tham chiếu hoặc số tiền sự kiện thanh toán",
            );
          }

          const payloadHash = hashPaymentEventPayload(event);
          const existingEvent = await repository.findProcessedPaymentEvent(
            trx,
            event.eventId,
          );
          if (existingEvent) {
            if (existingEvent.payload_hash === payloadHash) {
              return { status: 200, duplicate: true };
            }
            throw new AppError(
              409,
              "IDEMPOTENCY_MISMATCH",
              "Sự kiện trùng eventId nhưng khác payload",
            );
          }

          const recordedDupHash = repository.findDuplicatePaymentEventHash
            ? await repository.findDuplicatePaymentEventHash(
                trx,
                attempt.id,
                event.eventId,
              )
            : null;
          if (recordedDupHash !== null) {
            if (recordedDupHash === payloadHash) {
              return { status: 200, duplicate: true };
            }
            throw new AppError(
              409,
              "IDEMPOTENCY_MISMATCH",
              "Sự kiện trùng eventId nhưng khác payload",
            );
          }

          // Early webhook race: bind external_payment_id if currently NULL and all refs/amount matched
          if (attempt.externalPaymentId === null) {
            attempt = await repository.updatePaymentAttempt(trx, attempt.id, {
              external_payment_id: event.paymentId,
            });
          } else if (attempt.externalPaymentId !== event.paymentId) {
            throw new AppError(
              409,
              "IDENTITY_MISMATCH",
              "Mã thanh toán không khớp với giao dịch đã gắn cho đơn",
            );
          }

          if (event.type === "payment.failed") {
            await repository.insertProcessedPaymentEvent(trx, {
              eventId: event.eventId,
              paymentAttemptId: attempt.id,
              kind: "payment.failed",
              payload: event,
              payloadHash,
              paymentId: event.paymentId,
              amountVnd: event.amountVnd,
              currency: event.currency,
              occurredAt: event.occurredAt,
              processedAt: dbNow,
            });

            if (booking.status === "pending_payment") {
              await repository.updatePaymentAttempt(trx, attempt.id, {
                status: "failed",
              });
              await repository.updateBooking(trx, booking.id, {
                status: "payment_failed",
                failure_reason: event.reason ?? "PAYMENT_FAILED",
              });
              await repository.releaseSeatsForBooking(trx, {
                showtimeId,
                bookingId: booking.id,
                fromStatus: "held",
              });
            }

            return { status: 200, processed: true, outcome: "payment_failed" };
          }

          if (event.type === "payment.succeeded") {
            // Consistent duplicate success (same bookingRef/attemptRef/paymentId/amountVnd/currency)
            // returns 200 no-op even with a new eventId — never issues extra tickets or double refunds.
            if (attempt.status === "succeeded" || attempt.status === "refunded") {
              if (repository.recordDuplicatePaymentEventHash) {
                await repository.recordDuplicatePaymentEventHash(trx, {
                  paymentAttemptId: attempt.id,
                  kind: "payment.succeeded",
                  eventId: event.eventId,
                  payloadHash,
                });
              }
              return { status: 200, duplicate: true };
            }

            const allSeats = await repository.lockShowtimeSeats(trx, showtimeId);
            const bookingSeats = await repository.findBookingSeats(trx, booking.id);
            const seatsById = new Map(allSeats.map((s) => [s.seatId, s]));

            const ownsAllHeldSeats =
              bookingSeats.length > 0 &&
              bookingSeats.every((bs) => {
                const seat = seatsById.get(bs.seatId);
                return (
                  seat &&
                  seat.status === "held" &&
                  seat.bookingId === booking.id
                );
              });

            const canConfirm =
              booking.status === "pending_payment" &&
              dbNow.getTime() < new Date(booking.expiresAt).getTime() &&
              ownsAllHeldSeats;

            await repository.insertProcessedPaymentEvent(trx, {
              eventId: event.eventId,
              paymentAttemptId: attempt.id,
              kind: "payment.succeeded",
              payload: event,
              payloadHash,
              paymentId: event.paymentId,
              amountVnd: event.amountVnd,
              currency: event.currency,
              occurredAt: event.occurredAt,
              processedAt: dbNow,
            });

            if (canConfirm) {
              await repository.updatePaymentAttempt(trx, attempt.id, {
                status: "succeeded",
                confirmed_for_booking: true,
              });
              await repository.updateBooking(trx, booking.id, {
                status: "confirmed",
                confirmed_at: dbNow,
              });
              await repository.markBookingSeatsSold(trx, {
                showtimeId,
                bookingId: booking.id,
                seatIds: bookingSeats.map((bs) => bs.seatId),
              });
              await ticketsService.issueTicketsAndQueueEmail(trx, {
                bookingId: booking.id,
                recipient: booking.contactEmail,
                isGuest: booking.userId === null,
                seats: bookingSeats,
                now: dbNow,
              });

              return { status: 200, processed: true, outcome: "confirmed" };
            }

            // Late payment: record revenue, queue full late_payment refund, DO NOT issue tickets or touch seats
            await repository.updatePaymentAttempt(trx, attempt.id, {
              status: "succeeded",
              confirmed_for_booking: false,
            });
            await repository.insertOutboxEvent(trx, {
              kind: "payment.refund",
              dedupKey: `refund:late_payment:${booking.id}`,
              payload: {
                bookingId: booking.id,
                paymentId: event.paymentId,
                attemptRef: attempt.id,
                amountVnd: attempt.amountVnd,
                currency: "VND",
                reason: "late_payment",
              },
              now: dbNow,
            });

            return {
              status: 200,
              processed: true,
              outcome: "late_payment_refund_queued",
            };
          }

          if (event.type === "refund.succeeded") {
            if (
              !event.refundId ||
              !event.refundRef ||
              !VALID_REFUND_REASONS.has(event.reason) ||
              (attempt.status !== "succeeded" && attempt.status !== "refunded")
            ) {
              throw new AppError(
                409,
                "IDENTITY_MISMATCH",
                "Sự kiện hoàn tiền không khớp trạng thái giao dịch hoặc thiếu định danh hợp lệ",
              );
            }

            const refundOutbox = await repository.findRefundOutboxById(
              trx,
              event.refundRef,
            );
            if (
              !refundOutbox ||
              refundOutbox.kind !== "payment.refund" ||
              refundOutbox.payload?.bookingId !== booking.id ||
              refundOutbox.payload?.attemptRef !== attempt.id ||
              refundOutbox.payload?.reason !== event.reason ||
              refundOutbox.payload?.paymentId !== event.paymentId ||
              refundOutbox.payload?.amountVnd !== event.amountVnd
            ) {
              throw new AppError(
                409,
                "IDENTITY_MISMATCH",
                "Mã tham chiếu hoặc lý do hoàn tiền không khớp với yêu cầu hoàn tiền ban đầu",
              );
            }

            // Duplicate refund.succeeded with a new eventId: allow 200 no-op ONLY if the exact
            // refund identity matches the already-processed refund.succeeded row; otherwise 409.
            if (attempt.status === "refunded") {
              const priorRefund = repository.findProcessedEventByAttemptAndKind
                ? await repository.findProcessedEventByAttemptAndKind(
                    trx,
                    attempt.id,
                    "refund.succeeded",
                  )
                : null;
              if (
                priorRefund &&
                priorRefund.refund_id === event.refundId &&
                priorRefund.refund_ref === event.refundRef &&
                priorRefund.reason === event.reason &&
                priorRefund.payment_id === event.paymentId &&
                Number(priorRefund.amount_vnd) === event.amountVnd &&
                priorRefund.currency === event.currency
              ) {
                if (repository.recordDuplicatePaymentEventHash) {
                  await repository.recordDuplicatePaymentEventHash(trx, {
                    paymentAttemptId: attempt.id,
                    kind: "refund.succeeded",
                    eventId: event.eventId,
                    payloadHash,
                  });
                }
                return { status: 200, duplicate: true };
              }
              throw new AppError(
                409,
                "IDENTITY_MISMATCH",
                "Sự kiện hoàn tiền trùng lặp không khớp định danh hoàn tiền đã xử lý",
              );
            }

            await repository.insertProcessedPaymentEvent(trx, {
              eventId: event.eventId,
              paymentAttemptId: attempt.id,
              kind: "refund.succeeded",
              payload: event,
              payloadHash,
              paymentId: event.paymentId,
              refundId: event.refundId,
              refundRef: event.refundRef,
              reason: event.reason,
              amountVnd: event.amountVnd,
              currency: event.currency,
              occurredAt: event.occurredAt,
              processedAt: dbNow,
            });

            await repository.updatePaymentAttempt(trx, attempt.id, {
              status: "refunded",
            });

            // Only booking_cancellation refund completes cancellation & releases sold seats.
            // late_payment refund MUST NEVER release seats belonging to another customer.
            if (
              event.reason === "booking_cancellation" &&
              booking.status === "cancellation_pending"
            ) {
              await repository.updateBooking(trx, booking.id, {
                status: "cancelled",
                cancelled_at: dbNow,
              });
              await repository.releaseSeatsForBooking(trx, {
                showtimeId,
                bookingId: booking.id,
                fromStatus: "sold",
              });
            }

            return { status: 200, processed: true, outcome: "refunded" };
          }

          if (event.type === "refund.failed") {
            if (
              !event.refundId ||
              !event.refundRef ||
              !VALID_REFUND_REASONS.has(event.reason) ||
              attempt.status !== "succeeded"
            ) {
              throw new AppError(
                409,
                "IDENTITY_MISMATCH",
                "Sự kiện hoàn tiền thất bại không khớp trạng thái giao dịch hoặc thiếu định danh hợp lệ",
              );
            }

            const refundOutbox = await repository.findRefundOutboxById(
              trx,
              event.refundRef,
            );
            if (
              !refundOutbox ||
              refundOutbox.kind !== "payment.refund" ||
              refundOutbox.payload?.bookingId !== booking.id ||
              refundOutbox.payload?.attemptRef !== attempt.id ||
              refundOutbox.payload?.reason !== event.reason ||
              refundOutbox.payload?.paymentId !== event.paymentId ||
              refundOutbox.payload?.amountVnd !== event.amountVnd
            ) {
              throw new AppError(
                409,
                "IDENTITY_MISMATCH",
                "Mã tham chiếu hoặc lý do hoàn tiền thất bại không khớp với yêu cầu hoàn tiền ban đầu",
              );
            }

            await repository.insertProcessedPaymentEvent(trx, {
              eventId: event.eventId,
              paymentAttemptId: attempt.id,
              kind: "refund.failed",
              payload: event,
              payloadHash,
              paymentId: event.paymentId,
              refundId: event.refundId,
              refundRef: event.refundRef,
              reason: event.reason,
              amountVnd: event.amountVnd,
              currency: event.currency,
              occurredAt: event.occurredAt,
              processedAt: dbNow,
            });

            // Terminal in project scope: booking stays cancellation_pending, seats stay sold,
            // tickets stay void, payment attempt is NOT marked refunded, no second refund created.
            return {
              status: 200,
              processed: true,
              outcome: "refund_failed_terminal",
            };
          }

          throw new AppError(
            409,
            "IDENTITY_MISMATCH",
            "Loại sự kiện thanh toán không được hỗ trợ",
          );
        },
      );
    },
  };
}
