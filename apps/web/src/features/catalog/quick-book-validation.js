import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

export const resolveQuickBook = zodResolver(z.object({
  selectedMovieId: z.string().nullable(),
  cinemaId: z.string(),
  date: z.string(),
  showtimeId: z.string(),
}));
