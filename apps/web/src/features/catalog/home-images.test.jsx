import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { preload } from "react-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { readCatalog } from "./read-catalog.js";
import { loadMovies } from "./home-loader.js";
import { MoviesPage } from "./pages.jsx";
import { posterImage } from "./poster-image.js";
import { createVercelConfig } from "../../../vercel-config.mjs";

vi.mock("react-dom", async importOriginal => ({ ...await importOriginal(), preload: vi.fn() }));
vi.mock("./read-catalog.js", () => ({ readCatalog: vi.fn() }));
vi.mock("./quick-book.jsx", () => ({ QuickBookForm: () => null }));
vi.mock("./catalog-data.js", () => ({ readCatalog: vi.fn(), usePublicGenres: () => ({ data: [] }) }));

const source = "https://api-website.cinestar.com.vn/media/wysiwyg/Posters/";
const { images } = createVercelConfig("https://example.test");
const movies = ["first", "second", "third", "fourth"].map(id => ({
  id, title: id, posterUrl: source + id + ".jpg",
}));
const listing = (items = movies) => ({ items, pagination: { page: 1, pageSize: 20, total: items.length } });

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function renderHome(items = movies) {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const router = createMemoryRouter([{
    path: "/", Component: MoviesPage, HydrateFallback: () => null,
    loader: () => ({ ...listing(items), featured: movies, q: "", status: "now_showing", genreId: "" }),
  }]);
  const view = render(<QueryClientProvider client={new QueryClient()}>
    <RouterProvider router={router} />
  </QueryClientProvider>);
  await view.findByRole("button", { name: "first" });
  return view;
}

it("preloads the first featured image as soon as its data arrives, while the listing is pending", async () => {
  vi.stubEnv("VITE_VERCEL_IMAGE_OPTIMIZATION", "true");
  const pendingListing = Promise.withResolvers();
  readCatalog.mockReturnValueOnce(pendingListing.promise).mockResolvedValueOnce(listing());
  const done = loadMovies({ request: new Request("http://localhost/?status=coming_soon") });
  const { src, srcSet, sizes } = posterImage(movies[0].posterUrl, { hero: true });
  await waitFor(() => expect(preload).toHaveBeenCalledExactlyOnceWith(src, {
    as: "image", fetchPriority: "high", imageSrcSet: srcSet, imageSizes: sizes,
  }));
  pendingListing.resolve(listing([]));
  await expect(done).resolves.toMatchObject({ items: [], featured: movies });
});

it("prioritizes the active slide, then loads only its successor, and still lets dots skip ahead", async () => {
  const { container, getByRole } = await renderHome();
  const posters = () => [...container.querySelectorAll(".banner-poster-img")];
  expect(posters().map(img => img.src)).toEqual([movies[0].posterUrl]);
  expect(posters()[0]).toHaveAttribute("fetchpriority", "high");

  fireEvent.load(posters()[0]);
  expect(posters().map(img => img.src)).toEqual(movies.slice(0, 2).map(movie => movie.posterUrl));
  expect(posters()[1]).toHaveAttribute("fetchpriority", "low");
  fireEvent.load(posters()[1]);
  expect(posters()).toHaveLength(2);

  fireEvent.click(getByRole("button", { name: "fourth" }));
  expect(posters().at(-1)).toHaveAttribute("src", movies[3].posterUrl);
  expect(posters().at(-1)).toHaveAttribute("fetchpriority", "high");
  expect(getByRole("button", { name: "fourth" })).toHaveAttribute("aria-pressed", "true");
  expect(posters()[0].closest("article")).toHaveAttribute("aria-hidden", "true");
  expect(posters()[0].closest("article").querySelector("a")).toHaveAttribute("tabindex", "-1");
});

it("waits for viewport proximity and falls back from responsive variants to the original and placeholder", async () => {
  vi.stubEnv("VITE_VERCEL_IMAGE_OPTIMIZATION", "true");
  const observers = new Map();
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback) { this.callback = callback; }
    observe(node) { this.node = node; observers.set(node, this.callback); }
    disconnect() { observers.delete(this.node); }
  });
  const { container } = await renderHome([movies[0], { ...movies[1], posterUrl: "  " }]);
  const [first, missing] = container.querySelectorAll(".movie-poster-wrap");
  expect(first.querySelector("img")).toBeNull();
  expect(missing.querySelector(".movie-poster-fallback")).toHaveTextContent("second");

  act(() => observers.get(first)([{ isIntersecting: false }]));
  expect(first.querySelector("img")).toBeNull();
  act(() => observers.get(first)([{ isIntersecting: true }]));
  const poster = first.querySelector("img");
  expect(poster).toHaveAttribute("loading", "lazy");
  expect(poster).toHaveAttribute("width", "160");
  expect(poster).toHaveAttribute("height", "230");
  expect(poster).toHaveAttribute("sizes");
  expect(poster.srcset.split(", ").map(candidate => Number(candidate.split(" ").at(-1).slice(0, -1))))
    .toEqual(images.sizes);
  fireEvent.error(poster);
  expect(poster).toHaveAttribute("src", movies[0].posterUrl);
  expect(poster).not.toHaveAttribute("srcset");
  fireEvent.error(poster);
  expect(first.querySelector("img")).toBeNull();
  expect(first.querySelector(".movie-poster-fallback")).toHaveTextContent("first");
});

it("waits for the hero original before warming its successor when optimization fails", async () => {
  vi.stubEnv("VITE_VERCEL_IMAGE_OPTIMIZATION", "true");
  const { container } = await renderHome();
  const poster = container.querySelector(".banner-poster-img");
  fireEvent.error(poster);
  expect(poster).toHaveAttribute("src", movies[0].posterUrl);
  expect(container.querySelectorAll(".banner-poster-img")).toHaveLength(1);
  fireEvent.load(poster);
  expect(container.querySelectorAll(".banner-poster-img")).toHaveLength(2);
});

it("keeps third-party and out-of-scope URLs out of the optimizer", () => {
  vi.stubEnv("VITE_VERCEL_IMAGE_OPTIMIZATION", "true");
  for (const url of [
    "https://upload.wikimedia.org/poster.jpg",
    "https://api-website.cinestar.com.vn/private/poster.jpg",
    source + "poster.jpg?token=123",
    source + "poster.svg",
    source.replace("https:", "http:") + "poster.jpg",
  ]) expect(posterImage(url)).toEqual({ src: url });
  const pattern = images.remotePatterns[0];
  const url = new URL(movies[0].posterUrl);
  expect(url.origin).toBe(`${pattern.protocol}://${pattern.hostname}`);
  expect(url.pathname).toMatch(new RegExp(pattern.pathname));
});
