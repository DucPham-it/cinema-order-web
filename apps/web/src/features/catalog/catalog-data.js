import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { fetchAllItems } from "../../api/list-items.js";

export async function readCatalog(path, { signal, params } = {}) {
  try {
    const { data } = await api.get(path, { signal, params, skipAuth: true, timeout: 20_000 });
    return data.data;
  } catch (error) {
    if (error.response?.status === 404) throw new Response(null, { status: 404 });
    throw error;
  }
}

export function usePublicGenres(enabled = true) {
  return useQuery({
    queryKey: ["public-genres"],
    queryFn: ({ signal }) => fetchAllItems("/genres", { signal, skipAuth: true }),
    enabled,
    // Refresh on navigation even if another session just renamed a genre.
    staleTime: 0,
  });
}
