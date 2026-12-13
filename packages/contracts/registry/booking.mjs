import { z } from "zod";

// N3 provides Zod DTOs; the public HTTP contract wraps them in data.
// Preserve the existing security alternatives and error responses until N3 exports them.
export function bookingModule(routes, core) {
  return {
    service: "core",
    routes: routes.map(route => {
      const { method, path, operationId, summary, tags, permissions, errorCodes, request = {} } = route;
      const existing = core.paths[path]?.[method];
      if (!existing || !operationId) throw new Error("Missing booking contract: " + method + " " + path);
      const parameters = {};
      for (const [name, location] of [["params", "path"], ["query", "query"], ["headers", "header"]]) {
        if (request[name]) {
          if (!request[name].shape) throw new Error("Expected Zod object for " + name);
          parameters[location] = request[name].shape;
        }
      }
      const responses = {};
      for (const [status, dto] of Object.entries(route.responses)) {
        const previous = existing.responses[status];
        if (!previous) throw new Error("Missing booking response: " + path + " " + status);
        responses[status] = {
          description: previous.description,
          schema: z.strictObject({
            success: z.literal(true), statusCode: z.literal(Number(status)),
            message: z.string().min(1).max(500), data: dto,
          }),
          example: previous.content?.["application/json"]?.example,
          headers: previous.headers,
        };
      }
      return {
        method, path, parameters, responses, body: request.body,
        bodyExample: existing.requestBody?.content?.["application/json"]?.example,
        operation: { operationId, summary, tags, security: existing.security,
          "x-permissions": permissions, "x-error-codes": errorCodes },
        retainBaselineErrors: true,
      };
    }),
  };
}
