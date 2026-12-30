import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { setLanguage } from "../../lib/i18n.js";
import { AdminComments } from "./comments.jsx";

vi.mock("../../app/providers.jsx", () => ({ useSession: vi.fn() }));

const movieId = "00000000-0000-4000-8000-000000000010";
const postId = "00000000-0000-4000-8000-000000000101";
const replyId = "00000000-0000-4000-8000-000000000201";

const movies = [{ id: movieId, title: "Dune: Phần Hai", status: "now_showing" }];
const response = (data) => ({ data: { data } });

let client;
let items;

function mount() {
  const router = createMemoryRouter([{ path: "/", element: <AdminComments /> }]);
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  client = new QueryClient();
  items = [
    {
      id: postId,
      kind: "post",
      postId,
      parentCommentId: null,
      author: { id: "u1", fullName: "Minh Anh", email: "minh.anh@example.test", role: "customer" },
      movie: { id: movieId, title: "Dune: Phần Hai", slug: "dune-phan-hai", posterUrl: null },
      content: "Phim rất hay!",
      imageUrl: null,
      moderationStatus: "approved",
      moderationReason: null,
      moderatedBy: null,
      moderatedAt: null,
      createdAt: "2026-12-27T10:00:00.000Z",
      updatedAt: null,
    },
    {
      id: replyId,
      kind: "reply",
      postId,
      parentCommentId: null,
      author: { id: "u2", fullName: "Hoàng Nam", email: "hoang.nam@example.test", role: "customer" },
      movie: { id: movieId, title: "Dune: Phần Hai", slug: "dune-phan-hai", posterUrl: null },
      content: "Nội dung quảng cáo spam",
      imageUrl: null,
      moderationStatus: "hidden",
      moderationReason: "Spam hoặc quảng cáo trái phép",
      moderatedBy: { id: "a1", fullName: "Quản trị viên" },
      moderatedAt: "2026-12-27T11:00:00.000Z",
      createdAt: "2026-12-27T10:05:00.000Z",
      updatedAt: null,
    },
  ];

  useSession.mockReturnValue({
    user: { id: "a1", role: "admin", cinemaId: null },
    version: 1,
    isCurrent: () => true,
  });

  vi.spyOn(window, "confirm").mockReturnValue(true);

  vi.spyOn(api, "get").mockImplementation(async (url, { params } = {}) => {
    if (url === "/admin/movies") {
      return response({ items: movies, pagination: { page: 1, pageSize: 100, total: movies.length } });
    }
    const status = params?.status;
    const filtered = status ? items.filter((item) => item.moderationStatus === status) : items;
    return response({
      items: filtered,
      pagination: { page: params?.page ?? 1, pageSize: params?.pageSize ?? 12, total: filtered.length },
      counts: {
        total: items.length,
        approved: items.filter((item) => item.moderationStatus === "approved").length,
        hidden: items.filter((item) => item.moderationStatus === "hidden").length,
      },
    });
  });

  vi.spyOn(api, "patch").mockImplementation(async (url, body) => {
    const id = url.includes(postId) ? postId : replyId;
    items = items.map((item) =>
      item.id === id
        ? {
            ...item,
            moderationStatus: body.status,
            moderationReason: body.status === "hidden" ? body.reason : null,
            moderatedBy: { id: "a1", fullName: "Quản trị viên" },
            moderatedAt: "2026-12-28T09:00:00.000Z",
          }
        : item,
    );
    return response(items.find((item) => item.id === id));
  });

  vi.spyOn(api, "delete").mockImplementation(async (url) => {
    const id = url.includes(postId) ? postId : replyId;
    items = items.filter((item) => item.id !== id);
    return response({ deleted: true });
  });

  vi.spyOn(api, "post").mockImplementation(async (url, body) => {
    if (url === "/admin/comments/bulk-delete") {
      if (body.mode === "selected") {
        const ids = new Set(body.items.map((item) => item.id));
        const deletedPosts = items.filter((item) => ids.has(item.id) && item.kind === "post").length;
        const deletedReplies = items.filter((item) => ids.has(item.id) && item.kind === "reply").length;
        items = items.filter((item) => !ids.has(item.id));
        return response({ deletedPosts, deletedReplies, totalDeleted: deletedPosts + deletedReplies });
      }
      const deleted = items.filter((item) => {
        if (body.status && body.status !== "all" && item.moderationStatus !== body.status) return false;
        if (body.type && body.type !== "all" && item.kind !== body.type) return false;
        return true;
      });
      const ids = new Set(deleted.map((item) => item.id));
      const deletedPosts = deleted.filter((item) => item.kind === "post").length;
      const deletedReplies = deleted.filter((item) => item.kind === "reply").length;
      items = items.filter((item) => !ids.has(item.id));
      return response({ deletedPosts, deletedReplies, totalDeleted: deletedPosts + deletedReplies });
    }
    if (url === "/admin/comments/bulk-moderation") {
      const ids =
        body.mode === "selected"
          ? new Set(body.items.map((item) => item.id))
          : new Set(items.map((item) => item.id));
      let updatedPosts = 0;
      let updatedReplies = 0;
      items = items.map((item) => {
        if (!ids.has(item.id) || item.moderationStatus === body.targetStatus) return item;
        if (item.kind === "post") updatedPosts += 1;
        else updatedReplies += 1;
        return {
          ...item,
          moderationStatus: body.targetStatus,
          moderationReason: body.targetStatus === "hidden" ? body.reason : null,
          moderatedBy: { id: "a1", fullName: "Quản trị viên" },
          moderatedAt: "2026-12-28T09:00:00.000Z",
        };
      });
      return response({ updatedPosts, updatedReplies, totalUpdated: updatedPosts + updatedReplies });
    }
    throw new Error(`Unexpected POST ${url}`);
  });
});

afterEach(() => {
  client.clear();
  vi.restoreAllMocks();
  setLanguage("vi");
});

it("hides an approved comment with a reason and restores a hidden reply", async () => {
  mount();
  await screen.findByText("Phim rất hay!");
  expect(screen.getByText("Tất cả (2)")).toBeVisible();
  expect(screen.getByText("Đang hiển thị (1)")).toBeVisible();
  expect(screen.getByText("Đã ẩn (1)")).toBeVisible();

  // Hide the approved post
  fireEvent.click(screen.getByRole("button", { name: "Ẩn" }));
  fireEvent.click(await screen.findByRole("button", { name: "Tiết lộ nội dung phim (Spoiler)" }));
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận ẩn" }));

  await screen.findByText("Đã ẩn bình luận khỏi giao diện người dùng.");
  expect(api.patch).toHaveBeenCalledWith(
    `/admin/posts/${postId}/moderation`,
    { status: "hidden", reason: "Tiết lộ nội dung phim (Spoiler)" },
    { skipRefresh: true },
  );

  // Restore the hidden reply
  const restoreButtons = await screen.findAllByRole("button", { name: "Hiện lại" });
  fireEvent.click(restoreButtons[1]);
  await screen.findByText("Đã khôi phục hiển thị bình luận.");
  expect(api.patch).toHaveBeenCalledWith(
    `/admin/comments/${replyId}/moderation`,
    { status: "approved", reason: null },
    { skipRefresh: true },
  );
});

it("filters by status tab and deletes a comment after confirmation", async () => {
  mount();
  await screen.findByText("Phim rất hay!");

  fireEvent.click(screen.getByRole("button", { name: "Đã ẩn (1)" }));
  await waitFor(() => {
    expect(api.get).toHaveBeenCalledWith(
      "/admin/comments",
      expect.objectContaining({ params: expect.objectContaining({ status: "hidden", page: 1 }) }),
    );
  });

  const deleteButtons = await screen.findAllByRole("button", { name: "Xóa" });
  fireEvent.click(deleteButtons[0]);
  await screen.findByText("Đã xóa bình luận.");
  expect(api.delete).toHaveBeenCalledWith(`/comments/${replyId}`, { skipRefresh: true });
});

it("translates labels cleanly when switching to English", async () => {
  mount();
  await screen.findByText("Kiểm duyệt bình luận");
  await act(async () => {
    await setLanguage("en");
  });
  expect(await screen.findByText("Comment moderation")).toBeVisible();
  expect(screen.getByText("All (2)")).toBeVisible();
  expect(screen.getByText("Visible (1)")).toBeVisible();
  expect(screen.getByText("Hidden (1)")).toBeVisible();
  expect(screen.getByText("Select all")).toBeVisible();
  expect(screen.getByRole("button", { name: "Delete all (2)" })).toBeVisible();
});

it("supports multi-select, select all, and deleting selected items", async () => {
  mount();
  await screen.findByText("Phim rất hay!");

  fireEvent.click(screen.getByRole("checkbox", { name: "Chọn bình luận của Minh Anh" }));
  expect(screen.getByText("Đã chọn 1 mục.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Xóa đã chọn (1)" }));

  await screen.findByText("Đã xóa 1 bình luận.");
  expect(api.post).toHaveBeenCalledWith(
    "/admin/comments/bulk-delete",
    { mode: "selected", items: [{ id: postId, kind: "post" }] },
    { skipRefresh: true },
  );
  expect(screen.queryByText("Phim rất hay!")).toBeNull();
  expect(screen.getByText("Nội dung quảng cáo spam")).toBeVisible();
});

it("applies delete all to the active filter", async () => {
  mount();
  await screen.findByText("Phim rất hay!");

  fireEvent.click(screen.getByRole("button", { name: "Đã ẩn (1)" }));
  await screen.findByRole("button", { name: "Xóa tất cả theo bộ lọc (1)" });

  fireEvent.click(screen.getByRole("checkbox", { name: "Chọn tất cả" }));
  expect(screen.getByText("Đã chọn 1 mục.")).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Xóa tất cả theo bộ lọc (1)" }));
  await screen.findByText("Đã xóa 1 bình luận.");
  expect(api.post).toHaveBeenCalledWith(
    "/admin/comments/bulk-delete",
    { mode: "filter", type: "all", status: "hidden" },
    { skipRefresh: true },
  );
});

it("hides selected items with a shared reason", async () => {
  mount();
  await screen.findByText("Phim rất hay!");

  fireEvent.click(screen.getByRole("checkbox", { name: "Chọn tất cả" }));
  fireEvent.click(screen.getByRole("button", { name: "Ẩn đã chọn (2)" }));
  await screen.findByRole("heading", { name: "Ẩn các bình luận đã chọn (2)" });
  fireEvent.click(screen.getByRole("button", { name: "Spam hoặc quảng cáo trái phép" }));
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận ẩn" }));

  await screen.findByText("Đã ẩn 1 bình luận.");
  expect(api.post).toHaveBeenCalledWith(
    "/admin/comments/bulk-moderation",
    {
      mode: "selected",
      targetStatus: "hidden",
      reason: "Spam hoặc quảng cáo trái phép",
      items: [
        { id: postId, kind: "post" },
        { id: replyId, kind: "reply" },
      ],
    },
    { skipRefresh: true },
  );
});

it("closes filter bulk-hide confirmation when selection is cleared and re-selected to one item", async () => {
  api.get.mockImplementation(async (url, { params } = {}) => {
    if (url === "/admin/movies") {
      return response({ items: movies, pagination: { page: 1, pageSize: 100, total: movies.length } });
    }
    return response({
      items,
      pagination: { page: params?.page ?? 1, pageSize: 12, total: 24 },
      counts: { total: 24, approved: 12, hidden: 12 },
    });
  });

  mount();
  await screen.findByText("Phim rất hay!");

  fireEvent.click(screen.getByRole("checkbox", { name: "Chọn tất cả" }));
  fireEvent.click(screen.getByRole("button", { name: "Chọn tất cả 24 mục theo bộ lọc" }));
  fireEvent.click(screen.getByRole("button", { name: "Ẩn tất cả (24)" }));
  await screen.findByRole("heading", { name: "Ẩn tất cả (24)" });

  fireEvent.click(screen.getByRole("button", { name: "Bỏ chọn tất cả" }));
  expect(screen.queryByRole("heading", { name: "Ẩn tất cả (24)" })).toBeNull();

  fireEvent.click(screen.getByRole("checkbox", { name: "Chọn bình luận của Minh Anh" }));
  fireEvent.click(screen.getByRole("button", { name: "Ẩn đã chọn (1)" }));
  await screen.findByRole("heading", { name: "Ẩn các bình luận đã chọn (1)" });
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận ẩn" }));

  await screen.findByText("Đã ẩn 1 bình luận.");
  expect(api.post).toHaveBeenCalledWith(
    "/admin/comments/bulk-moderation",
    {
      mode: "selected",
      targetStatus: "hidden",
      reason: null,
      items: [{ id: postId, kind: "post" }],
    },
    { skipRefresh: true },
  );
});

it("closes selected bulk-hide confirmation when selection changes before confirming", async () => {
  mount();
  await screen.findByText("Phim rất hay!");

  fireEvent.click(screen.getByRole("checkbox", { name: "Chọn bình luận của Minh Anh" }));
  fireEvent.click(screen.getByRole("button", { name: "Ẩn đã chọn (1)" }));
  await screen.findByRole("heading", { name: "Ẩn các bình luận đã chọn (1)" });

  fireEvent.click(screen.getByRole("checkbox", { name: "Chọn bình luận của Hoàng Nam" }));
  expect(screen.queryByRole("heading", { name: "Ẩn các bình luận đã chọn (1)" })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Ẩn đã chọn (2)" }));
  await screen.findByRole("heading", { name: "Ẩn các bình luận đã chọn (2)" });
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận ẩn" }));

  await screen.findByText("Đã ẩn 1 bình luận.");
  expect(api.post).toHaveBeenCalledWith(
    "/admin/comments/bulk-moderation",
    {
      mode: "selected",
      targetStatus: "hidden",
      reason: null,
      items: [
        { id: postId, kind: "post" },
        { id: replyId, kind: "reply" },
      ],
    },
    { skipRefresh: true },
  );
});
