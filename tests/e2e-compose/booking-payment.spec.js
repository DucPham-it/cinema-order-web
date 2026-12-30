
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

const API = "/api/v1";
const PRICE_VND = 95_000;
const CUSTOMER_EMAIL = "user@cinema.example";

// API E2E against the disposable Compose PostgreSQL stack.
test.setTimeout(120_000);

let adminHeaders;
let customerHeaders;

async function responseData(response, acceptedStatuses = [200]) {
  const body = await response.json();

  expect(
    acceptedStatuses,
    `${response.url()} -> HTTP ${response.status()}: ${JSON.stringify(body)}`,
  ).toContain(response.status());

  expect(body.data).toBeDefined();

  return body.data;
}

async function login(request, email) {
  const password = process.env.TEST_SEED_PASSWORD;

  expect(
    password?.length,
    "Set TEST_SEED_PASSWORD to the isolated Compose seed password",
  ).toBeGreaterThanOrEqual(8);

  const data = await responseData(
    await request.post(`${API}/auth/login`, {
      data: { email, password },
    }),
  );

  expect(data.accessToken).toBeTruthy();

  return {
    Authorization: `Bearer ${data.accessToken}`,
  };
}

// Authenticate only twice for the entire suite.
test.beforeAll(async ({ request }) => {
  adminHeaders = await login(
    request,
    "admin@cinema.example",
  );

  customerHeaders = await login(
    request,
    CUSTOMER_EMAIL,
  );
});

async function adminCreate(request, path, data) {
  return responseData(
    await request.post(`${API}${path}`, {
      headers: adminHeaders,
      data,
    }),
    [201],
  );
}

async function getSeat(request, showtimeId, seatId) {
  const data = await responseData(
    await request.get(
      `${API}/showtimes/${showtimeId}/seats`,
    ),
  );

  const seat = data.seats.find(
    (item) => item.id === seatId,
  );

  expect(
    seat,
    `Seat ${seatId} missing from showtime ${showtimeId}`,
  ).toBeDefined();

  return seat;
}

async function waitForSeatStatus(
  request,
  fixture,
  status,
) {
  await expect.poll(
    async () => (
      await getSeat(
        request,
        fixture.showtime.id,
        fixture.seat.id,
      )
    ).status,
    {
      timeout: 20_000,
      intervals: [500, 1000, 2000],
    },
  ).toBe(status);
}

// =====================================================
// SHARED FIXTURE: CREATE BOOKING WITH REAL POSTGRESQL
// =====================================================

async function createPayableBooking(request) {
  const suffix = randomUUID();

  // 1. Create isolated cinema.
  const cinema = await adminCreate(
    request,
    "/admin/cinemas",
    {
      name: `Payment E2E ${suffix}`,
      address: "Isolated Compose test",
      status: "active",
    },
  );

  // 2. Create auditorium.
  const room = await adminCreate(
    request,
    "/admin/auditoriums",
    {
      cinemaId: cinema.id,
      name: "Room A",
      status: "active",
    },
  );

  // 3. Create seat A1.
  const seat = await adminCreate(
    request,
    "/admin/seats",
    {
      auditoriumId: room.id,
      rowLabel: "A",
      seatNumber: 1,
      segmentNo: 1,
      kind: "standard",
      x: 1,
      y: 1,
      isActive: true,
    },
  );

  // 4. Create active price rule.
  await adminCreate(
    request,
    "/admin/price-rules",
    {
      cinemaId: cinema.id,
      format: "2D",
      seatKind: "standard",
      amountVnd: PRICE_VND,
      active: true,
    },
  );

  // 5. Create movie.
  const movie = await adminCreate(
    request,
    "/admin/movies",
    {
      title: `Payment E2E Movie ${suffix}`,
      slug: `payment-e2e-${suffix}`,
      synopsis: "Booking Payment Refund E2E",
      posterUrl: null,
      durationMinutes: 90,
      ageRating: "P",
      releaseDate: "2026-01-01",
      status: "now_showing",
      genreIds: [],
    },
  );

  // 6. Create showtime 48 hours in the future.
  const showtime = await adminCreate(
    request,
    "/operations/showtimes",
    {
      movieId: movie.id,
      auditoriumId: room.id,
      startsAt: new Date(
        Date.now() + 48 * 60 * 60 * 1000,
      ).toISOString(),
      format: "2D",
    },
  );

  expect(showtime.status).toBe("draft");

  // 7. Publish showtime.
  const published = await responseData(
    await request.put(
      `${API}/operations/showtimes/${showtime.id}/status`,
      {
        headers: adminHeaders,
        data: {
          status: "on_sale",
        },
      },
    ),
  );

  expect(published.status).toBe("on_sale");

  // 8. Verify seat availability and price.
  const available = await getSeat(
    request,
    showtime.id,
    seat.id,
  );

  expect(available.status).toBe("available");
  expect(available.priceVnd).toBe(PRICE_VND);

  // 9. Create seat hold.
  const hold = await responseData(
    await request.post(
      `${API}/showtimes/${showtime.id}/holds`,
      {
        headers: {
          ...customerHeaders,
          "Idempotency-Key": randomUUID(),
        },
        data: {
          seatIds: [seat.id],
        },
      },
    ),
    [201],
  );

  expect(hold.id).toBeTruthy();
  expect(hold.version).toBeGreaterThanOrEqual(1);

  // 10. Create booking.
  const booking = await responseData(
    await request.post(`${API}/bookings`, {
      headers: customerHeaders,
      data: {
        holdId: hold.id,
        holdVersion: hold.version,
        combos: [],
        contact: {
          name: "Payment E2E Customer",
          email: CUSTOMER_EMAIL,
          phone: "0900000000",
        },
      },
    }),
    [201],
  );

  expect(booking.status).toBe("pending_payment");
  expect(booking.totalVnd).toBe(PRICE_VND);

  // 11. Initiate payment.
  let payment = await responseData(
    await request.post(
      `${API}/bookings/${booking.id}/payments`,
      {
        headers: customerHeaders,
      },
    ),
    [201, 202],
  );

  // Retry while the Core Outbox is processing.
  for (
    let i = 0;
    i < 15 && payment.status === "processing";
    i++
  ) {
    await new Promise((resolve) =>
      setTimeout(resolve, 1000),
    );

    payment = await responseData(
      await request.post(
        `${API}/bookings/${booking.id}/payments`,
        {
          headers: customerHeaders,
        },
      ),
      [201, 202],
    );
  }

  expect(payment.status).toBe("pending");
  expect(payment.paymentId).toBeTruthy();

  return {
    booking,
    payment,
    seat,
    showtime,
  };
}

async function simulatePayment(
  request,
  fixture,
  outcome,
) {
  const { booking, payment } = fixture;

  const result = await responseData(
    await request.post(
      `${API}/bookings/${booking.id}/payments/${payment.paymentId}/simulations`,
      {
        headers: customerHeaders,
        data: {
          outcome,
        },
      },
    ),
    [202],
  );

  expect(result.status).toBe("processing");
}

async function bookingDetail(request, fixture) {
  return responseData(
    await request.get(
      `${API}/bookings/${fixture.booking.id}`,
      {
        headers: customerHeaders,
      },
    ),
  );
}

async function waitForBookingStatus(
  request,
  fixture,
  status,
) {
  await expect.poll(
    async () => {
      const detail = await bookingDetail(
        request,
        fixture,
      );

      return detail.status;
    },
    {
      message: `Booking ${fixture.booking.id} should become ${status}`,
      timeout: 45_000,
      intervals: [500, 1000, 2000, 3000],
    },
  ).toBe(status);

  return bookingDetail(request, fixture);
}

// =====================================================
// TEST 1: PAYMENT SUCCESS
// =====================================================

test(
  "payment succeeded: booking confirmed and valid QR ticket issued",
  async ({ request }) => {
    const fixture = await createPayableBooking(request);

    await simulatePayment(
      request,
      fixture,
      "succeeded",
    );

    const detail = await waitForBookingStatus(
      request,
      fixture,
      "confirmed",
    );

    expect(detail.totalVnd).toBe(PRICE_VND);
    expect(detail.tickets).toHaveLength(1);
    expect(detail.tickets[0].status).toBe("valid");
    expect(detail.tickets[0].qrToken).toBeTruthy();

    await waitForSeatStatus(
      request,
      fixture,
      "sold",
    );
  },
);

// =====================================================
// TEST 2: PAYMENT FAILED
// =====================================================

test(
  "payment failed: booking marked failed, no tickets, seat released",
  async ({ request }) => {
    const fixture = await createPayableBooking(request);

    await simulatePayment(
      request,
      fixture,
      "failed",
    );

    const detail = await waitForBookingStatus(
      request,
      fixture,
      "payment_failed",
    );

    expect(detail.tickets).toHaveLength(0);

    await waitForSeatStatus(
      request,
      fixture,
      "available",
    );
  },
);

// =====================================================
// TEST 3: REFUND
// =====================================================

test(
  "refund: paid booking cancelled, ticket void, seat released, replay is idempotent",
  async ({ request }) => {
    const fixture = await createPayableBooking(request);

    // 1. Complete payment successfully.
    await simulatePayment(
      request,
      fixture,
      "succeeded",
    );

    const confirmed = await waitForBookingStatus(
      request,
      fixture,
      "confirmed",
    );

    expect(confirmed.tickets).toHaveLength(1);
    expect(confirmed.tickets[0].status).toBe("valid");

    // 2. Request booking cancellation.
    const cancellation = await responseData(
      await request.post(
        `${API}/bookings/${fixture.booking.id}/cancellations`,
        {
          headers: customerHeaders,
        },
      ),
      [202],
    );

    expect(cancellation.status).toBe(
      "cancellation_pending",
    );

    // 3. Wait for the refund webhook.
    const cancelled = await waitForBookingStatus(
      request,
      fixture,
      "cancelled",
    );

    // 4. Ticket must be void.
    expect(cancelled.tickets).toHaveLength(1);
    expect(cancelled.tickets[0].status).toBe("void");

    // 5. Seat must be available again.
    await waitForSeatStatus(
      request,
      fixture,
      "available",
    );

    // 6. Repeated cancellation is idempotent.
    const replay = await responseData(
      await request.post(
        `${API}/bookings/${fixture.booking.id}/cancellations`,
        {
          headers: customerHeaders,
        },
      ),
      [200],
    );

    expect(replay.status).toBe("cancelled");
  },
);
