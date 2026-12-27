// N5 integrates module exports here after the owner hands them over.
// Each export: { service: "core"|"payment"|"notification", routes: [...] }.
// Business schemas/route metadata remain owned by N1–N4.
import { readFileSync } from "node:fs";
import { services } from "./build.mjs";
import { bookingModule } from "./booking.mjs";
import { bookingTicketRoutes } from "../schemas/booking-tickets.js";
import { paymentModules } from "../schemas/payment.metadata.js";
import { catalogModule } from "../schemas/catalog.metadata.js";
import { operationsModule } from "../schemas/operations.metadata.js";
import { authModule } from "../schemas/auth.metadata.js";
import { usersModule } from "../schemas/users.metadata.js";
import { notificationModule } from "../schemas/notification.metadata.js";
import { communityModule } from "../schemas/community.metadata.js";

export const baselines = Object.fromEntries(services.map(service => [service,
  JSON.parse(readFileSync(new URL(`../baseline/openapi.${service}.json`, import.meta.url), "utf8")),
]));

// Align only the published fixture. The N2 export and its Zod schema stay intact.
const lookup = baselines.core.paths["/bookings/lookup"].post.responses[200].content["application/json"].example.data;
const operations = {
  ...operationsModule,
  routes: operationsModule.routes.map(route => {
    if (route.path === "/operations/reports/sales" && route.method === "get") {
      const show = baselines.core.paths["/showtimes"].get.responses[200].content["application/json"].example.data.items[0];
      const examples = { cinemaId: show.cinemaId, movieId: show.movieId, groupBy: "day", page: 1, pageSize: 20 };
      const parameterExamples = Object.entries(examples).map(([name, example]) => ({ in: "query", name, example }));
      return { ...route, parameterExamples: [...(route.parameterExamples ?? []), ...parameterExamples] };
    }
    if (route.path !== "/ticket-check-ins" || route.method !== "post") return route;
    const token = route.bodyExample.qrToken.replace(/[\s-]/g, "").toUpperCase();
    const ticket = lookup.tickets.find(item => item.qrToken === token);
    if (!ticket) throw new Error("Check-in example needs a matching booking ticket");
    const success = route.responses[201];
    const checkedInAt = new Date(Date.parse(lookup.showtime.startsAt) - 15 * 60 * 1000).toISOString();
    const example = {
      ...success.example,
      data: { ...success.example.data, ticketId: ticket.id, seatLabel: ticket.seatLabel, checkedInAt },
    };
    return { ...route, responses: { ...route.responses, 201: { ...success, example } } };
  }),
};

// The N4 adapter supplies one fallback example. Publish every named scenario
// for the simulator and webhook without changing the owner's route metadata.
const payments = paymentModules(baselines).map(module => ({
  ...module,
  routes: module.routes.map(route => {
    const op = baselines[module.service].paths[route.path][route.method];
    const examples = op.requestBody.content["application/json"].examples;
    return examples ? { ...route, bodyExamples: examples } : route;
  }),
}));

export const modules = [
  authModule,
  usersModule,
  notificationModule,
  communityModule,
  operations,
  catalogModule(baselines.core),
  bookingModule(bookingTicketRoutes, baselines.core),
  ...payments,
];
