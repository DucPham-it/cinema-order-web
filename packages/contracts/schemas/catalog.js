import { z } from "zod";

export const uuid = z.guid().toLowerCase();
export const page = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
const searchTerm = z.string().trim().max(100);
export const movieFilters = page.extend({
  q: searchTerm.optional(),
  genreId: uuid.optional(),
  status: z.enum(["coming_soon", "now_showing"]).optional(),
});
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const showtimeFilters = page.extend({
  movieId: uuid.optional(),
  cinemaId: uuid.optional(),
  date: z.iso.date().optional(),
  format: z.enum(["2D", "3D", "IMAX"]).optional(),
  fromTime: time.optional(),
  toTime: time.optional(),
}).refine(({ date, fromTime, toTime }) => date || (!fromTime && !toTime), { path: ["date"] })
  .refine(({ fromTime, toTime }) => !fromTime || !toTime || fromTime < toTime, { path: ["toTime"] });
export const suggestions = z.object({
  q: searchTerm.min(1),
  pageSize: z.coerce.number().int().min(1).max(20).default(5),
});

export const cinemaBody = z.object({
  name: z.string().min(1).max(500),
  address: z.string().min(1).max(500),
  status: z.enum(["active", "inactive"]),
});
export const auditoriumBody = z.object({
  cinemaId: uuid,
  name: z.string().min(1).max(500),
  status: z.enum(["active", "inactive"]),
});
export const seatBody = z.object({
  auditoriumId: uuid,
  rowLabel: z.string().min(1).max(500),
  seatNumber: z.coerce.number().int().min(1).max(2_147_483_647),
  kind: z.enum(["standard", "vip", "couple"]),
  x: z.coerce.number().int().min(0).max(2_147_483_647),
  y: z.coerce.number().int().min(0).max(2_147_483_647),
  isActive: z.boolean(),
  segmentNo: z.coerce.number().int().min(1).max(2_147_483_647),
});
export const genreBody = z.object({
  name: z.string().min(1).max(500),
});
export const movieBody = z.object({
  title: z.string().min(1).max(500),
  slug: z.string().min(1).max(500),
  synopsis: z.string().min(0).max(10_000),
  posterUrl: z.string().url().nullable(),
  durationMinutes: z.coerce.number().int().min(1).max(2_147_483_647),
  ageRating: z.string().min(1).max(500),
  releaseDate: z.string().date(),
  genreIds: z.array(uuid),
  status: z.enum(["coming_soon", "now_showing", "archived"]),
  trailerUrl: z.string().url().regex(/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/).nullable().optional(),
});
export const priceRuleBody = z.object({
  cinemaId: uuid,
  format: z.enum(["2D", "3D", "IMAX"]),
  seatKind: z.enum(["standard", "vip", "couple"]),
  amountVnd: z.coerce.number().int().min(0).max(9_007_199_254_740_991),
  active: z.boolean(),
});
export const comboBody = z.object({
  cinemaId: uuid,
  name: z.string().min(1).max(500),
  priceVnd: z.coerce.number().int().min(0).max(9_007_199_254_740_991),
  active: z.boolean(),
});

export const operationsShowtimeFilters = page.extend({
  cinemaId: uuid.optional(),
  date: z.iso.date().optional(),
  status: z.enum([
    "draft",
    "on_sale",
    "started",
    "completed",
    "cancelled",
  ]).optional(),
});

export const showtimeBody = z.object({
  movieId: uuid,
  auditoriumId: uuid,
  startsAt: z.string().datetime(),
  format: z.enum(["2D", "3D", "IMAX"]),
});

export const showtimeStatusBody = z.object({
  status: z.enum(["on_sale", "started", "completed"]),
});

export const cinemaFilters = page.extend({ cinemaId: uuid.optional() });
export const auditoriumFilters = page.extend({ auditoriumId: uuid.optional() });
