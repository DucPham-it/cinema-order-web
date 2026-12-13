
import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";

import { createShowtimesRouter } from "../services/api/src/modules/showtimes/routes.js";

const cinemaA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const cinemaB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const showA = "11111111-1111-4111-8111-111111111111";
const showB = "22222222-2222-4222-8222-222222222222";
const roomA = "33333333-3333-4333-8333-333333333333";
const roomB = "44444444-4444-4444-8444-444444444444";

const body = {
  movieId: "55555555-5555-4555-8555-555555555555",
  auditoriumId: roomA,
  startsAt: "2027-01-05T13:00:00.000Z",
  format: "2D",
};

function setup(role, cinemaId = cinemaA) {
  let receivedFilters;

  const repository = {
    async getAuditorium(id) {
      if (id === roomA) return { cinemaId: cinemaA };
      if (id === roomB) return { cinemaId: cinemaB };
      return null;
    },
  };

  const showtimes = {
    async getShowtimeAdmin(id) {
      if (id === showA) return { id, cinemaId: cinemaA };
      if (id === showB) return { id, cinemaId: cinemaB };
      return null;
    },

    async listShowtimesAdmin(filters) {
      receivedFilters = filters;
      return { items: [], pagination: {
        page: 1, pageSize: 20, total: 0,
      } };
    },

    async createShowtime(data) {
      return { id: showA, ...data };
    },

    async updateShowtime(id, data) {
      return { id, ...data };
    },

    async deleteShowtime(id) {
      return { id, deleted: true };
    },

    async changeStatus(id, status) {
      return { id, status };
    },
  };

  const app = express();
  app.use(express.json());

  // Simulate a user authenticated by JWT.
  app.use((req, res, next) => {
    if (role) {
      req.user = {
        role,
        cinemaId: role === "admin" ? null : cinemaId,
      };
    }
    next();
  });

  app.use(createShowtimesRouter(showtimes, repository));

  app.use((err, req, res, next) => {
    res.status(err.status || 500).json({
      code: err.code || "INTERNAL_ERROR",
    });
  });

  return { app, getFilters: () => receivedFilters };
}

test("Guests cannot access operations showtimes", async () => {
  const { app } = setup(null);
  const res = await request(app).get("/operations/showtimes");
  assert.equal(res.status, 401);
});

test("Customers cannot access operations showtimes", async () => {
  const { app } = setup("customer");
  const res = await request(app).get("/operations/showtimes");
  assert.equal(res.status, 403);
});

test("Staff can only list showtimes for their own cinema", async () => {
  const { app, getFilters } = setup("staff");
  const res = await request(app).get("/operations/showtimes");
  assert.equal(res.status, 200);
  assert.equal(getFilters().cinemaId, cinemaA);
});

test("Staff cannot create showtimes", async () => {
  const { app } = setup("staff");
  const res = await request(app)
    .post("/operations/showtimes")
    .send(body);
  assert.equal(res.status, 403);
});

test("A manager cannot list showtimes for another cinema", async () => {
  const { app } = setup("manager");
  const res = await request(app)
    .get("/operations/showtimes")
    .query({ cinemaId: cinemaB });
  assert.equal(res.status, 403);
});

test("A manager cannot create a showtime at another cinema", async () => {
  const { app } = setup("manager");
  const res = await request(app)
    .post("/operations/showtimes")
    .send({ ...body, auditoriumId: roomB });
  assert.equal(res.status, 404);
});

test("A manager can create a showtime at their own cinema", async () => {
  const { app } = setup("manager");
  const res = await request(app)
    .post("/operations/showtimes")
    .send(body);
  assert.equal(res.status, 201);
});

test("A manager cannot move a showtime to another cinema", async () => {
  const { app } = setup("manager");
  const res = await request(app)
    .put(`/operations/showtimes/${showA}`)
    .send({ ...body, auditoriumId: roomB });
  assert.equal(res.status, 404);
});

test("A manager cannot delete another cinema's showtime", async () => {
  const { app } = setup("manager");
  const res = await request(app)
    .delete(`/operations/showtimes/${showB}`);
  assert.equal(res.status, 404);
});

test("A manager cannot change another cinema's showtime status", async () => {
  const { app } = setup("manager");
  const res = await request(app)
    .put(`/operations/showtimes/${showB}/status`)
    .send({ status: "on_sale" });
  assert.equal(res.status, 404);
});

test("An admin can change another cinema's showtime status", async () => {
  const { app } = setup("admin");
  const res = await request(app)
    .put(`/operations/showtimes/${showB}/status`)
    .send({ status: "on_sale" });
  assert.equal(res.status, 200);
});
