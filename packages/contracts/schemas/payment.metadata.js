import { z } from "zod";
import {
  paymentCreate, paymentDto, paymentParams, simulationCreate, simulationDto,
  refundCreate, refundDto, paymentEvent, paymentEventDto,
} from "./payment.js";
import { bookingModule } from "../registry/booking.mjs";

const payment = "/internal/payments";
const event = "/internal/payment-events";

function route(baseline, path, request, status, response) {
  return {
    method: "post", path, request,
    operationId: baseline.paths[path].post.operationId,
    responses: { [status]: response },
  };
}

// Pass these two exports to the N5 generator registry with the corresponding baselines.
export function paymentModules({ core, payment: spec }) {
  const payments = [
    route(spec, payment, { body: paymentCreate }, 201, paymentDto),
    route(spec, payment + "/{paymentId}/simulations", { params: paymentParams, body: simulationCreate }, 202, simulationDto),
    route(spec, payment + "/{paymentId}/refunds", { params: paymentParams, body: refundCreate }, 202, refundDto),
  ];
  const eventRoute = route(core, event, {
    headers: z.object({ "X-Webhook-Timestamp": z.int().nonnegative() }), body: paymentEvent,
  }, 200, paymentEventDto);
  const events = bookingModule([eventRoute], core);
  const paymentRoutes = { ...bookingModule(payments, spec), service: "payment" };
  for (const [module, baseline] of [[events, core], [paymentRoutes, spec]]) {
    for (const metadata of module.routes) {
      const body = baseline.paths[metadata.path].post.requestBody.content["application/json"];
      metadata.bodyExample ??= Object.values(body.examples ?? {})[0]?.value;
    }
  }
  return [events, paymentRoutes];
}
