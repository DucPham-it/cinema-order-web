import { useQuery } from "@tanstack/react-query";
import { fetchAllItems } from "../../api/list-items.js";

export function useCatalogList(path, { params, enabled = true, timeout = 30_000, staleTime = 60_000 } = {}) {
  return useQuery({
    queryKey: ["public-catalog", path, params], enabled,
    queryFn: ({ signal }) => fetchAllItems(path, { params, signal, skipAuth: true, timeout }),
    staleTime: path === "/showtimes" ? 15_000 : staleTime,
    refetchInterval: path === "/showtimes" && params ? 60000 : false,
  });
}
