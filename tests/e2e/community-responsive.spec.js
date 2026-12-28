import { test, expect } from "@playwright/test";

const postId = "55555555-5555-4555-8555-555555555555";
const parentId = "66666666-6666-4666-8666-666666666666";
const replyId = "77777777-7777-4777-8777-777777777777";

for (const width of [360, 768, 1280]) {
  test(`Community comments responsive & accessibility at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });

    await page.route("**/api/v1/posts?*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          statusCode: 200,
          message: "OK",
          data: {
            items: [
              {
                id: postId,
                author: { id: "11111111-1111-4111-8111-111111111111", fullName: "Minh Anh", role: "customer" },
                movie: null,
                content: "Phim rất đáng xem trên màn hình lớn!",
                imageUrl: null,
                reactionCounts: { like: 2, love: 1, haha: 0, wow: 0, sad: 0, angry: 0, dizzy: 0, total: 3 },
                viewerReaction: null,
                commentCount: 1,
                createdAt: "2026-12-26T12:00:00.000Z",
                updatedAt: null,
              },
            ],
            pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
          },
        }),
      });
    });

    await page.route(`**/api/v1/posts/${postId}/comments*`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          statusCode: 200,
          message: "OK",
          data: {
            items: [
              {
                id: parentId,
                postId,
                parentCommentId: null,
                author: null,
                content: null,
                isDeleted: true,
                createdAt: "2026-12-26T12:05:00.000Z",
                updatedAt: null,
              },
              {
                id: replyId,
                postId,
                parentCommentId: parentId,
                author: { id: "22222222-2222-4222-8222-222222222222", fullName: "Hoàng Nam", role: "customer" },
                content: "Phản hồi vẫn giữ nguyên sau khi bình luận cha bị xóa.",
                isDeleted: false,
                createdAt: "2026-12-26T12:06:00.000Z",
                updatedAt: null,
              },
            ],
            pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
          },
        }),
      });
    });

    await page.goto("/");
    await page.getByRole("main").getByRole("link", { name: "Mặt Trời" }).click();

    const section = page.getByRole("region", { name: "Bình luận về phim" });
    await expect(section).toBeVisible();
    await expect(section.getByText("Phim rất đáng xem trên màn hình lớn!")).toBeVisible();

    const commentBtn = section.getByRole("button", { name: "Phản hồi (1)" });
    await expect(commentBtn).toHaveAttribute("aria-expanded", "false");
    await commentBtn.click();
    await expect(commentBtn).toHaveAttribute("aria-expanded", "true");

    await expect(section.getByText("Bình luận này đã bị xóa.")).toBeVisible();
    await expect(section.getByText("Phản hồi vẫn giữ nguyên sau khi bình luận cha bị xóa.")).toBeVisible();

    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    expect(await fits()).toBe(true);

    await page.getByRole("combobox", { name: "Ngôn ngữ" }).selectOption("en");
    const english = page.getByRole("region", { name: "Movie comments" });
    await expect(english.getByRole("button", { name: "Replies (1)" })).toHaveAttribute("aria-expanded", "true");
    await expect(english.getByText("This comment was deleted.")).toBeVisible();
    await expect(english.getByText("Phản hồi vẫn giữ nguyên sau khi bình luận cha bị xóa.")).toBeVisible();
    await expect(english.getByRole("button", { name: "Like", exact: true })).toBeVisible();
    expect(await fits()).toBe(true);

    await page.getByRole("combobox", { name: "Language" }).selectOption("vi");
    await expect(commentBtn).toHaveAttribute("aria-expanded", "true");
    await expect(section.getByText("Bình luận này đã bị xóa.")).toBeVisible();
  });
}
