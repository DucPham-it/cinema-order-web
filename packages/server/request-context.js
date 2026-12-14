import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

const context = new AsyncLocalStorage();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function resolveRequestId(req) {
  const candidate = req.headers["x-request-id"];
  return typeof candidate === "string" && uuid.test(candidate) ? candidate : randomUUID();
}

export const withRequestId = (id, callback) => context.run(id, callback);
export const currentRequestId = () => context.getStore();
