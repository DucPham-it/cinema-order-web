import { readCatalog } from "./read-catalog.js";
import { preloadHeroPoster } from "./poster-image.js";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function loadMovies({ request }) {
  const query = new URL(request.url).searchParams;
  const q = (query.get("q") ?? "").trim().slice(0, 100);
  const requestedPage = Number(query.get("page"));
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 1_000_000 ? requestedPage : 1;
  const status = query.get("status") === "coming_soon" ? "coming_soon" : "now_showing";
  const requestedGenre = query.get("genreId") ?? "";
  const genreId = uuid.test(requestedGenre) ? requestedGenre : "";
  const { signal } = request;
  const listing = readCatalog("/movies", { signal, params: { q, page, status, genreId: genreId || undefined } });
  const featured = q ? null : status === "now_showing" && !genreId && page === 1 ? listing
    : readCatalog("/movies", { signal, params: { status: "now_showing", page: 1 } }).catch(() => null);
  const featuredWithPreload = featured?.then(data => {
    if (!signal.aborted) preloadHeroPoster(data?.items[0]?.posterUrl);
    return data;
  });
  const [data, featuredData] = await Promise.all([listing, featuredWithPreload]);
  return { ...data, q, status, genreId, featured: featuredData?.items ?? [] };
}
