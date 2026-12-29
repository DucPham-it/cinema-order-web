import { z } from "zod";
import { errorResponse } from "../schemas/responses.js";

const bookingErrorCodes = z.array(z.string().trim().min(1).max(80));
const gatewayErrors = {
  502: { message: "Phản hồi không hợp lệ từ dịch vụ phía sau" },
  504: { message: "Dịch vụ phía sau phản hồi quá thời gian cho phép" },
};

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
      const baselineCodes = existing["x-error-codes"];
      const suppliedCodes = [];
      const errorExampleCodes = {};
      for (const [status, values] of Object.entries(errorCodes ?? {})) {
        if (!/^[45]\d{2}$/.test(status)) throw new Error("Invalid booking error status: " + path + " " + status);
        const codes = [...new Set(bookingErrorCodes.parse(values))];
        if (!codes.length) continue;
        suppliedCodes.push([status, codes]);
        const previous = existing.responses[status];
        if (previous) {
          const code = previous.content?.["application/json"]?.example?.error?.code;
          if (code && !codes.includes(code)) errorExampleCodes[status] = codes[0];
        } else {
          responses[status] = errorResponse(Number(status), {
            ...gatewayErrors[status],
            code: codes[0], description: codes.join(", "),
          });
        }
      }
      return {
        method, path, parameters, responses, body: request.body,
        parameterExamples: existing.parameters,
        bodyExample: existing.requestBody?.content?.["application/json"]?.example,
        operation: {
          operationId,
          summary: summary?.trim() ? summary : existing.summary,
          tags: tags?.some(tag => tag.trim()) ? tags : existing.tags,
          security: existing.security,
          description: route.description?.trim() ? route.description : existing.description,
          "x-permissions": permissions?.trim() ? permissions : existing["x-permissions"],
          "x-error-codes": suppliedCodes.length
            ? { ...baselineCodes, ...Object.fromEntries(suppliedCodes) }
            : baselineCodes,
        },
        retainBaselineErrors: true,
        errorExampleCodes,
      };
    }),
  };
}
