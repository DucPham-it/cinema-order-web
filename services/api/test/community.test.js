import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { describe, expect, test, vi } from "vitest";
import { AppError, createApp } from "../../../packages/server/http.js";
import { createCommunityRepository, emptyReactionCounts } from "../src/modules/community/repository.js";
import { createCommunityRouter } from "../src/modules/community/routes.js";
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
    [authorId, { id: authorId, fullName: "Minh Anh", role: "customer" }],
    [otherUserId, { id: otherUserId, fullName: "Hoàng Nam", role: "customer" }],
    [adminId, { id: adminId, fullName: "Quản Trị", role: "admin" }],
  ]);
  const posts = new Map();
  const reactions = new Map(); // key: `${postId}:${userId}` -> type
  const comments = new Map();
  const ratings = new Map(); // key: `${movieId}:${userId}` -> rating
  const watched = new Set(); // key: `${userId}:${movieId}`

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
      (c) => c.postId === row.id && !c.deletedAt,
    ).length;
    return {
      id: row.id,
      author: profiles.get(row.authorId),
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

  return {
    posts,
    comments,
    ratings,
    watched,
    async listPosts({ page, pageSize, movieId: mId, authorId: aId, viewerUserId }) {
      let list = Array.from(posts.values()).filter((p) => !p.deletedAt);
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
      if (!row || row.deletedAt) return null;
      return hydratePost(row, viewerUserId);
    },
    async findActivePostMeta(id) {
      const row = posts.get(id);
      if (!row || row.deletedAt) return null;
      return { id: row.id, authorId: row.authorId };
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
      const hasActiveReply = (rootId) =>
        allForPost.some((c) => c.parentCommentId === rootId && !c.deletedAt);
      const visibleRoots = allForPost
        .filter((c) => c.parentCommentId === null && (!c.deletedAt || hasActiveReply(c.id)))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const rootSlice = visibleRoots.slice((page - 1) * pageSize, page * pageSize);
      const rootIdSet = new Set(rootSlice.map((c) => c.id));
      const replies = allForPost
        .filter((c) => c.parentCommentId && rootIdSet.has(c.parentCommentId) && !c.deletedAt)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

      const format = (c) => {
        const isDeleted = Boolean(c.deletedAt);
        return {
          id: c.id,
          postId: c.postId,
          parentCommentId: c.parentCommentId,
          author: isDeleted ? null : profiles.get(c.authorId),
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
    async findCommentMeta(id) {
      const row = comments.get(id);
      if (!row || row.deletedAt) return null;
      return { id: row.id, postId: row.postId, authorId: row.authorId, parentCommentId: row.parentCommentId };
    },
    async createComment({ postId: pId, authorId: aId, parentCommentId, content }) {
      const id = comments.size === 0 ? commentId : (comments.size === 1 ? replyId : nextUuid());
      const row = {
        id,
        postId: pId,
        authorId: aId,
        parentCommentId: parentCommentId ?? null,
        content,
        createdAt: new Date(Date.UTC(2026, 11, 26, 13, seq++)).toISOString(),
        updatedAt: null,
        deletedAt: null,
      };
      comments.set(id, row);
      return {
        id: row.id,
        postId: row.postId,
        parentCommentId: row.parentCommentId,
        author: profiles.get(aId),
        content: row.content,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      };
    },
    async updateComment(id, content) {
      const row = comments.get(id);
      if (!row || row.deletedAt) return null;
      row.content = content;
      row.updatedAt = new Date().toISOString();
      return {
        id: row.id,
        postId: row.postId,
        parentCommentId: row.parentCommentId,
        author: profiles.get(row.authorId),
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
    async hasUserWatchedMovie(userId, mId) {
      return watched.has(`${userId}:${mId}`);
    },
    async getMovieRatingSummary(mId, viewerUserId = null) {
      const values = [];
      for (const [key, score] of ratings.entries()) {
        if (key.startsWith(`${mId}:`)) values.push(score);
      }
      const ratingCount = values.length;
      const averageRating = ratingCount
        ? Math.round((values.reduce((sum, n) => sum + n, 0) / ratingCount) * 10) / 10
        : null;
      return {
        movieId: mId,
        averageRating,
        ratingCount,
        viewerRating: viewerUserId ? (ratings.get(`${mId}:${viewerUserId}`) ?? null) : null,
        canRate: viewerUserId ? watched.has(`${viewerUserId}:${mId}`) : false,
      };
    },
    async upsertMovieRating({ movieId: mId, userId, rating }) {
      ratings.set(`${mId}:${userId}`, rating);
      return this.getMovieRatingSummary(mId, userId);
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

describe("Movie ratings API", () => {
  test("requires login and watched showtime to rate, validates 1..5 stars, and updates average", async () => {
    const { api, repo } = buildTestClient();

    // Guest sees empty summary and cannot rate
    const guestGet = await api.get(`/api/v1/movies/${movieId}/rating`).expect(200);
    expect(guestGet.body.data).toEqual({
      movieId,
      averageRating: null,
      ratingCount: 0,
      viewerRating: null,
      canRate: false,
    });
    await api.put(`/api/v1/movies/${movieId}/rating`).send({ rating: 5 }).expect(401);

    // Logged-in user who has not watched the movie is rejected with 403 RATING_NOT_ELIGIBLE
    const notWatchedGet = await api
      .get(`/api/v1/movies/${movieId}/rating`)
      .set("x-test-user", "author")
      .expect(200);
    expect(notWatchedGet.body.data.canRate).toBe(false);

    const notWatchedPut = await api
      .put(`/api/v1/movies/${movieId}/rating`)
      .set("x-test-user", "author")
      .send({ rating: 5 })
      .expect(403);
    expect(notWatchedPut.body.error.code).toBe("RATING_NOT_ELIGIBLE");

    // Mark author and other as having watched the movie
    repo.watched.add(`${authorId}:${movieId}`);
    repo.watched.add(`${otherUserId}:${movieId}`);

    // Out-of-range ratings rejected with 422
    await api
      .put(`/api/v1/movies/${movieId}/rating`)
      .set("x-test-user", "author")
      .send({ rating: 0 })
      .expect(422);
    await api
      .put(`/api/v1/movies/${movieId}/rating`)
      .set("x-test-user", "author")
      .send({ rating: 6 })
      .expect(422);

    // Author rates 5 stars
    const firstRate = await api
      .put(`/api/v1/movies/${movieId}/rating`)
      .set("x-test-user", "author")
      .send({ rating: 5 })
      .expect(200);
    expect(firstRate.body.data).toEqual({
      movieId,
      averageRating: 5,
      ratingCount: 1,
      viewerRating: 5,
      canRate: true,
    });

    // Other user rates 4 stars -> average 4.5, count 2
    const secondRate = await api
      .put(`/api/v1/movies/${movieId}/rating`)
      .set("x-test-user", "other")
      .send({ rating: 4 })
      .expect(200);
    expect(secondRate.body.data).toEqual({
      movieId,
      averageRating: 4.5,
      ratingCount: 2,
      viewerRating: 4,
      canRate: true,
    });

    // Author updates rating to 3 stars -> average 3.5, count stays 2
    const updatedRate = await api
      .put(`/api/v1/movies/${movieId}/rating`)
      .set("x-test-user", "author")
      .send({ rating: 3 })
      .expect(200);
    expect(updatedRate.body.data).toEqual({
      movieId,
      averageRating: 3.5,
      ratingCount: 2,
      viewerRating: 3,
      canRate: true,
    });

    // Unknown movie returns 404
    await api
      .get("/api/v1/movies/99999999-9999-4999-8999-999999999999/rating")
      .expect(404);
  });
});
