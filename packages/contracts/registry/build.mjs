import { z } from "zod";

export const services = ["core", "payment", "notification"];
const methods = new Set(["get", "post", "put", "patch", "delete", "options", "head"]);

function jsonSchema(schema, io) {
  const { $schema, ...result } = z.toJSONSchema(schema, { io, target: "draft-2020-12" });
  return result;
}

// Baseline operations are a temporary bridge, replaced one at a time by owner metadata.
export function buildSpecs(baselines, modules) {
  const result = structuredClone(baselines);
  const registered = new Set();
  for (const module of modules) {
    if (!services.includes(module.service)) throw new Error(`Unknown service: ${module.service}`);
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
          operation.parameters.push({ name, in: location, required: location === "path" || !schema.isOptional(), schema: jsonSchema(schema, "input") });
        }
      }
      if (!operation.parameters.length) delete operation.parameters;
      if (route.body) operation.requestBody = {
        required: true, content: { "application/json": { schema: jsonSchema(route.body, "input"), ...(route.bodyExample !== undefined ? { example: route.bodyExample } : {}) } },
      };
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
      result[module.service].paths[route.path] ??= {};
      result[module.service].paths[route.path][method] = operation;
    }
  }
  return result;
}
