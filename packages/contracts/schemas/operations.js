import { z } from "zod";
import { isoDateTimeSchema, MAX_SAFE_VND, paginationMetaSchema, paginationQuerySchema } from "./booking-tickets.js";

export const operationIdSchema = z.guid().toLowerCase();
export const attendeesQuerySchema = paginationQuerySchema;
export const checkInBodySchema = z.strictObject({ qrToken: z.string().min(8).max(64) });
const postgresDate = z.iso.date().refine((date) => !date.startsWith("0000-"));
export const salesReportQuerySchema = paginationQuerySchema.extend({
  fromDate: postgresDate,
  toDate: postgresDate,
  cinemaId: operationIdSchema.optional(),
  movieId: operationIdSchema.optional(),
  groupBy: z.enum(["movie", "cinema", "day"]).default("day"),
}).refine(({ fromDate, toDate }) => {
  const elapsed = Date.parse(toDate) - Date.parse(fromDate);
  return elapsed >= 0 && elapsed < 366 * 86_400_000;
}, { path: ["toDate"] });

export const checkInResultSchema = z.strictObject({
  ticketId: operationIdSchema,
  seatLabel: z.string().min(1).max(500),
  checkedInAt: isoDateTimeSchema,
});
export const attendeesResultSchema = z.strictObject({
  items: z.array(z.strictObject({
    ticketId: operationIdSchema,
    seatLabel: z.string().min(1).max(40),
    status: z.enum(["valid", "checked_in"]),
    contactNameMasked: z.string().min(1).max(100),
    checkedInAt: isoDateTimeSchema.nullable(),
  })),
  pagination: paginationMetaSchema,
});
const money = z.int().min(-MAX_SAFE_VND).max(MAX_SAFE_VND);
const count = z.int32().nonnegative();
const reportMetricsSchema = z.strictObject({
  netRevenueVnd: money, ticketRevenueVnd: money, comboRevenueVnd: money,
  issuedTicketCount: count, cancelledTicketCount: count, activeTicketCount: count,
  ticketCount: count, soldSeatCount: count, capacity: count,
  occupancyRate: z.number().min(0).max(1),
});
export const salesReportResultSchema = z.strictObject({
  groupBy: salesReportQuerySchema.shape.groupBy,
  items: z.array(reportMetricsSchema.extend({
    groupKey: z.string().min(1).max(128),
    label: z.string().min(1).max(200),
    movieId: operationIdSchema.nullable(),
    cinemaId: operationIdSchema.nullable(),
    date: z.iso.date().nullable(),
  })),
  totals: reportMetricsSchema,
  pagination: paginationMetaSchema,
});
