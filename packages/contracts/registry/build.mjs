import { OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import {
  auditoriumBody, cinemaBody, comboBody, genreBody, movieBody, priceRuleBody,
  seatBody, showtimeBody, showtimeStatusBody,
} from "../schemas/catalog.js";

export const services = ["core", "payment", "notification"];
const methods = new Set(["get", "post", "put", "patch", "delete", "options", "head"]);

// The public input contract lists only accepted keys. Zod strips unknown
// keys at runtime and therefore omits this constraint in input mode.
const catalogBodies = new Set([
  auditoriumBody, cinemaBody, comboBody, genreBody, movieBody, priceRuleBody,
  seatBody, showtimeBody, showtimeStatusBody,
]);

function jsonSchema(schema, io) {
  const { $schema, ...result } = z.toJSONSchema(schema, {
    io, target: "draft-2020-12",
    override({ zodSchema, jsonSchema }) {
      // The same field is shared by movie writes, details and list items.
      // Uniqueness is enforced by movie_genres_pkey, outside Zod.
      if (zodSchema === movieBody.shape.genreIds) jsonSchema.uniqueItems ??= true;
    },
  });
  if (io === "input" && catalogBodies.has(schema)) result.additionalProperties ??= false;
  return result;
}

// The W1 baselines share these definitions across services. Keep them whenever
// an operation or another component references them, including new owner routes.
function trimSharedDefaults(spec) {
  if (!spec?.components) return;
  const unused = new Set(["refreshCookie", "holdToken", "bookingCode", "webhookSignature"]);
  const schemas = new Set([
    "Pagination", "User", "ErrorResponse", "Hold", "BookingSummary", "Showtime", "ShowtimeDetail",
    "BookingDetail", "GuestBookingDetail", "OperationsBookingDetail",
    "Contact", "BookedSeat", "BookedCombo", "Ticket", "ReportMetrics", "ReportRow",
  ]);
  function visit(value) {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value.security)) {
      for (const requirement of value.security) {
        for (const name of Object.keys(requirement)) unused.delete(name);
      }
    }
    // Follow candidate schemas only from live references. An unused BookingDetail
    // must not keep its unused nested Ticket and seat definitions alive.
    for (const [key, child] of Object.entries(value)) {
      if (value === spec.components.schemas && schemas.has(key)) continue;
      if (typeof child === "string") {
        // Includes local $refs and discriminator mappings.
        const [, group, name] = /^#\/components\/(schemas|securitySchemes)\/([^/]+)/.exec(child) ?? [];
        if (group === "schemas" && schemas.delete(name)) visit(spec.components.schemas?.[name]);
        if (group === "securitySchemes") unused.delete(name);
      } else visit(child);
    }
  }
  visit(spec);
  for (const name of schemas) delete spec.components.schemas?.[name];
  for (const name of unused) delete spec.components.securitySchemes?.[name];
}

// Preserve documentation on matching operations without reviving removed
// parameters, schemas or response statuses. Explicit security: [] is public.
function inheritMetadata(operation, baseline) {
  if (!baseline) return;
  for (const key of ["operationId", "description", "security", "x-permissions", "x-service-auth"]) {
    if (operation[key] == null && baseline[key] != null) operation[key] = baseline[key];
  }
  for (const parameter of operation.parameters ?? []) {
    if (!parameter.name) continue;
    const match = baseline.parameters?.find(p => p.name && p.in === parameter.in &&
      (p.in === "header" ? p.name.toLowerCase() === parameter.name.toLowerCase() : p.name === parameter.name));
    if (match && parameter.in === "header") {
      parameter.name = match.name;
      if (match.description) parameter.description ??= match.description;
    }
    if (parameter.example === undefined && !parameter.examples && match?.example !== undefined)
      parameter.example = match.example;
  }
  for (const [status, response] of Object.entries(operation.responses)) {
    const headers = baseline.responses?.[status]?.headers;
    if (headers && !response.headers) response.headers = headers;
    const codes = baseline["x-error-codes"]?.[status];
    if (codes) {
      operation["x-error-codes"] ??= {};
      operation["x-error-codes"][status] ??= codes;
    }
  }
}

// Publish the generated Booking ticket once. Operations has a different ticket DTO.
function shareBookingTicket(spec) {
  const ticket = spec.paths["/bookings"]?.post?.responses?.[201]?.content?.["application/json"]
    ?.schema?.properties?.data?.properties?.tickets?.items;
  const variants = ticket?.properties?.qrToken?.anyOf;
  if (variants?.length !== 2 || !variants.some(v => v.type === "null")) return;
  const token = variants.find(v => v.type === "string");
  if (!token) return;
  const component = structuredClone(ticket);
  component.properties.qrToken = { ...token, type: ["string", "null"] };
  spec.components.schemas.Ticket = component;
  function visit(schema) {
    if (!schema || typeof schema !== "object") return;
    if (isDeepStrictEqual(schema.items, ticket)) schema.items = { $ref: "#/components/schemas/Ticket" };
    for (const child of Object.values(schema)) visit(child);
  }
  for (const item of Object.values(spec.paths))
    for (const operation of Object.values(item))
      for (const response of Object.values(operation.responses ?? {}))
        visit(response.content?.["application/json"]?.schema);
}

// Baseline operations are a temporary bridge, replaced one at a time by owner metadata.
export function buildSpecs(baselines, modules) {
  const result = structuredClone(baselines);
  const registries = new Map();
  const registered = new Set();
  for (const module of modules) {
    if (!services.includes(module.service)) throw new Error(`Unknown service: ${module.service}`);
    if (!registries.has(module.service)) registries.set(module.service, new OpenAPIRegistry());
    const registry = registries.get(module.service);
    for (const route of module.routes) {
      const method = route.method.toLowerCase();
      if (!methods.has(method) || !route.path.startsWith("/")) throw new Error("Invalid route metadata");
      const key = `${module.service}:${method}:${route.path}`;
      if (registered.has(key)) throw new Error(`Duplicate route: ${key}`);
      registered.add(key);
      const operation = structuredClone(route.operation ?? {});
      operation.parameters ??= [];
      for (const [location, shape] of Object.entries(route.parameters ?? {})) {
        if (!["path", "query", "header", "cookie"].includes(location)) throw new Error(`Invalid parameter location: ${location}`);
        for (const [name, schema] of Object.entries(shape)) {
          // Only HTTP header names are case-insensitive. Keep the owner's Zod
          // schema and required flag even when reusing a baseline example.
          const source = route.parameterExamples?.find(p => p.in === location &&
            (location === "header" ? p.name.toLowerCase() === name.toLowerCase() : p.name === name));
          operation.parameters.push({
            name, in: location, required: location === "path" || !schema.isOptional(),
            schema: jsonSchema(schema, "input"),
            ...(source?.example !== undefined ? { example: structuredClone(source.example) } : {}),
          });
        }
      }
      if (!operation.parameters.length) delete operation.parameters;
      if (route.body) {
        const media = { schema: jsonSchema(route.body, "input") };
        if (route.bodyExamples) media.examples = structuredClone(route.bodyExamples);
        else if (route.bodyExample !== undefined) media.example = route.bodyExample;
        operation.request = { body: { required: true, content: { "application/json": media } } };
      }
      operation.responses = route.retainBaselineErrors
        ? Object.fromEntries(Object.entries(result[module.service].paths[route.path][method].responses)
          .filter(([code]) => /^[45]/.test(code)))
        : {};
      // A baseline response may be shared by several operations. Isolate each override.
      for (const [status, code] of Object.entries(route.errorExampleCodes ?? {})) {
        const response = structuredClone(operation.responses[status]);
        response.content["application/json"].example.error.code = code;
        operation.responses[status] = response;
      }
      for (const [status, response] of Object.entries(route.responses ?? {})) {
        operation.responses[status] = {
          description: response.description,
          ...(response.schema ? { content: { "application/json": { schema: jsonSchema(response.schema, "output"), ...(response.example !== undefined ? { example: response.example } : {}) } } } : {}),
          ...(response.headers ? { headers: structuredClone(response.headers) } : {}),
        };
      }
      if (!Object.keys(operation.responses).length) throw new Error(`Missing responses: ${key}`);
      inheritMetadata(operation, result[module.service].paths[route.path]?.[method]);
      registry.registerPath({ ...operation, method, path: route.path });
    }
  }
  for (const [service, registry] of registries) {
    const spec = result[service];
    const generator = new OpenApiGeneratorV31(registry.definitions);
    const { paths } = generator.generateDocument({ openapi: spec.openapi, info: spec.info });
    for (const [path, item] of Object.entries(paths)) {
      spec.paths[path] = { ...spec.paths[path], ...item };
    }
  }
  if (registered.has("core:post:/bookings")) shareBookingTicket(result.core);
  if (registries.has("core")) trimSharedDefaults(result.core);
  trimSharedDefaults(result.payment);
  trimSharedDefaults(result.notification);
  return result;
}
