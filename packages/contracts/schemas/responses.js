
import { z } from "zod";

// ======================================================
// Shared success response schema
// ======================================================

export function successEnvelopeSchema(status, dataSchema) {
  return z.strictObject({
    success: z.literal(true),

    statusCode: z.literal(status),

    message: z.string().min(1).max(500),

    data: dataSchema,
  });
}

// ======================================================
// Shared error response schema
// ======================================================

export const errorDetailSchema = z.strictObject({
  field: z.string().min(1).max(200).optional(),

  code: z.string().min(1).max(80).optional(),
});

export const errorResponseSchema = z.strictObject({
  success: z.literal(false),

  statusCode: z.number().int().min(400).max(599),

  message: z.string().min(1).max(500),

  error: z.strictObject({
    code: z.string().min(1).max(80),

    details: z.array(errorDetailSchema),
  }),

  requestId: z.string().min(1).max(128),
});

// ======================================================
// Default HTTP error definitions
// ======================================================

const errorDefinitions = {
  400: {
    code: "INVALID_JSON",
    message: "JSON không hợp lệ",
  },

  401: {
    code: "UNAUTHENTICATED",
    message: "Cần thông tin xác thực hợp lệ",
  },

  403: {
    code: "FORBIDDEN",
    message: "Không có quyền thực hiện thao tác",
  },

  404: {
    code: "NOT_FOUND",
    message: "Không tìm thấy tài nguyên",
  },

  409: {
    code: "CONFLICT",
    message: "Xung đột trạng thái",
  },

  413: {
    code: "BODY_TOO_LARGE",
    message: "Nội dung gửi quá lớn",
  },

  422: {
    code: "VALIDATION_ERROR",
    message: "Dữ liệu không hợp lệ",
  },

  429: {
    code: "RATE_LIMITED",
    message: "Quá nhiều yêu cầu",
  },

  500: {
    code: "INTERNAL_ERROR",
    message: "Lỗi hệ thống",
  },

  503: {
    code: "SERVICE_UNAVAILABLE",
    message: "Dịch vụ tạm thời không khả dụng",
  },
};

// ======================================================
// Success response metadata
// ======================================================

export function successResponse(
  status,
  schema,
  example,
  headers,
) {
  return {
    description: "Success",

    schema: successEnvelopeSchema(
      status,
      schema,
    ),

    example: {
      success: true,
      statusCode: status,
      message: "OK",
      data: example,
    },

    ...(headers ? { headers } : {}),
  };
}

// ======================================================
// Error response metadata
// ======================================================

export function errorResponse(
  status,
  overrides = {},
) {
  const definition = {
    ...errorDefinitions[status],
    ...overrides,
  };

  if (!definition.code || !definition.message) {
    throw new Error(
      `Missing error definition for HTTP ${status}`,
    );
  }

  return {
    description:
      definition.description ?? definition.message,

    schema: errorResponseSchema,

    example: {
      success: false,

      statusCode: status,

      message: definition.message,

      error: {
        code: definition.code,
        details: [],
      },

      requestId: "req_demo",
    },
  };
}

// ======================================================
// Multiple error response metadata
// ======================================================

export function errorResponses(
  statuses,
  overrides = {},
) {
  return Object.fromEntries(
    statuses.map((status) => [
      status,

      errorResponse(
        status,
        overrides[status],
      ),
    ]),
  );
}
