import { useQuery } from "@tanstack/react-query";
import { fetchAllItems } from "../../api/list-items.js";

export { readCatalog } from "./read-catalog.js";

export function usePublicGenres(enabled = true) {
  return useQuery({
    queryKey: ["public-genres"],
    queryFn: ({ signal }) => fetchAllItems("/genres", { signal, skipAuth: true }),
    enabled,
    // Refresh on navigation even if another session just renamed a genre.
    staleTime: 0,
  });
}
