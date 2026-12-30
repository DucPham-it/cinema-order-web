import { randomUUID } from "node:crypto";
import {
  PAYMENT_CREATE_CLAIM_SECONDS,
  PAYMENT_MANUAL_COOLDOWN_SECONDS,
  PAYMENT_MANUAL_MAX_RETRIES,
} from "./payment-create.js";

function toIso(value) {
  if (value == null) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapShowtimeRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    movieId: row.movie_id,
    cinemaId: row.cinema_id,
    auditoriumId: row.auditorium_id,
    startsAt: toIso(row.starts_at),
    endsAt: toIso(row.ends_at),
    format: row.format,
    status: row.status,
  };
}

function mapHoldRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    showtimeId: row.showtime_id,
    customerId: row.customer_id,
    guestSecretHash: row.guest_secret_hash,
    guestSessionHash: row.guest_session_hash,
    expiresAt: toIso(row.expires_at),
    status: row.status,
    version: Number(row.version),
    actorKey: row.actor_key,
    createKey: row.create_key,
    createHash: row.create_hash,
  };
}

function mapBookingRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    showtimeId: row.showtime_id,
    holdId: row.hold_id,
    userId: row.user_id,
    showtimeSnapshot: row.starts_at_snapshot == null ? null : {
      movieTitle: row.movie_title_snapshot,
      cinemaName: row.cinema_name_snapshot,
      auditoriumName: row.auditorium_name_snapshot,
      startsAt: toIso(row.starts_at_snapshot),
    },
    bookingCodeHash: row.booking_code_hash,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    status: row.status,
    totalVnd: Number(row.total_vnd),
    expiresAt: toIso(row.expires_at),
    isOverdue: row.is_overdue,
    confirmedAt: toIso(row.confirmed_at),
    cancelledAt: toIso(row.cancelled_at),
    createdAt: toIso(row.created_at),
    failureReason: row.failure_reason ?? null,
    cancellationRequestedAt: toIso(row.cancellation_requested_at),
    cancellationReason: row.cancellation_reason ?? null,
    cancelledByUserId: row.cancelled_by_user_id ?? null,
  };
}

function mapSeatRow(row) {
  return {
    showtimeId: row.showtime_id,
    seatId: row.seat_id,
    auditoriumId: row.auditorium_id,
    rowLabel: row.row_label,
    seatNumber: Number(row.seat_number),
    segmentNo: Number(row.segment_no),
    seatKind: row.seat_kind,
    x: Number(row.x),
    y: Number(row.y),
    status: row.status,
    holdId: row.hold_id,
    holdExpiresAt: toIso(row.hold_expires_at),
    bookingId: row.booking_id,
  };
}

function mapAttemptRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    bookingId: row.booking_id,
    externalPaymentId: row.external_payment_id,
    amountVnd: Number(row.amount_vnd),
    status: row.status,
    createdAt: toIso(row.created_at),
    confirmedForBooking: Boolean(row.confirmed_for_booking),
  };
}

async function recoverExpiredPaymentClaims(trx, dedupKey) {
  const jobs = trx.withSchema("cinema_core").from("outbox_events")
    .where({ kind: "payment.create", status: "processing" })
    .where("payment_claim_until", "<=", trx.raw("clock_timestamp()"));
  if (dedupKey) jobs.where("dedup_key", dedupKey);
  await jobs.update({
    status: trx.raw("CASE WHEN manual_retries > 0 THEN 'failed' ELSE 'pending' END"),
    payment_claim_until: null,
    last_error_code: trx.raw("COALESCE(last_error_code, 'PAYMENT_ABORTED')"),
  });
}

export function createBookingRepository(db, { publishSeatUpdate = () => {} } = {}) {
  const from = (trxOrDb, table) =>
    trxOrDb.withSchema("cinema_core").from(table);

  const seatChanges = new WeakMap();
  function recordSeatChange(trx, showtimeId, updated) {
    if (updated > 0) seatChanges.get(trx)?.add(showtimeId.toLowerCase());
  }

  return {
    db,

    // --- Routing Lookups (read-only before acquiring showtime lock) ---

    async findHoldShowtimeId(holdId) {
      const row = await from(db, "seat_holds")
        .where({ id: holdId })
        .first("showtime_id");
      return row?.showtime_id ?? null;
    },

    async findBookingShowtimeId(bookingId) {
      const row = await from(db, "bookings")
        .where({ id: bookingId })
        .first("showtime_id");
      return row?.showtime_id ?? null;
    },

    async findBookingByCodeHash(bookingCodeHash) {
      const row = await from(db, "bookings")
        .where({ booking_code_hash: bookingCodeHash })
        .first(
          "*",
          db.raw(
            "expires_at <= statement_timestamp() AS is_overdue",
          ),
        );

      return mapBookingRow(row);
    },

    async findBookingById(bookingId) {
      const row = await from(db, "bookings")
        .where({ id: bookingId })
        .first(
          "*",
          db.raw(
            "expires_at <= statement_timestamp() AS is_overdue",
          ),
        );

      return mapBookingRow(row);
    },

    async getShowtimeById(trxOrDb, showtimeId) {
      const row = await from(trxOrDb, "showtimes as s")
        .join("auditoriums as a", "a.id", "s.auditorium_id")
        .where("s.id", showtimeId)
        .first({
          id: "s.id",
          movie_id: "s.movie_id",
          cinema_id: "a.cinema_id",
          auditorium_id: "s.auditorium_id",
          starts_at: "s.starts_at",
          ends_at: "s.ends_at",
          format: "s.format",
          status: "s.status",
        });
      return mapShowtimeRow(row);
    },

    // --- Step 1 Lock: Showtime FOR UPDATE + DB clock_timestamp() ---

    async withLockedShowtime(showtimeId, operation) {
      const changed = new Set();
      const value = await db.transaction(async (trx) => {
        seatChanges.set(trx, changed);
        // Sample PostgreSQL time after any wait for the showtime lock.
        const result = await trx.raw(
          `WITH locked_showtime AS MATERIALIZED (
             SELECT s.id, s.movie_id, a.cinema_id, s.auditorium_id,
                    s.format, s.starts_at, s.ends_at, s.status
             FROM cinema_core.showtimes s
             JOIN cinema_core.auditoriums a ON a.id = s.auditorium_id
             WHERE s.id = ?
             FOR UPDATE OF s
           )
           SELECT *, clock_timestamp() AS db_now
           FROM locked_showtime`,
          [showtimeId],
        );
        const row = result.rows?.[0] ?? null;
        const showtime = mapShowtimeRow(row);
        const dbNow = row ? new Date(row.db_now) : new Date();
        return operation({ trx, showtime, dbNow });
      });
      for (const id of changed) {
        const logFailure = () => console.warn("Seat update publication failed after commit");
        try {
          Promise.resolve(publishSeatUpdate(id)).catch(logFailure);
        } catch {
          logFailure();
        }
      }
      return value;
    },

    // --- Lazy Expiry Cleanup under Showtime Lock ---

    async expireStaleForShowtime(trx, showtimeId, dbNow) {
      const expiredHolds = await from(trx, "seat_holds")
        .where({ showtime_id: showtimeId, status: "active" })
        .andWhere("expires_at", "<=", dbNow)
        .orderBy("id", "asc")
        .forUpdate()
        .select("id");

      if (expiredHolds.length > 0) {
        const holdIds = expiredHolds.map((h) => h.id);
        await from(trx, "seat_holds")
          .whereIn("id", holdIds)
          .update({ status: "expired" });

        const updated = await from(trx, "showtime_seats")
          .where({ showtime_id: showtimeId, status: "held" })
          .whereIn("hold_id", holdIds)
          .update({
            status: "available",
            hold_id: null,
            hold_expires_at: null,
            booking_id: null,
          });
        recordSeatChange(trx, showtimeId, updated);
      }

      const expiredBookings = await from(trx, "bookings")
        .where({ showtime_id: showtimeId, status: "pending_payment" })
        .andWhere("expires_at", "<=", dbNow)
        .orderBy("id", "asc")
        .forUpdate()
        .select("id");

      if (expiredBookings.length > 0) {
        const bookingIds = expiredBookings.map((b) => b.id);
        await from(trx, "bookings")
          .whereIn("id", bookingIds)
          .update({ status: "expired" });

        const updated = await from(trx, "showtime_seats")
          .where({ showtime_id: showtimeId, status: "held" })
          .whereIn("booking_id", bookingIds)
          .update({
            status: "available",
            hold_id: null,
            hold_expires_at: null,
            booking_id: null,
          });
        recordSeatChange(trx, showtimeId, updated);
      }
    },

    // --- Step 2 Lock: seat_holds ---

    async lockHoldById(trx, holdId) {
      const row = await from(trx, "seat_holds")
        .where({ id: holdId })
        .forUpdate()
        .first();
      return mapHoldRow(row);
    },

    async findHoldByIdempotencyKey(trx, { actorKey, showtimeId, createKey }) {
      const row = await from(trx, "seat_holds")
        .where({
          actor_key: actorKey,
          showtime_id: showtimeId,
          create_key: createKey,
        })
        .forUpdate()
        .first();
      return mapHoldRow(row);
    },

    async hasActiveHoldOrPendingBookingForActor(trx, { showtimeId, actorKey, dbNow }) {
      const activeHold = await from(trx, "seat_holds")
        .where({
          showtime_id: showtimeId,
          actor_key: actorKey,
          status: "active",
        })
        .andWhere("expires_at", ">", dbNow)
        .first("id");

      if (activeHold) return true;

      const pendingBooking = await from(trx, "bookings as b")
        .join("seat_holds as h", "h.id", "b.hold_id")
        .where({
          "b.showtime_id": showtimeId,
          "h.actor_key": actorKey,
          "b.status": "pending_payment",
        })
        .andWhere("b.expires_at", ">", dbNow)
        .first("b.id");

      return Boolean(pendingBooking);
    },

    async insertHold(trx, hold) {
      const [row] = await from(trx, "seat_holds")
        .insert({
          id: hold.id,
          showtime_id: hold.showtimeId,
          customer_id: hold.customerId,
          guest_secret_hash: hold.guestSecretHash,
          guest_session_hash: hold.guestSessionHash,
          expires_at: hold.expiresAt,
          status: hold.status,
          version: hold.version,
          actor_key: hold.actorKey,
          create_key: hold.createKey,
          create_hash: hold.createHash,
        })
        .returning("*");
      return mapHoldRow(row);
    },

    async updateHoldStatus(trx, holdId, status) {
      await from(trx, "seat_holds").where({ id: holdId }).update({ status });
    },

    async incrementHoldVersion(trx, holdId, nextVersion) {
      await from(trx, "seat_holds")
        .where({ id: holdId })
        .update({ version: nextVersion });
    },

    // --- Step 3 Lock: bookings ---

    async lockBookingById(trx, bookingId) {
      const row = await from(trx, "bookings")
        .where({ id: bookingId })
        .forUpdate()
        .first();
      return mapBookingRow(row);
    },

    async lockBookingByHoldId(trx, holdId) {
      const row = await from(trx, "bookings")
        .where({ hold_id: holdId })
        .forUpdate()
        .first();
      return mapBookingRow(row);
    },

    async insertBooking(trx, booking) {
      const [row] = await from(trx, "bookings")
        .insert({
          id: booking.id,
          showtime_id: booking.showtimeId,
          hold_id: booking.holdId,
          user_id: booking.userId,
          booking_code_hash: booking.bookingCodeHash,
          contact_name: booking.contactName,
          contact_email: booking.contactEmail,
          contact_phone: booking.contactPhone,
          status: booking.status,
          total_vnd: booking.totalVnd,
          expires_at: booking.expiresAt,
          confirmed_at: booking.confirmedAt ?? null,
          cancelled_at: booking.cancelledAt ?? null,
          created_at: booking.createdAt,
          failure_reason: booking.failureReason ?? null,
          cancellation_requested_at: booking.cancellationRequestedAt ?? null,
          cancellation_reason: booking.cancellationReason ?? null,
          cancelled_by_user_id: booking.cancelledByUserId ?? null,
        })
        .returning("*");
      return mapBookingRow(row);
    },

    async updateBooking(trx, bookingId, patch) {
      const [row] = await from(trx, "bookings")
        .where({ id: bookingId })
        .update(patch)
        .returning("*");
      return mapBookingRow(row);
    },

    async insertBookingSeats(trx, bookingId, showtimeId, seatSnapshots) {
      await from(trx, "booking_seats").insert(
        seatSnapshots.map((seat) => ({
          booking_id: bookingId,
          showtime_id: showtimeId,
          seat_id: seat.seatId,
          seat_label: seat.seatLabel,
          seat_kind: seat.seatKind,
          price_vnd: seat.priceVnd,
        })),
      );
    },

    async findBookingSeats(trxOrDb, bookingId) {
      const rows = await from(trxOrDb, "booking_seats")
        .where({ booking_id: bookingId })
        .orderBy("seat_label", "asc")
        .select({
          seatId: "seat_id",
          seatLabel: "seat_label",
          seatKind: "seat_kind",
          priceVnd: "price_vnd",
        });
      return rows.map((r) => ({ ...r, priceVnd: Number(r.priceVnd) }));
    },

    async insertBookingCombos(trx, bookingId, comboSnapshots) {
      if (!comboSnapshots.length) return;
      await from(trx, "booking_combos").insert(
        comboSnapshots.map((combo) => ({
          booking_id: bookingId,
          combo_id: combo.comboId,
          name: combo.name,
          unit_price_vnd: combo.unitPriceVnd,
          quantity: combo.quantity,
        })),
      );
    },

    async findBookingCombos(trxOrDb, bookingId) {
      const rows = await from(trxOrDb, "booking_combos")
        .where({ booking_id: bookingId })
        .orderBy("combo_id", "asc")
        .select({
          comboId: "combo_id",
          name: "name",
          unitPriceVnd: "unit_price_vnd",
          quantity: "quantity",
        });
      return rows.map((r) => ({
        ...r,
        unitPriceVnd: Number(r.unitPriceVnd),
        quantity: Number(r.quantity),
      }));
    },

    // --- Step 4 Lock: payment_attempts & processed_payment_events ---

    async lockPaymentAttemptByBookingId(trx, bookingId) {
      const row = await from(trx, "payment_attempts")
        .where({ booking_id: bookingId })
        .forUpdate()
        .first();
      return mapAttemptRow(row);
    },

    async lockPaymentAttemptById(trx, attemptId) {
      const row = await from(trx, "payment_attempts")
        .where({ id: attemptId })
        .forUpdate()
        .first();
      return mapAttemptRow(row);
    },

    async insertPaymentAttempt(trx, attempt) {
      const [row] = await from(trx, "payment_attempts")
        .insert({
          id: attempt.id,
          booking_id: attempt.bookingId,
          external_payment_id: attempt.externalPaymentId ?? null,
          amount_vnd: attempt.amountVnd,
          status: attempt.status,
          created_at: attempt.createdAt,
          confirmed_for_booking: attempt.confirmedForBooking ?? false,
        })
        .returning("*");
      return mapAttemptRow(row);
    },

    async updatePaymentAttempt(trx, attemptId, patch) {
      const [row] = await from(trx, "payment_attempts")
        .where({ id: attemptId })
        .update(patch)
        .returning("*");
      return mapAttemptRow(row);
    },

    async findProcessedPaymentEvent(trx, eventId) {
      return from(trx, "processed_payment_events")
        .where({ event_id: eventId })
        .first();
    },

    async findProcessedEventByAttemptAndKind(trx, paymentAttemptId, kind) {
      return from(trx, "processed_payment_events")
        .where({ payment_attempt_id: paymentAttemptId, kind })
        .first();
    },

    async findDuplicatePaymentEventHash(trx, paymentAttemptId, eventId) {
      const row = await from(trx, "processed_payment_events")
        .where({ payment_attempt_id: paymentAttemptId })
        .whereRaw("(payload -> '_duplicateEventHashes' ->> ?) IS NOT NULL", [eventId])
        .select(trx.raw("payload -> '_duplicateEventHashes' ->> ? AS payload_hash", [eventId]))
        .first();
      return row?.payload_hash ?? null;
    },

    async recordDuplicatePaymentEventHash(
      trx,
      { paymentAttemptId, kind, eventId, payloadHash },
    ) {
      await from(trx, "processed_payment_events")
        .where({ payment_attempt_id: paymentAttemptId, kind })
        .update({
          payload: trx.raw(
            "jsonb_set(COALESCE(payload, '{}'::jsonb), '{_duplicateEventHashes}', COALESCE(payload -> '_duplicateEventHashes', '{}'::jsonb) || jsonb_build_object(?::text, ?::text), true)",
            [eventId, payloadHash],
          ),
        });
    },

    async insertProcessedPaymentEvent(trx, eventRecord) {
      await from(trx, "processed_payment_events").insert({
        event_id: eventRecord.eventId,
        payment_attempt_id: eventRecord.paymentAttemptId,
        kind: eventRecord.kind,
        payload: eventRecord.payload,
        payload_hash: eventRecord.payloadHash,
        payment_id: eventRecord.paymentId,
        refund_id: eventRecord.refundId ?? null,
        refund_ref: eventRecord.refundRef ?? null,
        reason: eventRecord.reason ?? null,
        amount_vnd: eventRecord.amountVnd,
        currency: eventRecord.currency ?? "VND",
        occurred_at: eventRecord.occurredAt,
        processed_at: eventRecord.processedAt,
      });
    },

    // --- Step 5 Lock: showtime_seats (ORDER BY seat_id ASC FOR UPDATE) ---

    async lockShowtimeSeats(trx, showtimeId) {
      const rows = await from(trx, "showtime_seats")
        .where({ showtime_id: showtimeId })
        .orderBy("seat_id", "asc")
        .forUpdate()
        .select("*");
      return rows.map(mapSeatRow);
    },

    async updateSeatsToHeld(trx, { showtimeId, seatIds, holdId, holdExpiresAt, bookingId = null }) {
      if (!seatIds.length) return;
      const updated = await from(trx, "showtime_seats")
        .where({ showtime_id: showtimeId })
        .whereIn("seat_id", seatIds)
        .update({
          status: "held",
          hold_id: holdId,
          hold_expires_at: holdExpiresAt,
          booking_id: bookingId,
        });
      // Pending booking creation only links already-held seats with the same expiry.
      if (bookingId === null) recordSeatChange(trx, showtimeId, updated);
    },

    async releaseSeatsForHold(trx, { showtimeId, holdId, seatIds = null }) {
      let query = from(trx, "showtime_seats").where({
        showtime_id: showtimeId,
        hold_id: holdId,
        status: "held",
      });
      if (seatIds) {
        if (!seatIds.length) return;
        query = query.whereIn("seat_id", seatIds);
      }
      const updated = await query.update({
        status: "available",
        hold_id: null,
        hold_expires_at: null,
        booking_id: null,
      });
      recordSeatChange(trx, showtimeId, updated);
    },

    async releaseSeatsForBooking(trx, { showtimeId, bookingId, fromStatus }) {
      const updated = await from(trx, "showtime_seats")
        .where({
          showtime_id: showtimeId,
          booking_id: bookingId,
          status: fromStatus,
        })
        .update({
          status: "available",
          hold_id: null,
          hold_expires_at: null,
          booking_id: null,
        });
      recordSeatChange(trx, showtimeId, updated);
    },

    async markBookingSeatsSold(trx, { showtimeId, bookingId, seatIds }) {
      const updated = await from(trx, "showtime_seats")
        .where({ showtime_id: showtimeId })
        .whereIn("seat_id", seatIds)
        .update({
          status: "sold",
          hold_id: null,
          hold_expires_at: null,
          booking_id: bookingId,
        });
      recordSeatChange(trx, showtimeId, updated);
    },

    // --- Pricing & Combos ---

    async getActivePriceRulesMap(trx, cinemaId, format) {
      const rows = await from(trx, "price_rules")
        .where({ cinema_id: cinemaId, format, active: true })
        .select(["seat_kind", "amount_vnd"]);
      return new Map(rows.map((r) => [r.seat_kind, Number(r.amount_vnd)]));
    },

    async getCombosMap(trx, cinemaId, comboIds) {
      if (!comboIds.length) return new Map();
      const rows = await from(trx, "combos")
        .where({ cinema_id: cinemaId })
        .whereIn("id", comboIds)
        .orderBy("id").forShare()
        .select(["id", "name", "price_vnd", "active"]);
      return new Map(
        rows.map((r) => [
          r.id,
          {
            id: r.id,
            name: r.name,
            priceVnd: Number(r.price_vnd),
            active: Boolean(r.active),
          },
        ]),
      );
    },

    // --- Listing Queries ---

    async listCustomerBookings(userId, { page = 1, pageSize = 20, status }) {
      return db.transaction(async (trx) => {
        const source = from(trx, "bookings as b").where({ "b.user_id": userId })
          .select("b.id", "b.showtime_id", "b.total_vnd", "b.created_at", "b.expires_at",
            "b.starts_at_snapshot", "b.movie_title_snapshot", "b.cinema_name_snapshot",
            trx.raw(`CASE WHEN b.status = 'pending_payment' AND b.expires_at <= CURRENT_TIMESTAMP
                          THEN 'expired' ELSE b.status END AS status`));
        const base = trx.from(source.as("listed"));
        if (status) base.where("listed.status", status);

        const [{ count }] = await base.clone().count({ count: "*" });
        const rows = await base
          .orderBy([{ column: "created_at", order: "desc" }, { column: "id", order: "desc" }])
          .limit(pageSize)
          .offset((page - 1) * pageSize);
        const bookedSeats = rows.length > 0
          ? await from(trx, "booking_seats")
            .whereIn("booking_id", rows.map(row => row.id))
            .orderBy("seat_label")
            .select("booking_id", "seat_label")
          : [];
        const seatsByBooking = Map.groupBy(bookedSeats, seat => seat.booking_id);

        return {
          items: rows.map(row => ({
            id: row.id,
            showtimeId: row.showtime_id,
            status: row.status,
            totalVnd: Number(row.total_vnd),
            createdAt: toIso(row.created_at),
            expiresAt: toIso(row.expires_at),
            startsAt: toIso(row.starts_at_snapshot),
            movieTitle: row.movie_title_snapshot,
            cinemaName: row.cinema_name_snapshot,
            seatLabels: (seatsByBooking.get(row.id) ?? []).map(seat => seat.seat_label),
          })),
          pagination: { page, pageSize, total: Number(count) },
        };
      }, {
        isolationLevel: "repeatable read",
        readOnly: true,
      });
    },

    async listOperationsBookings({
      page = 1,
      pageSize = 20,
      cinemaId,
      showtimeId,
      status,
    }) {
      return db.transaction(async (trx) => {
        const source = from(trx, "bookings as b")
          .join("showtimes as s", "s.id", "b.showtime_id")
          .join("auditoriums as a", "a.id", "s.auditorium_id")
          .select(
            "b.id",
            "b.showtime_id",
            "b.total_vnd",
            "b.created_at",
            "b.expires_at",
            trx.raw(`
              CASE
                WHEN b.status = 'pending_payment'
                  AND b.expires_at <= CURRENT_TIMESTAMP
                THEN 'expired'
                ELSE b.status
              END AS status
            `),
          );

        if (cinemaId) {
          source.where("a.cinema_id", cinemaId);
        }

        if (showtimeId) {
          source.where("b.showtime_id", showtimeId);
        }

        const base = trx.from(source.as("listed"));

        if (status) {
          base.where("listed.status", status);
        }

        const [{ count }] = await base.clone().count({
          count: "*",
        });

        const rows = await base
          .orderBy([
            { column: "listed.created_at", order: "desc" },
            { column: "listed.id", order: "desc" },
          ])
          .limit(pageSize)
          .offset((page - 1) * pageSize)
          .select("listed.*");

        return {
          items: rows.map((row) => {
            const b = mapBookingRow(row);

            return {
              id: b.id,
              showtimeId: b.showtimeId,
              status: b.status,
              totalVnd: b.totalVnd,
              createdAt: b.createdAt,
              expiresAt: b.expiresAt,
            };
          }),
          pagination: {
            page,
            pageSize,
            total: Number(count),
          },
        };
      }, {
        isolationLevel: "repeatable read",
        readOnly: true,
      });
    },

    // --- Core Outbox Operations (DB-06) ---

    async insertOutboxEvent(trx, { id = randomUUID(), kind, dedupKey, payload, now, claimUntil = null }) {
      const [inserted] = await from(trx, "outbox_events")
        .insert({
          id,
          kind,
          dedup_key: dedupKey,
          payload,
          status: claimUntil ? "processing" : "pending",
          payment_claim_until: claimUntil,
          attempts: 0,
          next_attempt_at: now,
          created_at: now,
          last_error_code: null,
        })
        .onConflict(["kind", "dedup_key"])
        .ignore()
        .returning("*");
      return inserted ?? null;
    },

    async findRefundOutboxById(trx, refundRef) {
      const row = await from(trx, "outbox_events")
        .where({ id: refundRef, kind: "payment.refund" })
        .first();
      if (!row) return null;
      return {
        id: row.id,
        kind: row.kind,
        dedupKey: row.dedup_key,
        payload: row.payload,
        status: row.status,
      };
    },

    async findPaymentCreateOutboxByBookingId(trx, bookingId) {
      const dedupKey = `payment_create:${bookingId}`;
      await recoverExpiredPaymentClaims(trx, dedupKey);
      const row = await from(trx, "outbox_events")
        .where({ kind: "payment.create", dedup_key: dedupKey })
        .first();
      if (!row) return null;
      return {
        id: row.id,
        status: row.status,
        attempts: Number(row.attempts),
        manualRetries: Number(row.manual_retries),
        nextAttemptAt: toIso(row.next_attempt_at),
        lastErrorCode: row.last_error_code,
        payload: row.payload,
      };
    },

    async claimFailedPaymentCreateOutbox(trx, outboxId, lastErrorCode, now) {
      const claimUntil = new Date(now.getTime() + PAYMENT_CREATE_CLAIM_SECONDS * 1000);
      const [claimed] = await from(trx, "outbox_events")
        .where({ id: outboxId, kind: "payment.create", status: "failed", last_error_code: lastErrorCode })
        .where("manual_retries", "<", PAYMENT_MANUAL_MAX_RETRIES)
        .where("next_attempt_at", "<=", now)
        .update({
          status: "processing",
          manual_retries: trx.raw("manual_retries + 1"),
          payment_claim_until: claimUntil,
          next_attempt_at: new Date(now.getTime() + PAYMENT_MANUAL_COOLDOWN_SECONDS * 1000),
        })
        .returning(["manual_retries"]);
      return claimed ? { claimUntil, manualRetries: claimed.manual_retries } : null;
    },

    async finishPaymentCreate(trx, outboxId, claimUntil, { status, code = null, nextAttemptAt }) {
      const patch = { status, last_error_code: code, payment_claim_until: null };
      if (nextAttemptAt) patch.next_attempt_at = nextAttemptAt;
      const updated = await from(trx, "outbox_events")
        .where({ id: outboxId, kind: "payment.create", status: "processing", payment_claim_until: claimUntil })
        .where("payment_claim_until", ">", trx.raw("clock_timestamp()"))
        .update(patch);
      return updated === 1;
    },

    async recoverProcessingOutbox() {
      const result = await db.raw(
        `UPDATE cinema_core.outbox_events
         SET status = 'pending'
         WHERE status = 'processing'
           AND payment_claim_until IS NULL
           AND (
             kind IN ('payment.create', 'payment.refund')
             OR (kind = 'notification.send' AND payload->>'template' = 'ticket_issued')
           )`,
      );
      return result.rowCount ?? 0;
    },

    async claimNextDueOutbox() {
      return db.transaction(async (trx) => {
        await recoverExpiredPaymentClaims(trx);
        const result = await trx.raw(
          `SELECT id, kind, payload, dedup_key, status, attempts, next_attempt_at, created_at, last_error_code
           FROM cinema_core.outbox_events
           WHERE status = 'pending'
             AND (
               kind IN ('payment.create', 'payment.refund')
               OR (kind = 'notification.send' AND payload->>'template' = 'ticket_issued')
             )
             AND next_attempt_at <= clock_timestamp()
           ORDER BY next_attempt_at ASC, created_at ASC, id ASC
           LIMIT 1
           FOR UPDATE`,
        );
        const row = result.rows?.[0];
        if (!row) return null;

        const nextAttempts = Number(row.attempts) + 1;
        const [updated] = await from(trx, "outbox_events")
          .where({ id: row.id })
          .update({
            status: "processing",
            attempts: nextAttempts,
            ...(row.kind === "payment.create" && {
              payment_claim_until: trx.raw(
                "date_trunc('milliseconds', clock_timestamp()) + (? * interval '1 second')",
                [PAYMENT_CREATE_CLAIM_SECONDS],
              ),
            }),
          })
          .returning("*");

        return {
          id: updated.id,
          kind: updated.kind,
          payload: updated.payload,
          dedupKey: updated.dedup_key,
          status: updated.status,
          attempts: Number(updated.attempts),
          nextAttemptAt: toIso(updated.next_attempt_at),
          createdAt: toIso(updated.created_at),
          lastErrorCode: updated.last_error_code,
          claimUntil: toIso(updated.payment_claim_until),
        };
      });
    },

    async markOutboxSent(outboxId) {
      await from(db, "outbox_events")
        .where({ id: outboxId })
        .update({ status: "sent", last_error_code: null });
    },

    async rescheduleOutbox(outboxId, { nextAttemptAt, attempts, lastErrorCode = null }) {
      const patch = {
        status: "pending",
        next_attempt_at: nextAttemptAt,
        last_error_code: lastErrorCode,
      };
      if (attempts !== undefined) {
        patch.attempts = attempts;
      }
      await from(db, "outbox_events").where({ id: outboxId }).update(patch);
    },

    async markOutboxFailed(outboxId, lastErrorCode) {
      await from(db, "outbox_events")
        .where({ id: outboxId })
        .update({
          status: "failed",
          last_error_code: lastErrorCode ?? "DELIVERY_FAILED",
        });
    },
  };
}
