import { AppError } from "../../../../../packages/server/http.js";
import { cinemaScope } from "../auth/middleware.js";

function reportMetrics(row) {
  const ticketRevenueVnd = BigInt(row.tickets ?? 0);
  const comboRevenueVnd = BigInt(row.combos ?? 0);
  const netRevenueVnd = ticketRevenueVnd + comboRevenueVnd;
  if (![ticketRevenueVnd, comboRevenueVnd, netRevenueVnd].every((value) => Number.isSafeInteger(Number(value)))) {
    throw new AppError(500, "INTERNAL_ERROR", "Doanh thu vượt giới hạn báo cáo");
  }
  const activeTicketCount = Number(row.active ?? 0);
  const capacity = Number(row.capacity ?? 0);
  return {
    netRevenueVnd: Number(netRevenueVnd),
    ticketRevenueVnd: Number(ticketRevenueVnd),
    comboRevenueVnd: Number(comboRevenueVnd),
    issuedTicketCount: Number(row.issued ?? 0),
    cancelledTicketCount: Number(row.cancelled ?? 0),
    activeTicketCount,
    ticketCount: activeTicketCount,
    soldSeatCount: activeTicketCount,
    capacity,
    occupancyRate: capacity ? activeTicketCount / capacity : 0,
  };
}

export function createReportingService(repository) {
  return {
    async getSales(filters, actor) {
      const scope = cinemaScope(actor);
      if (scope !== null && filters.cinemaId && scope !== filters.cinemaId) {
        throw new AppError(403, "FORBIDDEN", "Không được xem báo cáo của rạp khác");
      }
      const { groupBy, page, pageSize } = filters;
      const { summary, groups } = await repository.readSales({ ...filters, cinemaId: scope ?? filters.cinemaId });
      return {
        groupBy,
        items: groups.map((row) => ({
          groupKey: row.group_key,
          label: row.label,
          movieId: groupBy === "movie" ? row.group_key : null,
          cinemaId: groupBy === "cinema" ? row.group_key : null,
          date: groupBy === "day" ? row.group_key : null,
          ...reportMetrics(row),
        })),
        totals: reportMetrics(summary),
        pagination: { page, pageSize, total: Number(summary.group_count) },
      };
    },
  };
}
