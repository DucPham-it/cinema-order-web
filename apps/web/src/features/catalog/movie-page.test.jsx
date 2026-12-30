import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as client from "../../api/client.js";
import { CinemaShell } from "../../app/cinema-shell.jsx";
import { AppProviders } from "../../app/providers.jsx";
import { setLanguage } from "../../lib/i18n.js";
import details from "./cinestar-details.json";
import { loadMovie, MoviePage } from "./movie-page.jsx";

const knownId = "18e3e546-8c47-4a9f-8a25-3dee9cf19efe";
const movie = {
  id: "movie-fixture", title: "Phim kiểm thử", posterUrl: "https://example.test/poster.jpg",
  synopsis: "Nội dung từ API.", ageRating: "P", durationMinutes: 95,
  trailerUrl: "https://www.youtube.com/watch?v=abcdefghijk",
};
const showtime = { id: "show-1", cinemaId: "cinema-1", startsAt: "2030-08-05T12:30:00Z", format: "2D" };

beforeEach(() => {
  setLanguage("vi");
  vi.stubGlobal("matchMedia", media => ({
    media, matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  act(() => setLanguage("vi"));
  vi.unstubAllGlobals();
});

function renderMovie(...movies) {
  vi.spyOn(client, "restoreSession").mockResolvedValue(null);
  const lists = {
    "/genres": [{ id: "animation", name: "Hoạt hình API" }, { id: "other", name: "Thể loại khác" }],
    "/cinemas": [{ id: "cinema-1", name: "Rạp kiểm thử", address: "Quận 1" }],
    "/showtimes": [showtime],
    "/posts": [],
  };
  const get = vi.spyOn(client.api, "get").mockImplementation(async path => {
    const items = lists[path];
    const data = items ? { items, pagination: { pageSize: 100, total: items.length } }
      : movies.find(candidate => path === `/movies/${candidate.id}`);
    return { data: { data } };
  });
  const router = createMemoryRouter([
    {
      path: "/",
      element: <CinemaShell hasRoute={() => false}><Outlet /></CinemaShell>,
      children: [{ path: "movies/:movieId", loader: loadMovie, Component: MoviePage }],
      HydrateFallback: () => null,
    },
  ], { initialEntries: [`/movies/${movies[0].id}`] });
  render(<AppProviders><RouterProvider router={router} /></AppProviders>);
  return { get, router };
}

it("uses the poster URL and localizes the poster alt with the movie title", async () => {
  const user = userEvent.setup();

  renderMovie(movie);

  const poster = await screen.findByRole("img", {
    name: `Poster phim ${movie.title}`,
  });

  const language = screen.getByRole("combobox", {
    name: "Ngôn ngữ",
  });

  expect(poster).toHaveAttribute("src", movie.posterUrl);

  await user.selectOptions(language, "en");

  expect(
    await screen.findByRole("img", {
      name: `Poster for ${movie.title}`,
    })
  ).toBe(poster);

  expect(
    screen.queryByRole("link", {
      name: "Movie share page",
    })
  ).not.toBeInTheDocument();

  await user.selectOptions(language, "vi");

  expect(
    await screen.findByRole("img", {
      name: `Poster phim ${movie.title}`,
    })
  ).toBe(poster);

  expect(
    screen.queryByRole("link", {
      name: "Trang chia sẻ phim",
    })
  ).not.toBeInTheDocument();
});

it.each([null, "", "   "])("keeps the poster area when the URL is %j", async posterUrl => {
  renderMovie({ ...movie, posterUrl });
  expect(await screen.findByRole("img", { name: `Chưa có poster cho phim ${movie.title}` }))
    .toHaveClass("film-cover", "film-cover-placeholder");
  expect(screen.queryByRole("img", { name: /Poster phim/ })).not.toBeInTheDocument();
});

it("replaces a failed poster and resets its state on movie navigation even for the same URL", async () => {
  const nextMovie = { ...movie, id: "next-movie", title: "Phim tiếp theo" };
  const { router } = renderMovie(movie, nextMovie);
  const poster = await screen.findByRole("img", { name: `Poster phim ${movie.title}` });
  fireEvent.error(poster);
  expect(screen.getByRole("img", { name: `Chưa có poster cho phim ${movie.title}` })).toHaveClass("film-cover");
  expect(poster).not.toBeInTheDocument();
  await act(() => router.navigate(`/movies/${nextMovie.id}`));
  expect(screen.getByRole("img", { name: `Poster phim ${nextMovie.title}` })).toHaveAttribute("src", movie.posterUrl);
});

it("localizes the poster fallback label and missing metadata without reloading the movie", async () => {
  const user = userEvent.setup();
  renderMovie({ ...movie, posterUrl: null, genreIds: [] });
  const fallback = await screen.findByRole("img", { name: `Chưa có poster cho phim ${movie.title}` });
  const film = within(screen.getByRole("article"));
  const director = film.getByText("Đạo diễn").nextElementSibling;
  expect(director).toHaveTextContent("Chưa có thông tin");

  await user.selectOptions(screen.getByRole("combobox", { name: "Ngôn ngữ" }), "en");
  expect(await screen.findByRole("img", { name: `Poster unavailable for ${movie.title}` })).toBe(fallback);
  expect(fallback).toHaveTextContent("Poster unavailable");
  expect(film.getByText("Director").nextElementSibling).toBe(director);
  expect(director).toHaveTextContent("Information unavailable");
});

it("retries with the new poster URL when the same movie is revalidated", async () => {
  const current = { ...movie };
  const { router } = renderMovie(current);
  fireEvent.error(await screen.findByRole("img", { name: `Poster phim ${movie.title}` }));
  current.posterUrl = "https://example.test/replacement.jpg";
  await act(() => router.revalidate());
  expect(await screen.findByRole("img", { name: `Poster phim ${movie.title}` })).toHaveAttribute("src", current.posterUrl);
});

it("uses Cinestar genres when the API omits genreIds and skips the genre lookup", async () => {
  const { get } = renderMovie({ ...movie, id: knownId });
  const content = within(await screen.findByRole("article"));
  const { genres, director, actors, release, format } = details[knownId];
  for (const value of [genres, director, actors, release.split("-").reverse().join("/"), "Nhật Bản", "Lồng tiếng", format]) {
    expect(content.getByText(value, { exact: true })).toBeVisible();
  }
  expect(get.mock.calls.some(([path]) => path === "/genres")).toBe(false);
});

it("localizes known genres and presentation details without changing the movie title or synopsis", async () => {
  const user = userEvent.setup();
  renderMovie({ ...movie, id: knownId });
  const content = within(await screen.findByRole("article"));
  await user.selectOptions(screen.getByRole("combobox", { name: "Ngôn ngữ" }), "en");
  expect(content.getByText("Animation", { exact: true })).toBeVisible();
  expect(content.getByText("Japan", { exact: true })).toBeVisible();
  expect(content.getByText("Dubbed", { exact: true })).toBeVisible();
  expect(content.getByRole("heading", { name: movie.title })).toBeVisible();
  expect(content.getByText(movie.synopsis)).toBeVisible();
});

it("uses API genres even when Cinestar has genres for the same movie", async () => {
  renderMovie({ ...movie, id: knownId, genreIds: ["animation"] });
  const content = within(await screen.findByRole("article"));
  expect(await content.findByText("Hoạt hình API")).toBeVisible();
  expect(content.queryByText(details[knownId].genres, { exact: true })).not.toBeInTheDocument();
  expect(content.getByText(details[knownId].director)).toBeVisible();
});

it("shows missing genre information for an empty API list without using Cinestar genres", async () => {
  const { get } = renderMovie({ ...movie, id: knownId, genreIds: [] });
  const content = within(await screen.findByRole("article"));
  expect(content.getByText("Thể loại").nextElementSibling).toHaveTextContent("Chưa có thông tin");
  expect(content.queryByText(details[knownId].genres, { exact: true })).not.toBeInTheDocument();
  expect(get.mock.calls.some(([path]) => path === "/genres")).toBe(false);
});

it("uses API genres, synopsis and trailer for an unmatched ID and keeps showtimes bookable", async () => {
  const { get } = renderMovie({ ...movie, genreIds: ["animation"] });
  expect(await screen.findByText("Hoạt hình API")).toBeVisible();
  expect(screen.queryByText("Thể loại khác")).not.toBeInTheDocument();
  expect(screen.getByText("Đạo diễn").nextElementSibling).toHaveTextContent("Chưa có thông tin");
  expect(screen.getByText(movie.synopsis)).toBeVisible();
  expect(screen.getByText("P")).toBeVisible();
  expect(screen.getByText("95 phút")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Xem trailer" }));
  expect(screen.getByTitle(`Trailer ${movie.title}`)).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/abcdefghijk");
  expect(screen.getByRole("link", { name: "Mở trên YouTube" })).toHaveAttribute("href", movie.trailerUrl);
  expect(await screen.findByRole("link", { name: /Rạp kiểm thử.*Chọn ghế/ })).toHaveAttribute("href", "/showtimes/show-1/seats");
  expect(get).toHaveBeenCalledWith("/showtimes", expect.objectContaining({ params: expect.objectContaining({ movieId: movie.id }) }));
});
