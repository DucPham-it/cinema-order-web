import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { setLanguage } from "../../lib/i18n.js";
import { MovieRatingInput, MovieRatingSummary } from "./MovieRating.jsx";

vi.mock("../../app/providers.jsx", () => ({ useSession: vi.fn() }));

const movieId = "00000000-0000-4000-8000-000000000010";
const response = (data) => ({ data: { data } });

let client;

function mountBoth() {
  const router = createMemoryRouter([
    {
      path: "/",
      element: (
        <>
          <MovieRatingSummary movieId={movieId} />
          <MovieRatingInput movieId={movieId} />
        </>
      ),
    },
  ]);
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
});

afterEach(() => {
  client.clear();
  vi.restoreAllMocks();
  setLanguage("vi");
});

it("displays Rating heading (VI/EN), average score, and count, and disables stars for guests", async () => {
  useSession.mockReturnValue({ user: null, ready: true });
  vi.spyOn(api, "get").mockResolvedValue(
    response({
      movieId,
      averageRating: 4.5,
      ratingCount: 12,
      viewerRating: null,
      canRate: false,
    }),
  );

  mountBoth();
  expect(await screen.findByText("4.5 / 5")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Đánh giá" })).toBeVisible();
  expect(screen.getByText("(12 lượt đánh giá)")).toBeVisible();
  expect(screen.getByRole("button", { name: "Đánh giá 5 sao" })).toBeDisabled();

  await act(async () => {
    await setLanguage("en");
  });
  expect(await screen.findByRole("heading", { name: "Rating" })).toBeVisible();
  expect(screen.getByText("(12 ratings)")).toBeVisible();
});

it("disables rating for logged-in users who have not watched the movie", async () => {
  useSession.mockReturnValue({ user: { id: "u1", role: "customer" }, ready: true });
  vi.spyOn(api, "get").mockResolvedValue(
    response({
      movieId,
      averageRating: null,
      ratingCount: 0,
      viewerRating: null,
      canRate: false,
    }),
  );

  mountBoth();
  expect(await screen.findByText("Chưa có đánh giá")).toBeVisible();
  expect(screen.getByText("(0 lượt đánh giá)")).toBeVisible();
  expect(
    screen.getByText("Bạn chỉ có thể đánh giá sau khi đã xem phim này (đã qua giờ chiếu)."),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Đánh giá 4 sao" })).toBeDisabled();
});

it("allows eligible users to submit a star rating and updates the summary live", async () => {
  useSession.mockReturnValue({ user: { id: "u1", role: "customer" }, ready: true });
  let summary = {
    movieId,
    averageRating: 4.0,
    ratingCount: 1,
    viewerRating: null,
    canRate: true,
  };
  vi.spyOn(api, "get").mockImplementation(async () => response(summary));
  vi.spyOn(api, "put").mockImplementation(async (_url, { rating }) => {
    summary = {
      movieId,
      averageRating: 4.5,
      ratingCount: 2,
      viewerRating: rating,
      canRate: true,
    };
    return response(summary);
  });

  mountBoth();
  const fiveStarBtn = await screen.findByRole("button", { name: "Đánh giá 5 sao" });
  await waitFor(() => expect(fiveStarBtn).toBeEnabled());

  fireEvent.click(fiveStarBtn);
  expect(await screen.findByText("Đã lưu đánh giá 5/5 sao.")).toBeVisible();
  expect(api.put).toHaveBeenCalledWith(`/movies/${movieId}/rating`, { rating: 5 });
  expect(await screen.findByText("4.5 / 5")).toBeVisible();
  expect(screen.getByText("(2 lượt đánh giá)")).toBeVisible();
});

it("shows error state with retry in both summary and input when initial rating fetch fails", async () => {
  useSession.mockReturnValue({ user: { id: "u1", role: "customer" }, ready: true });
  const getSpy = vi.spyOn(api, "get")
    .mockRejectedValueOnce(Object.assign(new Error("Internal Server Error"), { response: { status: 500 } }))
    .mockResolvedValueOnce(
      response({
        movieId,
        averageRating: 4.5,
        ratingCount: 2,
        viewerRating: null,
        canRate: true,
      }),
    );

  mountBoth();

  const alerts = await screen.findAllByRole("alert");
  expect(alerts).toHaveLength(2);
  for (const alert of alerts) {
    expect(alert).toHaveTextContent("Chưa tải được đánh giá. Vui lòng thử lại.");
  }
  expect(screen.queryByText("Chưa có đánh giá")).not.toBeInTheDocument();
  expect(screen.queryByText("(0 lượt đánh giá)")).not.toBeInTheDocument();
  expect(
    screen.queryByText("Bạn chỉ có thể đánh giá sau khi đã xem phim này (đã qua giờ chiếu)."),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Đánh giá 5 sao" })).toBeDisabled();

  const retryButtons = screen.getAllByRole("button", { name: "Thử lại" });
  expect(retryButtons).toHaveLength(2);
  fireEvent.click(retryButtons[0]);

  expect(await screen.findByText("4.5 / 5")).toBeVisible();
  expect(screen.getByText("(2 lượt đánh giá)")).toBeVisible();
  expect(screen.getByText("Chọn từ 1 đến 5 sao để đánh giá bộ phim này.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Đánh giá 5 sao" })).toBeEnabled();
  expect(getSpy).toHaveBeenCalledTimes(2);
});
