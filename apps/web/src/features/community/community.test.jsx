import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { MovieCommentsSection } from "./MovieCommentsSection.jsx";

vi.mock("../../app/providers.jsx", () => ({ useSession: vi.fn() }));

const authorId = "11111111-1111-4111-8111-111111111111";
const movieId = "44444444-4444-4444-8444-444444444444";
const postId = "55555555-5555-4555-8555-555555555555";
const commentId = "66666666-6666-4666-8666-666666666666";

const samplePost = {
  id: postId,
  author: { id: authorId, fullName: "Minh Anh", role: "customer" },
  movie: { id: movieId, title: "Dune: Phần Hai", slug: "dune-2", posterUrl: null },
  content: "Phim quá mãn nhãn!",
  imageUrl: "https://example.com/dune.jpg",
  reactionCounts: { like: 1, love: 0, haha: 0, wow: 0, sad: 0, angry: 0, dizzy: 2, total: 3 },
  viewerReaction: null,
  commentCount: 1,
  createdAt: "2026-12-26T12:00:00.000Z",
  updatedAt: null,
};

const sampleReply = {
  id: commentId,
  postId,
  parentCommentId: null,
  author: { id: authorId, fullName: "Minh Anh", role: "customer" },
  content: "Đoạn cuối cực kỳ cuốn!",
  createdAt: "2026-12-26T12:10:00.000Z",
  updatedAt: null,
};

const envelope = (data) => ({ data: { data } });

let client;
function mount() {
  const router = createMemoryRouter([
    { path: "/movies/:movieId", element: <MovieCommentsSection movieId={movieId} /> },
    { path: "/login", element: <div>Login Page</div> },
  ], { initialEntries: [`/movies/${movieId}`] });
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.spyOn(api, "get").mockImplementation(async (path) => {
    if (path === "/posts") return envelope({ items: [samplePost], pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 } });
    if (path === `/posts/${postId}/comments`) return envelope({ items: [sampleReply], pagination: { page: 1, pageSize: 50, total: 1, totalPages: 1 } });
    return envelope({});
  });
});

afterEach(() => {
  client.clear();
  vi.restoreAllMocks();
});

it("shows empty message when movie has no comments yet", async () => {
  useSession.mockReturnValue({ ready: true, user: null });
  api.get.mockImplementation(async (path) => {
    if (path === "/posts") return envelope({ items: [], pagination: { page: 1, pageSize: 10, total: 0, totalPages: 0 } });
    return envelope({});
  });
  mount();

  expect(await screen.findByText("Chưa có bình luận nào.")).toBeInTheDocument();
  expect(screen.getByText(/Đăng nhập ngay/i)).toBeInTheDocument();
});

it("allows signed-in users to insert hover emoji, paste/upload image, react with dizzy, and reply", async () => {
  useSession.mockReturnValue({ ready: true, user: { id: authorId, role: "customer", fullName: "Minh Anh" } });

  const origCreateObjectURL = URL.createObjectURL;
  const origRevokeObjectURL = URL.revokeObjectURL;
  URL.createObjectURL = vi.fn(() => "blob:preview-1");
  URL.revokeObjectURL = vi.fn();
  const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: true });

  const postSpy = vi.spyOn(api, "post").mockImplementation(async (path, body) => {
    if (path === "/posts/upload-url") {
      return envelope({
        uploadUrl: "https://demo.supabase.co/storage/v1/object/upload/sign/community-images/p.png?token=t",
        publicUrl: "https://demo.supabase.co/storage/v1/object/public/community-images/p.png",
        method: "PUT",
        headers: { "Content-Type": "image/png" },
        expiresInSeconds: 120,
      });
    }
    if (path === "/posts") {
      return envelope({ ...samplePost, id: "99999999-9999-4999-8999-000000000001", content: body.content, imageUrl: body.imageUrl });
    }
    if (path === `/posts/${postId}/comments`) {
      return envelope({ ...sampleReply, id: "99999999-9999-4999-8999-000000000002", content: body.content });
    }
    return envelope({});
  });

  const putSpy = vi.spyOn(api, "put").mockResolvedValue(
    envelope({
      postId,
      viewerReaction: "dizzy",
      reactionCounts: { like: 1, love: 0, haha: 0, wow: 0, sad: 0, angry: 0, dizzy: 3, total: 4 },
    }),
  );

  try {
    mount();
    expect(await screen.findByText("Phim quá mãn nhãn!")).toBeInTheDocument();

    const textarea = screen.getByPlaceholderText("Nhập bình luận của bạn tại đây…");
    fireEvent.change(textarea, { target: { value: "Xem cực đã " } });

    // Click monochrome icon button & insert dizzy emoji
    expect(screen.getByRole("button", { name: "Thêm ảnh" })).toBeInTheDocument();
    expect(screen.queryByText(/\/5000/)).not.toBeInTheDocument();
    expect(screen.queryByText("Thành viên")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Chọn biểu tượng cảm xúc" }));
    fireEvent.click(screen.getByRole("button", { name: "Chèn biểu tượng Chóng mặt" }));
    expect(textarea.value).toContain("😵‍💫");

    // Paste image file
    const file = new File(["png-bytes"], "ticket.png", { type: "image/png" });
    fireEvent.paste(textarea, {
      clipboardData: { items: [{ type: "image/png", getAsFile: () => file }] },
    });
    expect(await screen.findByAltText("Xem trước ảnh tải lên")).toHaveAttribute("src", "blob:preview-1");

    fireEvent.click(screen.getByRole("button", { name: "Gửi bình luận" }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith("/posts/upload-url", {
        contentType: "image/png",
        fileSize: file.size,
      });
      expect(fetchSpy).toHaveBeenCalled();
      expect(postSpy).toHaveBeenCalledWith("/posts", {
        content: expect.stringContaining("Xem cực đã"),
        movieId,
        imageUrl: "https://demo.supabase.co/storage/v1/object/public/community-images/p.png",
      });
    });

    // Hover reaction button & pick dizzy (😵‍💫)
    fireEvent.mouseEnter(screen.getByRole("button", { name: "Thích" }));
    fireEvent.click(screen.getByRole("button", { name: /Chóng mặt \(2\)/i }));
    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith(`/posts/${postId}/reaction`, { type: "dizzy" });
    });

    fireEvent.click(screen.getByRole("button", { name: "Phản hồi (1)" }));
    expect(await screen.findByText("Đoạn cuối cực kỳ cuốn!")).toBeInTheDocument();
  } finally {
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
  }
});

it("scopes viewerReaction cache updates strictly to the current user", async () => {
  const otherUserId = "22222222-2222-4222-8222-222222222222";
  useSession.mockReturnValue({ ready: true, user: { id: authorId, role: "customer", fullName: "Minh Anh" } });

  // Pre-seed cache entries for another user and a guest viewer
  const guestKey = ["community", "posts", { page: 1, movieId, viewerId: null }];
  const otherKey = ["community", "posts", { page: 1, movieId, viewerId: otherUserId }];
  const seedData = { items: [samplePost], pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 } };
  client.setQueryData(guestKey, seedData);
  client.setQueryData(otherKey, seedData);

  let reacted = false;
  api.get.mockImplementation(async (path) => {
    if (path === "/posts") {
      return envelope({
        items: [reacted ? { ...samplePost, viewerReaction: "love" } : samplePost],
        pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
      });
    }
    return envelope({});
  });

  vi.spyOn(api, "put").mockImplementation(async () => {
    reacted = true;
    return envelope({
      postId,
      viewerReaction: "love",
      reactionCounts: { like: 1, love: 1, haha: 0, wow: 0, sad: 0, angry: 0, dizzy: 2, total: 4 },
    });
  });

  mount();
  expect(await screen.findByText("Phim quá mãn nhãn!")).toBeInTheDocument();

  fireEvent.mouseEnter(screen.getByRole("button", { name: "Thích" }));
  fireEvent.click(screen.getByRole("button", { name: /Yêu thích \(0\)/i }));

  await waitFor(() => {
    const authorCache = client.getQueryData(["community", "posts", { page: 1, movieId, viewerId: authorId }]);
    expect(authorCache?.items?.[0]?.viewerReaction).toBe("love");
  });

  // Guest and other user caches must NOT inherit author's viewerReaction
  expect(client.getQueryData(guestKey)?.items?.[0]?.viewerReaction).toBeNull();
  expect(client.getQueryData(otherKey)?.items?.[0]?.viewerReaction).toBeNull();
});

it("renders deleted parent placeholder while preserving replies and supports comment pagination & keyboard a11y", async () => {
  useSession.mockReturnValue({ ready: true, user: { id: authorId, role: "customer", fullName: "Minh Anh" } });

  const deletedParent = {
    id: commentId,
    postId,
    parentCommentId: null,
    author: null,
    content: null,
    isDeleted: true,
    createdAt: "2026-12-26T12:10:00.000Z",
    updatedAt: null,
  };
  const activeReply = {
    id: "77777777-7777-4777-8777-777777777777",
    postId,
    parentCommentId: commentId,
    author: { id: authorId, fullName: "Minh Anh", role: "customer" },
    content: "Phản hồi vẫn hiển thị khi cha bị xóa!",
    isDeleted: false,
    createdAt: "2026-12-26T12:12:00.000Z",
    updatedAt: null,
  };
  const page2Comment = {
    id: "88888888-8888-4888-8888-888888888888",
    postId,
    parentCommentId: null,
    author: { id: authorId, fullName: "Minh Anh", role: "customer" },
    content: "Bình luận ở trang 2",
    isDeleted: false,
    createdAt: "2026-12-26T12:20:00.000Z",
    updatedAt: null,
  };

  api.get.mockImplementation(async (path, config) => {
    if (path === "/posts") {
      return envelope({ items: [samplePost], pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 } });
    }
    if (path === `/posts/${postId}/comments`) {
      if (config?.params?.page === 2) {
        return envelope({ items: [page2Comment], pagination: { page: 2, pageSize: 20, total: 21, totalPages: 2 } });
      }
      return envelope({
        items: [deletedParent, activeReply],
        pagination: { page: 1, pageSize: 20, total: 21, totalPages: 2 },
      });
    }
    return envelope({});
  });

  mount();
  expect(await screen.findByText("Phim quá mãn nhãn!")).toBeInTheDocument();

  // Keyboard Escape closes emoji picker tray
  const iconButton = screen.getByRole("button", { name: "Chọn biểu tượng cảm xúc" });
  fireEvent.click(iconButton);
  expect(iconButton).toHaveAttribute("aria-expanded", "true");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(iconButton).toHaveAttribute("aria-expanded", "false");

  // Open comments -> deleted parent placeholder + preserved reply + pagination controls
  fireEvent.click(screen.getByRole("button", { name: "Phản hồi (1)" }));
  expect(await screen.findByText("Bình luận này đã bị xóa.")).toBeInTheDocument();
  expect(screen.getByText("Phản hồi vẫn hiển thị khi cha bị xóa!")).toBeInTheDocument();

  const paginationNav = screen.getByRole("navigation", { name: "Phân trang phản hồi" });
  expect(paginationNav).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
  expect(await screen.findByText("Bình luận ở trang 2")).toBeInTheDocument();
});

it("shows a delete confirmation dialog with Hủy and Xóa buttons before deleting a comment or reply", async () => {
  useSession.mockReturnValue({ ready: true, user: { id: authorId, role: "customer", fullName: "Minh Anh" } });
  const deleteSpy = vi.spyOn(api, "delete").mockResolvedValue(envelope({ deleted: true }));

  mount();
  expect(await screen.findByText("Phim quá mãn nhãn!")).toBeInTheDocument();

  // Clicking delete icon opens the confirmation dialog instead of deleting immediately
  fireEvent.click(screen.getByRole("button", { name: "Xóa" }));
  const dialog = screen.getByRole("alertdialog");
  expect(dialog).toBeInTheDocument();
  expect(deleteSpy).not.toHaveBeenCalled();

  // Clicking "Hủy" closes the dialog without deleting
  fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(deleteSpy).not.toHaveBeenCalled();

  // Open again and press Escape to cancel
  fireEvent.click(screen.getByRole("button", { name: "Xóa" }));
  expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(deleteSpy).not.toHaveBeenCalled();

  // Open again and click "Xóa" in dialog to confirm deletion
  fireEvent.click(screen.getByRole("button", { name: "Xóa" }));
  const confirmDialog = screen.getByRole("alertdialog");
  fireEvent.click(confirmDialog.querySelector(".community-dialog-confirm-btn"));

  await waitFor(() => {
    expect(deleteSpy).toHaveBeenCalledWith(`/posts/${postId}`);
  });
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
