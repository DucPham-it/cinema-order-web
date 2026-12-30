import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { describe, expect, test, vi } from "vitest";
import { AppError, createApp } from "../../../packages/server/http.js";
import { createCommunityRepository, emptyReactionCounts } from "../src/modules/community/repository.js";
import { createCommunityAdminRouter, createCommunityRouter } from "../src/modules/community/routes.js";
import { REACTION_TYPES } from "../src/modules/community/schemas.js";
import { createCommunityService } from "../src/modules/community/service.js";
import { createCommunityUploadService } from "../src/modules/community/uploads.js";

const authorId = "11111111-1111-4111-8111-111111111111";
const otherUserId = "22222222-2222-4222-8222-222222222222";
const adminId = "33333333-3333-4333-8333-333333333333";
const movieId = "44444444-4444-4444-8444-444444444444";
const md5MovieId = "a1b2c3d4-e5f6-0789-0123-456789abcdef"; // non-v4 md5(...)::uuid style
const postId = "55555555-5555-4555-8555-555555555555";
const commentId = "66666666-6666-4666-8666-666666666666";
const replyId = "77777777-7777-4777-8777-777777777777";
const otherPostId = "88888888-8888-4888-8888-888888888888";

const users = {
  author: { id: authorId, sub: authorId, role: "customer", fullName: "Minh Anh" },
  other: { id: otherUserId, sub: otherUserId, role: "customer", fullName: "Hoàng Nam" },
  staff: { id: otherUserId, sub: otherUserId, role: "staff", fullName: "Nhân Viên" },
  admin: { id: adminId, sub: adminId, role: "admin", fullName: "Quản Trị" },
};

function createFakeAuth(resolveUser) {
  return {
    authenticate(req, _res, next) {
      const user = resolveUser(req);
      if (!user) throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
      req.user = user;
      return next();
    },
    optionalAuthenticate(req, _res, next) {
      const user = resolveUser(req);
      if (user) req.user = user;
      return next();
    },
  };
}

function createInMemoryCommunityRepo() {
  const movies = new Map([
    [movieId, { id: movieId, title: "Dune: Phần Hai", slug: "dune-phan-hai", posterUrl: "https://example.com/dune.jpg" }],
    [md5MovieId, { id: md5MovieId, title: "Up", slug: "phim-demo-1", posterUrl: null }],
  ]);
  const profiles = new Map([
    [authorId, { id: authorId, fullName: "Minh Anh", email: "minh.anh@example.test", role: "customer" }],
    [otherUserId, { id: otherUserId, fullName: "Hoàng Nam", email: "hoang.nam@example.test", role: "customer" }],
    [adminId, { id: adminId, fullName: "Quản Trị", email: "admin@example.test", role: "admin" }],
  ]);
  const posts = new Map();
  const reactions = new Map(); // key: `${postId}:${userId}` -> type
  const comments = new Map();

  let seq = 1;
  const nextUuid = () => {
    const hex = String(seq++).padStart(12, "0");
    return `99999999-9999-4999-8999-${hex}`;
  };

  function buildReactionCounts(targetPostId) {
    const counts = emptyReactionCounts();
    for (const [key, type] of reactions.entries()) {
      if (key.startsWith(`${targetPostId}:`)) {
        counts[type] += 1;
        counts.total += 1;
      }
    }
    return counts;
  }

  function hydratePost(row, viewerUserId) {
    const commentCount = Array.from(comments.values()).filter(
      (c) => c.postId === row.id && !c.deletedAt && c.moderationStatus === "approved",
    ).length;
    const authorProfile = profiles.get(row.authorId);
    return {
      id: row.id,
      author: { id: authorProfile.id, fullName: authorProfile.fullName, role: authorProfile.role },
      movie: row.movieId ? movies.get(row.movieId) : null,
      content: row.content,
      imageUrl: row.imageUrl,
      reactionCounts: buildReactionCounts(row.id),
      viewerReaction: viewerUserId ? (reactions.get(`${row.id}:${viewerUserId}`) ?? null) : null,
      commentCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  function formatAdminItem(row, kind) {
    const author = profiles.get(row.authorId);
    const parentPost = kind === "reply" ? posts.get(row.postId) : row;
    const movie = parentPost?.movieId ? movies.get(parentPost.movieId) : null;
    const moderator = row.moderatedBy ? profiles.get(row.moderatedBy) : null;
    return {
      id: row.id,
      kind,
      postId: kind === "reply" ? row.postId : row.id,
      parentCommentId: kind === "reply" ? row.parentCommentId : null,
      author: { id: author.id, fullName: author.fullName, email: author.email, role: author.role },
      movie,
      content: row.content,
      imageUrl: kind === "post" ? row.imageUrl : null,
      moderationStatus: row.moderationStatus,
      moderationReason: row.moderationReason,
      moderatedBy: moderator ? { id: moderator.id, fullName: moderator.fullName } : null,
      moderatedAt: row.moderatedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  return {
    posts,
    comments,
    async listPosts({ page, pageSize, movieId: mId, authorId: aId, viewerUserId }) {
      let list = Array.from(posts.values()).filter((p) => !p.deletedAt && p.moderationStatus === "approved");
      if (mId) list = list.filter((p) => p.movieId === mId);
      if (aId) list = list.filter((p) => p.authorId === aId);
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const slice = list.slice((page - 1) * pageSize, page * pageSize);
      return {
        items: slice.map((row) => hydratePost(row, viewerUserId)),
        pagination: { page, pageSize, total: list.length, totalPages: Math.ceil(list.length / pageSize) },
      };
    },
    async findPostById(id, viewerUserId) {
      const row = posts.get(id);
      if (!row || row.deletedAt || row.moderationStatus !== "approved") return null;
      return hydratePost(row, viewerUserId);
    },
    async findActivePostMeta(id, { includeHidden = false } = {}) {
      const row = posts.get(id);
      if (!row || row.deletedAt) return null;
      if (!includeHidden && row.moderationStatus !== "approved") return null;
      return { id: row.id, authorId: row.authorId, moderationStatus: row.moderationStatus };
    },
    async movieExists(id) {
      return movies.has(id);
    },
    async createPost({ authorId: aId, content, movieId: mId, imageUrl }) {
      const id = posts.size === 0 ? postId : nextUuid();
      const row = {
        id,
        authorId: aId,
        movieId: mId ?? null,
        content,
        imageUrl: imageUrl ?? null,
        moderationStatus: "approved",
        moderationReason: null,
        moderatedBy: null,
        moderatedAt: null,
        createdAt: new Date(Date.UTC(2026, 11, 26, 12, seq)).toISOString(),
        updatedAt: null,
        deletedAt: null,
      };
      posts.set(id, row);
      return hydratePost(row, aId);
    },
    async updatePost(id, patch, viewerUserId) {
      const row = posts.get(id);
      if (!row || row.deletedAt) return null;
      if (patch.content !== undefined) row.content = patch.content;
      if (patch.movieId !== undefined) row.movieId = patch.movieId;
      if (patch.imageUrl !== undefined) row.imageUrl = patch.imageUrl;
      row.updatedAt = new Date().toISOString();
      return hydratePost(row, viewerUserId);
    },
    async softDeletePost(id) {
      const row = posts.get(id);
      if (!row || row.deletedAt) return false;
      row.deletedAt = new Date().toISOString();
      return true;
    },
    async upsertReaction({ postId: pId, userId, type }) {
      reactions.set(`${pId}:${userId}`, type);
      return buildReactionCounts(pId);
    },
    async deleteReaction({ postId: pId, userId }) {
      reactions.delete(`${pId}:${userId}`);
      return buildReactionCounts(pId);
    },
    async listComments(pId, { page, pageSize }) {
      const allForPost = Array.from(comments.values()).filter((c) => c.postId === pId);
      const isVisible = (c) => !c.deletedAt && c.moderationStatus === "approved";
      const hasActiveReply = (rootId) =>
        allForPost.some((c) => c.parentCommentId === rootId && isVisible(c));
      const visibleRoots = allForPost
        .filter((c) => c.parentCommentId === null && (isVisible(c) || hasActiveReply(c.id)))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const rootSlice = visibleRoots.slice((page - 1) * pageSize, page * pageSize);
      const rootIdSet = new Set(rootSlice.map((c) => c.id));
      const replies = allForPost
        .filter((c) => c.parentCommentId && rootIdSet.has(c.parentCommentId) && isVisible(c))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

      const format = (c) => {
        const isDeleted = !isVisible(c);
        const author = profiles.get(c.authorId);
        return {
          id: c.id,
          postId: c.postId,
          parentCommentId: c.parentCommentId,
          author: isDeleted ? null : { id: author.id, fullName: author.fullName, role: author.role },
          content: isDeleted ? null : c.content,
          isDeleted,
          createdAt: c.createdAt,
          updatedAt: isDeleted ? null : c.updatedAt,
        };
      };

      return {
        items: [...rootSlice.map(format), ...replies.map(format)],
        pagination: {
          page,
          pageSize,
          total: visibleRoots.length,
          totalPages: Math.ceil(visibleRoots.length / pageSize),
        },
      };
    },
    async findCommentMeta(id, { includeHidden = false } = {}) {
      const row = comments.get(id);
      if (!row || row.deletedAt) return null;
      if (!includeHidden && row.moderationStatus !== "approved") return null;
      return {
        id: row.id,
        postId: row.postId,
        authorId: row.authorId,
        parentCommentId: row.parentCommentId,
        moderationStatus: row.moderationStatus,
      };
    },
    async createComment({ postId: pId, authorId: aId, parentCommentId, content }) {
      const id = comments.size === 0 ? commentId : (comments.size === 1 ? replyId : nextUuid());
      const row = {
        id,
        postId: pId,
        authorId: aId,
        parentCommentId: parentCommentId ?? null,
        content,
        moderationStatus: "approved",
        moderationReason: null,
        moderatedBy: null,
        moderatedAt: null,
        createdAt: new Date(Date.UTC(2026, 11, 26, 13, seq++)).toISOString(),
        updatedAt: null,
        deletedAt: null,
      };
      comments.set(id, row);
      const author = profiles.get(aId);
      return {
        id: row.id,
        postId: row.postId,
        parentCommentId: row.parentCommentId,
        author: { id: author.id, fullName: author.fullName, role: author.role },
        content: row.content,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      };
    },
    async updateComment(id, content) {
      const row = comments.get(id);
      if (!row || row.deletedAt || row.moderationStatus !== "approved") return null;
      row.content = content;
      row.updatedAt = new Date().toISOString();
      const author = profiles.get(row.authorId);
      return {
        id: row.id,
        postId: row.postId,
        parentCommentId: row.parentCommentId,
        author: { id: author.id, fullName: author.fullName, role: author.role },
        content: row.content,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      };
    },
    async softDeleteComment(id) {
      const row = comments.get(id);
      if (!row || row.deletedAt) return false;
      row.deletedAt = new Date().toISOString();
      return true;
    },
    async listAdminComments({ page, pageSize, type = "all", status = "all", movieId: mId, search }) {
      const allPosts = Array.from(posts.values())
        .filter((p) => !p.deletedAt)
        .map((p) => formatAdminItem(p, "post"));
      const allReplies = Array.from(comments.values())
        .filter((c) => !c.deletedAt && posts.get(c.postId) && !posts.get(c.postId).deletedAt)
        .map((c) => formatAdminItem(c, "reply"));
      let list =
        type === "post" ? allPosts : type === "reply" ? allReplies : [...allPosts, ...allReplies];
      if (mId) list = list.filter((item) => item.movie?.id === mId);
      if (search) {
        const needle = search.toLowerCase();
        list = list.filter(
          (item) =>
            item.content.toLowerCase().includes(needle) ||
            item.author.fullName.toLowerCase().includes(needle) ||
            item.author.email.toLowerCase().includes(needle),
        );
      }
      const counts = {
        total: list.length,
        approved: list.filter((item) => item.moderationStatus === "approved").length,
        hidden: list.filter((item) => item.moderationStatus === "hidden").length,
      };
      if (status !== "all") {
        list = list.filter((item) => item.moderationStatus === status);
      }
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const slice = list.slice((page - 1) * pageSize, page * pageSize);
      return {
        items: slice,
        pagination: {
          page,
          pageSize,
          total: list.length,
          totalPages: Math.ceil(list.length / pageSize),
        },
        counts,
      };
    },
    async moderatePost(id, { status, reason = null, moderatorId }) {
      const row = posts.get(id);
      if (!row || row.deletedAt) return null;
      row.moderationStatus = status;
      row.moderationReason = status === "hidden" ? reason : null;
      row.moderatedBy = moderatorId;
      row.moderatedAt = new Date().toISOString();
      return formatAdminItem(row, "post");
    },
    async moderateComment(id, { status, reason = null, moderatorId }) {
      const row = comments.get(id);
      if (!row || row.deletedAt) return null;
      row.moderationStatus = status;
      row.moderationReason = status === "hidden" ? reason : null;
      row.moderatedBy = moderatorId;
      row.moderatedAt = new Date().toISOString();
      return formatAdminItem(row, "reply");
    },
    async bulkDeleteComments(input) {
      let deletedPosts = 0;
      let deletedReplies = 0;
      const now = new Date().toISOString();

      if (input.mode === "selected") {
        for (const item of input.items) {
          if (item.kind === "reply") {
            const row = comments.get(item.id);
            const parent = row ? posts.get(row.postId) : null;
            if (row && !row.deletedAt && parent && !parent.deletedAt) {
              row.deletedAt = now;
              deletedReplies += 1;
            }
          } else {
            const row = posts.get(item.id);
            if (row && !row.deletedAt) {
              row.deletedAt = now;
              deletedPosts += 1;
            }
          }
        }
      } else {
        const { type = "all", status = "all", movieId: mId, search } = input;
        const needle = search?.toLowerCase();
        const matches = (row, kind) => {
          if (row.deletedAt) return false;
          if (status !== "all" && row.moderationStatus !== status) return false;
          const parentPost = kind === "reply" ? posts.get(row.postId) : row;
          if (!parentPost || parentPost.deletedAt) return false;
          if (mId && parentPost.movieId !== mId) return false;
          if (needle) {
            const author = profiles.get(row.authorId);
            const hit =
              row.content.toLowerCase().includes(needle) ||
              author.fullName.toLowerCase().includes(needle) ||
              author.email.toLowerCase().includes(needle);
            if (!hit) return false;
          }
          return true;
        };

        if (type === "all" || type === "reply") {
          for (const row of comments.values()) {
            if (matches(row, "reply")) {
              row.deletedAt = now;
              deletedReplies += 1;
            }
          }
        }
        if (type === "all" || type === "post") {
          for (const row of posts.values()) {
            if (matches(row, "post")) {
              row.deletedAt = now;
              deletedPosts += 1;
            }
          }
        }
      }

      return { deletedPosts, deletedReplies, totalDeleted: deletedPosts + deletedReplies };
    },
    async bulkModerateComments(input, moderatorId) {
      let updatedPosts = 0;
      let updatedReplies = 0;
      const { targetStatus, reason = null } = input;
      const now = new Date().toISOString();

      const applyUpdate = (row) => {
        row.moderationStatus = targetStatus;
        row.moderationReason = targetStatus === "hidden" ? reason : null;
        row.moderatedBy = moderatorId;
        row.moderatedAt = now;
      };

      if (input.mode === "selected") {
        for (const item of input.items) {
          if (item.kind === "reply") {
            const row = comments.get(item.id);
            const parent = row ? posts.get(row.postId) : null;
            if (row && !row.deletedAt && parent && !parent.deletedAt && row.moderationStatus !== targetStatus) {
              applyUpdate(row);
              updatedReplies += 1;
            }
          } else {
            const row = posts.get(item.id);
            if (row && !row.deletedAt && row.moderationStatus !== targetStatus) {
              applyUpdate(row);
              updatedPosts += 1;
            }
          }
        }
      } else {
        const { type = "all", status = "all", movieId: mId, search } = input;
        const needle = search?.toLowerCase();
        const matches = (row, kind) => {
          if (row.deletedAt) return false;
          if (row.moderationStatus === targetStatus) return false;
          if (status !== "all" && row.moderationStatus !== status) return false;
          const parentPost = kind === "reply" ? posts.get(row.postId) : row;
          if (!parentPost || parentPost.deletedAt) return false;
          if (mId && parentPost.movieId !== mId) return false;
          if (needle) {
            const author = profiles.get(row.authorId);
            const hit =
              row.content.toLowerCase().includes(needle) ||
              author.fullName.toLowerCase().includes(needle) ||
              author.email.toLowerCase().includes(needle);
            if (!hit) return false;
          }
          return true;
        };

        if (type === "all" || type === "reply") {
          for (const row of comments.values()) {
            if (matches(row, "reply")) {
              applyUpdate(row);
              updatedReplies += 1;
            }
          }
        }
        if (type === "all" || type === "post") {
          for (const row of posts.values()) {
            if (matches(row, "post")) {
              applyUpdate(row);
              updatedPosts += 1;
            }
          }
        }
      }

      return { updatedPosts, updatedReplies, totalUpdated: updatedPosts + updatedReplies };
    },
  };
}

function buildTestClient() {
  const repo = createInMemoryCommunityRepo();
  const service = createCommunityService(repo);
  const auth = createFakeAuth((req) => {
    const key = req.get("x-test-user");
    return key ? users[key] : null;
  });
  const router = createCommunityRouter({ auth, service });
  router.use("/admin", auth.authenticate, (req, _res, next) => {
    if (req.user.role !== "admin") throw new AppError(403, "FORBIDDEN", "Admin required");
    return next();
  });
  router.use(createCommunityAdminRouter({ service }));
  const app = createApp({ apiRouter: router, serviceName: "community-test", logLevel: "silent" });
  return { api: request(app), repo };
}

describe("Community HTTP API", () => {
  test("guest can view posts with viewerReaction=null and cannot write", async () => {
    const { api } = buildTestClient();

    await api
      .post("/api/v1/posts")
      .send({ content: "Bài viết chưa đăng nhập" })
      .expect(401);

    const created = await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({
        content: "Phim Dune 2 âm thanh quá đỉnh!",
        movieId,
        imageUrl: "https://example.com/still.jpg",
      })
      .expect(201);

    expect(created.body.data).toMatchObject({
      id: postId,
      content: "Phim Dune 2 âm thanh quá đỉnh!",
      imageUrl: "https://example.com/still.jpg",
      movie: { id: movieId, title: "Dune: Phần Hai" },
      author: { id: authorId, fullName: "Minh Anh", role: "customer" },
      viewerReaction: null,
      commentCount: 0,
    });
    expect(created.body.data.author).not.toHaveProperty("email");
    expect(created.body.data.author).not.toHaveProperty("phone");

    const feed = await api.get(`/api/v1/posts?movieId=${movieId}`).expect(200);
    expect(feed.body.data.items).toHaveLength(1);
    expect(feed.body.data.items[0].viewerReaction).toBeNull();

    // Non-v4 md5(...)::uuid movie IDs from seed.sql are accepted
    await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({ content: "Review phim Up", movieId: md5MovieId })
      .expect(201);

    const detail = await api.get(`/api/v1/posts/${postId}`).expect(200);
    expect(detail.body.data.id).toBe(postId);
  });

  test("validates post input, rejects unsafe imageUrl schemes and unknown movieId", async () => {
    const { api } = buildTestClient();

    await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({ content: "   " })
      .expect(422);

    for (const badUrl of ["javascript:alert(1)", "data:image/png;base64,abc", "ftp://files.invalid/a.png", "not-a-url"]) {
      await api
        .post("/api/v1/posts")
        .set("x-test-user", "author")
        .send({ content: "Ảnh lỗi", imageUrl: badUrl })
        .expect(422);
    }

    await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({ content: "Phim không tồn tại", movieId: otherPostId })
      .expect(404);
  });

  test("supports all 7 reactions including dizzy (😵‍💫), upsert switch, and removal", async () => {
    expect(REACTION_TYPES).toEqual(["like", "love", "haha", "wow", "sad", "angry", "dizzy"]);
    const { api } = buildTestClient();

    await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({ content: "Cảm nhận suất chiếu sớm" })
      .expect(201);

    await api
      .put(`/api/v1/posts/${postId}/reaction`)
      .set("x-test-user", "author")
      .send({ type: "invalid_emoji" })
      .expect(422);

    const r1 = await api
      .put(`/api/v1/posts/${postId}/reaction`)
      .set("x-test-user", "author")
      .send({ type: "like" })
      .expect(200);
    expect(r1.body.data).toMatchObject({
      postId,
      viewerReaction: "like",
      reactionCounts: { like: 1, dizzy: 0, total: 1 },
    });

    // Switch reaction from like -> dizzy (idempotent upsert, total stays 1)
    const r2 = await api
      .put(`/api/v1/posts/${postId}/reaction`)
      .set("x-test-user", "author")
      .send({ type: "dizzy" })
      .expect(200);
    expect(r2.body.data).toMatchObject({
      postId,
      viewerReaction: "dizzy",
      reactionCounts: { like: 0, dizzy: 1, total: 1 },
    });

    // Authenticated viewer sees their reaction on GET /posts/:postId
    const detail = await api
      .get(`/api/v1/posts/${postId}`)
      .set("x-test-user", "author")
      .expect(200);
    expect(detail.body.data.viewerReaction).toBe("dizzy");

    // Delete reaction
    const r3 = await api
      .delete(`/api/v1/posts/${postId}/reaction`)
      .set("x-test-user", "author")
      .expect(200);
    expect(r3.body.data).toMatchObject({
      postId,
      viewerReaction: null,
      reactionCounts: { dizzy: 0, total: 0 },
    });
  });

  test("enforces ownership for edit and author/admin for soft delete", async () => {
    const { api } = buildTestClient();

    await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({ content: "Nội dung ban đầu" })
      .expect(201);

    // Empty PATCH fails 422
    await api
      .patch(`/api/v1/posts/${postId}`)
      .set("x-test-user", "author")
      .send({})
      .expect(422);

    // Other user and Admin cannot edit another user's post
    await api
      .patch(`/api/v1/posts/${postId}`)
      .set("x-test-user", "other")
      .send({ content: "Sửa trộm" })
      .expect(403);

    await api
      .patch(`/api/v1/posts/${postId}`)
      .set("x-test-user", "admin")
      .send({ content: "Admin sửa" })
      .expect(403);

    // Author can edit
    const updated = await api
      .patch(`/api/v1/posts/${postId}`)
      .set("x-test-user", "author")
      .send({ content: "Nội dung đã cập nhật", imageUrl: null })
      .expect(200);
    expect(updated.body.data.content).toBe("Nội dung đã cập nhật");
    expect(updated.body.data.updatedAt).not.toBeNull();

    // Non-owner / staff cannot delete
    await api
      .delete(`/api/v1/posts/${postId}`)
      .set("x-test-user", "staff")
      .expect(403);

    // Admin can soft-delete
    const deleted = await api
      .delete(`/api/v1/posts/${postId}`)
      .set("x-test-user", "admin")
      .expect(200);
    expect(deleted.body.data).toEqual({ deleted: true });

    // Deleted post returns 404 everywhere
    await api.get(`/api/v1/posts/${postId}`).expect(404);
    await api
      .put(`/api/v1/posts/${postId}/reaction`)
      .set("x-test-user", "author")
      .send({ type: "love" })
      .expect(404);
  });

  test("supports 1-level replies, rejects nested level-2 replies with 409, and handles comment moderation", async () => {
    const { api } = buildTestClient();

    await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({ content: "Thảo luận cái kết" })
      .expect(201);

    // Root comment
    const c1 = await api
      .post(`/api/v1/posts/${postId}/comments`)
      .set("x-test-user", "other")
      .send({ content: "Đoạn cuối gây bất ngờ thật!" })
      .expect(201);
    expect(c1.body.data.id).toBe(commentId);

    // Level-1 reply
    const c2 = await api
      .post(`/api/v1/posts/${postId}/comments`)
      .set("x-test-user", "author")
      .send({ content: "Chuẩn luôn bạn ơi!", parentCommentId: commentId })
      .expect(201);
    expect(c2.body.data.parentCommentId).toBe(commentId);

    // Level-2 reply rejected with 409 INVALID_COMMENT_PARENT
    const nested = await api
      .post(`/api/v1/posts/${postId}/comments`)
      .set("x-test-user", "other")
      .send({ content: "Trả lời cấp 2", parentCommentId: replyId })
      .expect(409);
    expect(nested.body.error.code).toBe("INVALID_COMMENT_PARENT");

    // Edit comment: only owner
    await api
      .patch(`/api/v1/comments/${commentId}`)
      .set("x-test-user", "author")
      .send({ content: "Sửa hộ" })
      .expect(403);

    const edited = await api
      .patch(`/api/v1/comments/${commentId}`)
      .set("x-test-user", "other")
      .send({ content: "Đoạn cuối gây bất ngờ thật sự!" })
      .expect(200);
    expect(edited.body.data.content).toBe("Đoạn cuối gây bất ngờ thật sự!");

    // List comments (root-based pagination attaches reply to root's page)
    const list = await api.get(`/api/v1/posts/${postId}/comments?page=1&pageSize=1`).expect(200);
    expect(list.body.data.pagination).toEqual({ page: 1, pageSize: 1, total: 1, totalPages: 1 });
    expect(list.body.data.items).toHaveLength(2);

    // Delete root comment by admin preserves active reply under a deleted-parent placeholder
    await api
      .delete(`/api/v1/comments/${commentId}`)
      .set("x-test-user", "admin")
      .expect(200);

    const afterDelete = await api.get(`/api/v1/posts/${postId}/comments`).expect(200);
    expect(afterDelete.body.data.items).toHaveLength(2);
    expect(afterDelete.body.data.items[0]).toMatchObject({
      id: commentId,
      isDeleted: true,
      author: null,
      content: null,
    });
    expect(afterDelete.body.data.items[1]).toMatchObject({
      id: replyId,
      parentCommentId: commentId,
      isDeleted: false,
      content: "Chuẩn luôn bạn ơi!",
    });

    // Deleting the remaining reply removes the deleted-parent placeholder as well
    await api
      .delete(`/api/v1/comments/${replyId}`)
      .set("x-test-user", "author")
      .expect(200);

    const afterReplyDelete = await api.get(`/api/v1/posts/${postId}/comments`).expect(200);
    expect(afterReplyDelete.body.data.items).toHaveLength(0);
  });
});

describe("Community Repository (Knex builder wiring)", () => {
  function createMockKnex(responses) {
    let idx = 0;
    const makeBuilder = () => {
      const builder = {};
      const chainMethods = [
        "withSchema", "from", "join", "leftJoin", "where", "whereNull",
        "whereIn", "select", "groupBy", "orderBy", "limit", "offset",
        "count", "insert", "update", "del", "onConflict", "merge", "returning", "first",
      ];
      for (const method of chainMethods) {
        builder[method] = vi.fn(() => builder);
      }
      builder.then = (resolve, reject) => {
        const next = responses[idx++];
        return Promise.resolve(next).then(resolve, reject);
      };
      return builder;
    };

    const db = makeBuilder();
    db.fn = { now: () => "NOW()" };
    db.transaction = vi.fn(async (cb) => cb(db));
    return db;
  }

  test("hydrates posts with reaction counts, comment counts, and viewer reaction", async () => {
    const db = createMockKnex([
      { total: "1" },
      [
        {
          id: postId,
          author_id: authorId,
          movie_id: movieId,
          content: "Review phim hay",
          image_url: "https://example.com/p.jpg",
          created_at: new Date("2026-12-26T10:00:00Z"),
          updated_at: null,
          author_full_name: "Minh Anh",
          author_role: "customer",
          movie_title: "Dune 2",
          movie_slug: "dune-2",
          movie_poster_url: null,
        },
      ],
      [
        { post_id: postId, type: "dizzy", count: "2" },
        { post_id: postId, type: "love", count: "1" },
      ],
      [{ post_id: postId, count: "3" }],
      [{ post_id: postId, type: "dizzy" }],
    ]);

    const repo = createCommunityRepository(db);
    const result = await repo.listPosts({ page: 1, pageSize: 20, movieId, authorId, viewerUserId: authorId });

    expect(result.pagination).toEqual({ page: 1, pageSize: 20, total: 1, totalPages: 1 });
    expect(result.items[0]).toMatchObject({
      id: postId,
      viewerReaction: "dizzy",
      commentCount: 3,
      reactionCounts: { love: 1, dizzy: 2, total: 3 },
      movie: { id: movieId, title: "Dune 2", slug: "dune-2", posterUrl: null },
    });
  });

  test("executes upsertReaction, deleteReaction, comments, and softDeleteComment transaction", async () => {
    const db = createMockKnex([
      undefined, // upsert insert
      [{ post_id: postId, type: "wow", count: "1" }], // counts
      undefined, // delete reaction
      [], // counts after delete
      1, // update parent comment
      1, // update child comments
    ]);

    const repo = createCommunityRepository(db);
    const c1 = await repo.upsertReaction({ postId, userId: authorId, type: "wow" });
    expect(c1).toMatchObject({ wow: 1, total: 1 });

    const c2 = await repo.deleteReaction({ postId, userId: authorId });
    expect(c2).toMatchObject({ wow: 0, total: 0 });

    const deleted = await repo.softDeleteComment(commentId);
    expect(deleted).toBe(true);
  });
});

describe("Community Signed Image Upload (Option A)", () => {
  test("signs Supabase Storage upload URL and validates MIME/size", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        url: "/object/upload/sign/community-images/posts/test.png?token=abc",
      }),
    });
    const uploadService = createCommunityUploadService({
      env: {
        NODE_ENV: "production",
        SUPABASE_URL: "https://demo.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "service-role-fixture",
        SUPABASE_COMMUNITY_BUCKET: "community-images",
      },
      fetchImpl: fetchMock,
    });
    const auth = createFakeAuth((req) => (req.get("x-test-user") ? users.author : null));
    const router = createCommunityRouter({
      auth,
      service: createCommunityService(createInMemoryCommunityRepo()),
      uploadService,
    });
    const api = request(createApp({ apiRouter: router, serviceName: "upload-test", logLevel: "silent" }));

    // Reject unsupported MIME type (SVG)
    await api
      .post("/api/v1/posts/upload-url")
      .set("x-test-user", "author")
      .send({ contentType: "image/svg+xml", fileSize: 1024 })
      .expect(422);

    // Reject oversized file (> 5MB)
    await api
      .post("/api/v1/posts/upload-url")
      .set("x-test-user", "author")
      .send({ contentType: "image/png", fileSize: 6 * 1024 * 1024 })
      .expect(422);

    const res = await api
      .post("/api/v1/posts/upload-url")
      .set("x-test-user", "author")
      .send({ contentType: "image/png", fileSize: 2048 })
      .expect(201);

    expect(res.body.data).toMatchObject({
      method: "PUT",
      headers: { "Content-Type": "image/png" },
      expiresInSeconds: 120,
    });
    expect(res.body.data.uploadUrl).toContain("https://demo.supabase.co/storage/v1/object/upload/sign/");
    expect(res.body.data.publicUrl).toMatch(/^https:\/\/demo\.supabase\.co\/storage\/v1\/object\/public\/community-images\/posts\//);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("returns 503 in production when Supabase Storage is not configured", async () => {
    const uploadService = createCommunityUploadService({ env: { NODE_ENV: "production" } });
    const auth = createFakeAuth((req) => (req.get("x-test-user") ? users.author : null));
    const router = createCommunityRouter({
      auth,
      service: createCommunityService(createInMemoryCommunityRepo()),
      uploadService,
    });
    const api = request(createApp({ apiRouter: router, serviceName: "upload-prod-test", logLevel: "silent" }));

    const res = await api
      .post("/api/v1/posts/upload-url")
      .set("x-test-user", "author")
      .send({ contentType: "image/jpeg", fileSize: 1024 })
      .expect(503);
    expect(res.body.error.code).toBe("STORAGE_NOT_CONFIGURED");
  });

  test("supports local dev signed upload fallback, enforces magic bytes, declared size, single-use token, URL allowlist, and timeout", async () => {
    const dir = mkdtempSync(join(tmpdir(), "community-upload-test-"));
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    try {
      const uploadService = createCommunityUploadService({
        env: { NODE_ENV: "development", JWT_ACCESS_SECRET: "a".repeat(32) },
        localDir: dir,
      });
      const auth = createFakeAuth((req) => (req.get("x-test-user") ? users.author : null));
      const router = createCommunityRouter({
        auth,
        service: createCommunityService(createInMemoryCommunityRepo(), {
          assertAllowedImageUrl: uploadService.assertAllowedImageUrl,
        }),
        uploadService,
      });
      const api = request(createApp({ apiRouter: router, serviceName: "upload-dev-test", logLevel: "silent" }));

      const signed = await api
        .post("/api/v1/posts/upload-url")
        .set("x-test-user", "author")
        .send({ contentType: "image/png", fileSize: pngBytes.length })
        .expect(201);

      const uploadPath = new URL(signed.body.data.uploadUrl).pathname + new URL(signed.body.data.uploadUrl).search;
      const publicPath = new URL(signed.body.data.publicUrl).pathname;

      // Reject spoofed content (HTML bytes with image/png header)
      await api
        .put(uploadPath)
        .set("Content-Type", "image/png")
        .send(Buffer.from("<html>bad</html>"))
        .expect(422);

      // Reject actual file larger than declared fileSize
      await api
        .put(uploadPath)
        .set("Content-Type", "image/png")
        .send(Buffer.concat([pngBytes, Buffer.from([0x01, 0x02])]))
        .expect(422);

      // Valid PNG upload succeeds
      await api
        .put(uploadPath)
        .set("Content-Type", "image/png")
        .send(pngBytes)
        .expect(200);

      // Single-use token replay rejected with 409
      const replay = await api
        .put(uploadPath)
        .set("Content-Type", "image/png")
        .send(pngBytes)
        .expect(409);
      expect(replay.body.error.code).toBe("UPLOAD_TOKEN_USED");

      const fetched = await api.get(publicPath).expect(200);
      expect(fetched.headers["content-type"]).toContain("image/png");
      expect(Buffer.from(fetched.body)).toEqual(pngBytes);

      // Post with allowed local upload URL succeeds; untrusted external URL rejected 422
      await api
        .post("/api/v1/posts")
        .set("x-test-user", "author")
        .send({ content: "Ảnh hợp lệ", imageUrl: signed.body.data.publicUrl })
        .expect(201);

      const badOrigin = await api
        .post("/api/v1/posts")
        .set("x-test-user", "author")
        .send({ content: "Ảnh nguồn lạ", imageUrl: "https://evil.example/tracker.png" })
        .expect(422);
      expect(badOrigin.body.error.code).toBe("INVALID_IMAGE_URL");

      // Storage sign timeout returns 504 STORAGE_UPLOAD_TIMEOUT
      const timeoutError = Object.assign(new Error("Timed out"), { name: "TimeoutError" });
      const slowService = createCommunityUploadService({
        env: {
          NODE_ENV: "production",
          SUPABASE_URL: "https://demo.supabase.co",
          SUPABASE_SERVICE_ROLE_KEY: "service-role-fixture",
        },
        fetchImpl: vi.fn().mockRejectedValue(timeoutError),
        timeoutMs: 500,
      });
      await expect(
        slowService.createSignedUpload({
          actorId: authorId,
          contentType: "image/png",
          fileSize: 1024,
          baseUrl: "http://localhost:3000",
        }),
      ).rejects.toMatchObject({ status: 504, code: "STORAGE_UPLOAD_TIMEOUT" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("Admin comment moderation (post-moderation)", () => {
  test("forbids non-admin users from listing or moderating comments", async () => {
    const { api } = buildTestClient();
    await api.get("/api/v1/admin/comments").expect(401);
    await api.get("/api/v1/admin/comments").set("x-test-user", "author").expect(403);
    await api.get("/api/v1/admin/comments").set("x-test-user", "staff").expect(403);
    await api
      .patch(`/api/v1/admin/posts/${postId}/moderation`)
      .set("x-test-user", "author")
      .send({ status: "hidden", reason: "spam" })
      .expect(403);
  });

  test("lists both posts and replies, filters by type/status/search, hides and restores from public view", async () => {
    const { api } = buildTestClient();

    const createdPost = await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({ content: "Phim rất hay!", movieId })
      .expect(201);

    const createdReply = await api
      .post(`/api/v1/posts/${createdPost.body.data.id}/comments`)
      .set("x-test-user", "other")
      .send({ content: "Nội dung spam quảng cáo" })
      .expect(201);

    // Initially both visible in admin list & public endpoints
    const initialAdmin = await api
      .get("/api/v1/admin/comments")
      .set("x-test-user", "admin")
      .expect(200);
    expect(initialAdmin.body.data.counts).toEqual({ total: 2, approved: 2, hidden: 0 });
    expect(initialAdmin.body.data.items).toHaveLength(2);

    // Admin hides the reply with a reason
    const hiddenReply = await api
      .patch(`/api/v1/admin/comments/${createdReply.body.data.id}/moderation`)
      .set("x-test-user", "admin")
      .send({ status: "hidden", reason: "Spam hoặc quảng cáo trái phép" })
      .expect(200);
    expect(hiddenReply.body.data).toMatchObject({
      id: createdReply.body.data.id,
      kind: "reply",
      moderationStatus: "hidden",
      moderationReason: "Spam hoặc quảng cáo trái phép",
      moderatedBy: { id: adminId, fullName: "Quản Trị" },
    });

    // Hidden reply disappears from public comments & post commentCount
    const publicComments = await api
      .get(`/api/v1/posts/${createdPost.body.data.id}/comments`)
      .expect(200);
    expect(publicComments.body.data.items).toHaveLength(0);

    const publicPost = await api
      .get(`/api/v1/posts/${createdPost.body.data.id}`)
      .expect(200);
    expect(publicPost.body.data.commentCount).toBe(0);

    // Admin filters by status=hidden & search
    const hiddenList = await api
      .get("/api/v1/admin/comments?status=hidden&type=reply&search=spam")
      .set("x-test-user", "admin")
      .expect(200);
    expect(hiddenList.body.data.counts).toEqual({ total: 1, approved: 0, hidden: 1 });
    expect(hiddenList.body.data.items).toHaveLength(1);

    // Admin hides the post itself -> hidden from public /posts and /posts/:id
    await api
      .patch(`/api/v1/admin/posts/${createdPost.body.data.id}/moderation`)
      .set("x-test-user", "admin")
      .send({ status: "hidden", reason: "Spoiler" })
      .expect(200);

    const publicPosts = await api.get("/api/v1/posts").expect(200);
    expect(publicPosts.body.data.items).toHaveLength(0);
    await api.get(`/api/v1/posts/${createdPost.body.data.id}`).expect(404);

    // Admin restores the post -> visible again and reason cleared
    const restoredPost = await api
      .patch(`/api/v1/admin/posts/${createdPost.body.data.id}/moderation`)
      .set("x-test-user", "admin")
      .send({ status: "approved" })
      .expect(200);
    expect(restoredPost.body.data.moderationStatus).toBe("approved");
    expect(restoredPost.body.data.moderationReason).toBeNull();

    const publicPostsAfterRestore = await api.get("/api/v1/posts").expect(200);
    expect(publicPostsAfterRestore.body.data.items).toHaveLength(1);

    // Admin can still soft-delete a hidden reply
    await api
      .delete(`/api/v1/comments/${createdReply.body.data.id}`)
      .set("x-test-user", "admin")
      .expect(200);
  });

  test("bulk deletes selected items and all items matching active filter (admin only)", async () => {
    const { api } = buildTestClient();

    await api
      .post("/api/v1/admin/comments/bulk-delete")
      .set("x-test-user", "author")
      .send({ mode: "filter", status: "hidden" })
      .expect(403);

    const postA = await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({ content: "Bình luận giữ lại", movieId })
      .expect(201);

    const postB = await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({ content: "Bình luận spam B", movieId })
      .expect(201);

    const replySpam = await api
      .post(`/api/v1/posts/${postA.body.data.id}/comments`)
      .set("x-test-user", "other")
      .send({ content: "Phản hồi spam cần ẩn" })
      .expect(201);

    await api
      .patch(`/api/v1/admin/comments/${replySpam.body.data.id}/moderation`)
      .set("x-test-user", "admin")
      .send({ status: "hidden", reason: "spam" })
      .expect(200);

    // Selected delete removes only postB
    const selectedResult = await api
      .post("/api/v1/admin/comments/bulk-delete")
      .set("x-test-user", "admin")
      .send({ mode: "selected", items: [{ id: postB.body.data.id, kind: "post" }] })
      .expect(200);
    expect(selectedResult.body.data).toEqual({
      deletedPosts: 1,
      deletedReplies: 0,
      totalDeleted: 1,
    });

    // Filter delete removes only hidden replies (postA remains untouched)
    const filterResult = await api
      .post("/api/v1/admin/comments/bulk-delete")
      .set("x-test-user", "admin")
      .send({ mode: "filter", status: "hidden", type: "all", movieId })
      .expect(200);
    expect(filterResult.body.data).toEqual({
      deletedPosts: 0,
      deletedReplies: 1,
      totalDeleted: 1,
    });

    const remaining = await api
      .get("/api/v1/admin/comments")
      .set("x-test-user", "admin")
      .expect(200);
    expect(remaining.body.data.counts).toEqual({ total: 1, approved: 1, hidden: 0 });
    expect(remaining.body.data.items[0].id).toBe(postA.body.data.id);
  });

  test("bulk hides selected items and items matching filter (admin only)", async () => {
    const { api } = buildTestClient();

    await api
      .post("/api/v1/admin/comments/bulk-moderation")
      .set("x-test-user", "author")
      .send({ mode: "filter", targetStatus: "hidden" })
      .expect(403);

    const postA = await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({ content: "Bình luận bình thường", movieId })
      .expect(201);

    const postB = await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({ content: "Bình luận chứa spoiler", movieId })
      .expect(201);

    const replyA = await api
      .post(`/api/v1/posts/${postA.body.data.id}/comments`)
      .set("x-test-user", "other")
      .send({ content: "Phản hồi chứa spoiler" })
      .expect(201);

    // Hide selected postB only
    const selRes = await api
      .post("/api/v1/admin/comments/bulk-moderation")
      .set("x-test-user", "admin")
      .send({
        mode: "selected",
        targetStatus: "hidden",
        reason: "Spoiler",
        items: [{ id: postB.body.data.id, kind: "post" }],
      })
      .expect(200);
    expect(selRes.body.data).toEqual({ updatedPosts: 1, updatedReplies: 0, totalUpdated: 1 });

    // Hide all remaining matching "spoiler" -> hides replyA only (postB already hidden)
    const filterRes = await api
      .post("/api/v1/admin/comments/bulk-moderation")
      .set("x-test-user", "admin")
      .send({
        mode: "filter",
        targetStatus: "hidden",
        reason: "Spoiler",
        type: "all",
        status: "all",
        search: "spoiler",
      })
      .expect(200);
    expect(filterRes.body.data).toEqual({ updatedPosts: 0, updatedReplies: 1, totalUpdated: 1 });

    const adminList = await api
      .get("/api/v1/admin/comments")
      .set("x-test-user", "admin")
      .expect(200);
    expect(adminList.body.data.counts).toEqual({ total: 3, approved: 1, hidden: 2 });
  });
});
