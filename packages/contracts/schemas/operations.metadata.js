import {
  attendeesResultSchema, checkInBodySchema, checkInResultSchema,
  salesReportQuerySchema, salesReportResultSchema,
} from "./operations.js";
import { successResponse } from "./responses.js";

const security = [{ bearerAuth: [] }];
const ticketPermissions = "Staff@rạp / Manager@rạp / Admin";
const ticketId = "00000000-0000-4000-8000-000000000020";
const pagination = { page: 1, pageSize: 20, total: 0 };
const zero = {
  netRevenueVnd: 0, ticketRevenueVnd: 0, comboRevenueVnd: 0, issuedTicketCount: 0,
  cancelledTicketCount: 0, activeTicketCount: 0, ticketCount: 0, soldSeatCount: 0, capacity: 0, occupancyRate: 0,
};

export const operationsModule = {
  service: "core",
  routes: [
    {
      method: "get",
      path: "/operations/showtimes/{showtimeId}/attendees",
      operation: {
        operationId: "get_operations_showtimes_showtimeId_attendees",
        summary: "Danh sách khán giả của suất chiếu", tags: ["booking"], security,
        "x-permissions": ticketPermissions,
        parameters: [
          { name: "showtimeId", in: "path", required: true, schema: { type: "string", format: "uuid" }, example: "00000000-0000-4000-8000-000000000009" },
          { name: "page", in: "query", required: false, schema: { type: "integer", minimum: 1, maximum: 1_000_000, default: 1 }, example: 1 },
          { name: "pageSize", in: "query", required: false, schema: { type: "integer", minimum: 1, maximum: 100, default: 20 }, example: 20 },
        ],
        description: "Staff, Manager và Admin theo phạm vi rạp. Chỉ trả vé valid/checked_in, che tên liên hệ và sắp theo seatLabel, ticketId.",
      },
      retainBaselineErrors: true,
      responses: { 200: successResponse(200, attendeesResultSchema, { items: [], pagination }) },
    },
    {
      method: "post",
      path: "/ticket-check-ins",
      operation: {
        operationId: "post_ticket_check_ins",
        summary: "Soát vé bằng mã nhập hoặc dán", tags: ["booking"], security,
        "x-permissions": ticketPermissions,
        "x-error-codes": { 409: ["CHECK_IN_WINDOW_CLOSED", "TICKET_ALREADY_USED", "TICKET_NOT_VALID"] },
        description: "Xác thực mã và phạm vi rạp trước khi cập nhật vé trong transaction. Cửa sổ ±30 phút quanh giờ bắt đầu và trước giờ kết thúc. Sau 5 lỗi 422/404 trong 5 phút, lần tiếp theo trả 429.",
      },
      body: checkInBodySchema, bodyExample: { qrToken: "k7m9 - q3xa" },
      retainBaselineErrors: true,
      responses: { 201: successResponse(201, checkInResultSchema, { ticketId, seatLabel: "A1", checkedInAt: "2026-12-15T02:00:00.000Z" }) },
    },
    {
      method: "get",
      path: "/operations/reports/sales",
      operation: {
        operationId: "get_operations_reports_sales",
        summary: "Báo cáo doanh thu và vé", tags: ["operations"], security,
        "x-permissions": "Manager@rạp / Admin",
        parameters: [
          { name: "fromDate", in: "query", required: true, schema: { type: "string", format: "date" }, example: "2026-12-01" },
          { name: "toDate", in: "query", required: true, schema: { type: "string", format: "date" }, example: "2026-12-31" },
        ],
        description: "Admin và Manager theo phạm vi rạp. Lọc theo ngày chiếu Việt Nam, bao gồm hai đầu và tối đa 366 ngày. Totals tính trước phân trang và dùng công suất từ snapshot.",
      },
      parameters: { query: {
        cinemaId: salesReportQuerySchema.shape.cinemaId,
        movieId: salesReportQuerySchema.shape.movieId,
        groupBy: salesReportQuerySchema.shape.groupBy,
        page: salesReportQuerySchema.shape.page,
        pageSize: salesReportQuerySchema.shape.pageSize,
      } },
      retainBaselineErrors: true,
      responses: { 200: successResponse(200, salesReportResultSchema, { groupBy: "day", items: [], totals: zero, pagination }) },
    },
  ],
};
