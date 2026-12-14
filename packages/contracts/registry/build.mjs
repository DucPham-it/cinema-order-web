import { OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

export const services = ["core", "payment", "notification"];
const methods = new Set(["get", "post", "put", "patch", "delete", "options", "head"]);

function jsonSchema(schema, io) {
  const { $schema, ...result } = z.toJSONSchema(schema, { io, target: "draft-2020-12" });
  return result;
}

// The W1 baselines share these definitions across services. Keep them whenever
// an operation or another component references them, including new owner routes.
function trimSharedDefaults(spec) {
  if (!spec?.components) return;
  const unused = new Set(["refreshCookie", "holdToken", "bookingCode", "webhookSignature"]);
  let usesPagination = false;
  function visit(value) {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value.security)) {
      for (const requirement of value.security) {
        for (const name of Object.keys(requirement)) unused.delete(name);
      }
    }
    for (const child of Object.values(value)) {
      if (typeof child === "string") {
        // Includes local $refs and discriminator mappings.
        const [, group, name] = /^#\/components\/(schemas|securitySchemes)\/([^/]+)/.exec(child) ?? [];
        if (group === "schemas" && name === "Pagination") usesPagination = true;
        if (group === "securitySchemes") unused.delete(name);
      } else visit(child);
    }
  }
  visit(spec);
  if (!usesPagination) delete spec.components.schemas?.Pagination;
  for (const name of unused) delete spec.components.securitySchemes?.[name];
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
      if (route.body) operation.request = { body: {
        required: true, content: { "application/json": { schema: jsonSchema(route.body, "input"), ...(route.bodyExample !== undefined ? { example: route.bodyExample } : {}) } },
      } };
      operation.responses = route.retainBaselineErrors
        ? Object.fromEntries(Object.entries(result[module.service].paths[route.path][method].responses)
          .filter(([code]) => /^[45]/.test(code)))
        : {};
      for (const [status, response] of Object.entries(route.responses ?? {})) {
        operation.responses[status] = {
          description: response.description,
          ...(response.schema ? { content: { "application/json": { schema: jsonSchema(response.schema, "output"), ...(response.example !== undefined ? { example: response.example } : {}) } } } : {}),
          ...(response.headers ? { headers: structuredClone(response.headers) } : {}),
        };
      }
      if (!Object.keys(operation.responses).length) throw new Error(`Missing responses: ${key}`);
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
  trimSharedDefaults(result.payment);
  trimSharedDefaults(result.notification);
  return result;
}
