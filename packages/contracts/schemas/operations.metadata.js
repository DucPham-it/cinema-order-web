import {
  attendeesQuerySchema, attendeesResultSchema, checkInBodySchema, checkInResultSchema, operationIdSchema,
  salesReportQuerySchema, salesReportResultSchema,
} from "./operations.js";
import { successResponse } from "./responses.js";

const security = [{ bearerAuth: [] }];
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
        summary: "Danh sách khán giả của suất chiếu", tags: ["Operations"], security,
        description: "Staff, Manager và Admin theo phạm vi rạp. Chỉ trả vé valid/checked_in, che tên liên hệ và sắp theo seatLabel, ticketId.",
      },
      parameters: { path: { showtimeId: operationIdSchema }, query: attendeesQuerySchema.shape },
      retainBaselineErrors: true,
      responses: { 200: successResponse(200, attendeesResultSchema, { items: [], pagination }) },
    },
    {
      method: "post",
      path: "/ticket-check-ins",
      operation: {
        summary: "Soát vé bằng mã nhập hoặc dán", tags: ["Operations"], security,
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
        summary: "Báo cáo doanh thu và vé", tags: ["Operations"], security,
        description: "Admin và Manager theo phạm vi rạp. Lọc theo ngày chiếu Việt Nam, bao gồm hai đầu và tối đa 366 ngày. Totals tính trước phân trang và dùng công suất từ snapshot.",
      },
      parameters: { query: salesReportQuerySchema.shape },
      retainBaselineErrors: true,
      responses: { 200: successResponse(200, salesReportResultSchema, { groupBy: "day", items: [], totals: zero, pagination }) },
    },
  ],
};
