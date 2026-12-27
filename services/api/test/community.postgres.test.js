import { randomUUID } from "node:crypto";
import knex from "knex";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { AppError, createApp } from "../../../packages/server/http.js";
import { createCommunityRepository } from "../src/modules/community/repository.js";
import { createCommunityRouter } from "../src/modules/community/routes.js";
import { createCommunityService } from "../src/modules/community/service.js";
import { createCommunityUploadService } from "../src/modules/community/uploads.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL?.trim();

if (TEST_DATABASE_URL) {
  const url = new URL(TEST_DATABASE_URL);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    !url.pathname.endsWith("_test")
  ) {
    throw new Error("Use a dedicated local PostgreSQL test database");
  }
}

const describePg = TEST_DATABASE_URL ? describe : describe.skip;

describePg("Community PostgreSQL integration", () => {
  let db;
  let api;
  let authorUser;
  let otherUser;
  let adminUser;
  let movieId;
  const createdPostIds = [];

  beforeAll(async () => {
    db = knex({
      client: "pg",
      connection: TEST_DATABASE_URL,
      pool: { min: 0, max: 4 },
    });

    const uniqueSuffix = randomUUID().slice(0, 8);
    const [u1, u2, u3] = await db
      .withSchema("cinema_core")
      .from("users")
      .insert([
        {
          id: randomUUID(),
          email: `comm-author-${uniqueSuffix}@example.test`,
          full_name: "Community Author",
          password_hash: "not-used-in-test",
          role: "customer",
        },
        {
          id: randomUUID(),
          email: `comm-other-${uniqueSuffix}@example.test`,
          full_name: "Community Other",
          password_hash: "not-used-in-test",
          role: "customer",
        },
        {
          id: randomUUID(),
          email: `comm-admin-${uniqueSuffix}@example.test`,
          full_name: "Community Admin",
          password_hash: "not-used-in-test",
          role: "admin",
        },
      ])
      .returning(["id", "full_name", "role"]);

    authorUser = { id: u1.id, sub: u1.id, fullName: u1.full_name, role: u1.role };
    otherUser = { id: u2.id, sub: u2.id, fullName: u2.full_name, role: u2.role };
    adminUser = { id: u3.id, sub: u3.id, fullName: u3.full_name, role: u3.role };

    const existingMovie = await db
      .withSchema("cinema_core")
      .from("movies")
      .first("id");
    movieId = existingMovie?.id ?? null;

    const actorMap = {
      author: authorUser,
      other: otherUser,
      admin: adminUser,
    };

    const auth = {
      authenticate(req, _res, next) {
        const user = actorMap[req.get("x-test-user")];
        if (!user) throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
        req.user = user;
        return next();
      },
      optionalAuthenticate(req, _res, next) {
        const user = actorMap[req.get("x-test-user")];
        if (user) req.user = user;
        return next();
      },
    };

    const uploadService = createCommunityUploadService({
      env: {
        NODE_ENV: "production",
        SUPABASE_URL: "https://demo.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "service-role-fixture",
        SUPABASE_COMMUNITY_BUCKET: "community-images",
      },
    });
    const repo = createCommunityRepository(db);
    const service = createCommunityService(repo, {
      assertAllowedImageUrl: uploadService.assertAllowedImageUrl,
    });
    const router = createCommunityRouter({ db, auth, service, uploadService });
    api = request(createApp({ apiRouter: router, serviceName: "community-pg-test", logLevel: "silent" }));
  });

  afterAll(async () => {
    if (!db) return;
    try {
      if (createdPostIds.length) {
        await db.withSchema("cinema_core").from("post_comments").whereIn("post_id", createdPostIds).del();
        await db.withSchema("cinema_core").from("post_reactions").whereIn("post_id", createdPostIds).del();
        await db.withSchema("cinema_core").from("posts").whereIn("id", createdPostIds).del();
      }
      const userIds = [authorUser?.id, otherUser?.id, adminUser?.id].filter(Boolean);
      if (userIds.length) {
        await db.withSchema("cinema_core").from("users").whereIn("id", userIds).del();
      }
    } finally {
      await db.destroy();
    }
  });

  test("creates, filters, updates, reacts, and soft-deletes posts against real PostgreSQL", async () => {
    const validImageUrl = `https://demo.supabase.co/storage/v1/object/public/community-images/posts/${authorUser.id}/${randomUUID()}.png`;

    // Reject untrusted imageUrl
    await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({ content: "Ảnh nguồn lạ", imageUrl: "https://evil.example/a.png" })
      .expect(422);

    const created = await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({ content: "Bài viết PostgreSQL thật", movieId, imageUrl: validImageUrl })
      .expect(201);

    const postId = created.body.data.id;
    createdPostIds.push(postId);

    expect(created.body.data).toMatchObject({
      content: "Bài viết PostgreSQL thật",
      imageUrl: validImageUrl,
      viewerReaction: null,
      commentCount: 0,
    });

    // Reaction upsert + switch + viewer isolation
    await api
      .put(`/api/v1/posts/${postId}/reaction`)
      .set("x-test-user", "author")
      .send({ type: "dizzy" })
      .expect(200);

    const asAuthor = await api.get(`/api/v1/posts/${postId}`).set("x-test-user", "author").expect(200);
    const asOther = await api.get(`/api/v1/posts/${postId}`).set("x-test-user", "other").expect(200);
    const asGuest = await api.get(`/api/v1/posts/${postId}`).expect(200);

    expect(asAuthor.body.data.viewerReaction).toBe("dizzy");
    expect(asOther.body.data.viewerReaction).toBeNull();
    expect(asGuest.body.data.viewerReaction).toBeNull();
    expect(asGuest.body.data.reactionCounts).toMatchObject({ dizzy: 1, total: 1 });

    // Author edit & non-owner forbidden
    await api
      .patch(`/api/v1/posts/${postId}`)
      .set("x-test-user", "other")
      .send({ content: "Sửa trái phép" })
      .expect(403);

    const edited = await api
      .patch(`/api/v1/posts/${postId}`)
      .set("x-test-user", "author")
      .send({ content: "Bài viết đã sửa" })
      .expect(200);
    expect(edited.body.data.content).toBe("Bài viết đã sửa");

    // Admin soft-delete
    await api
      .delete(`/api/v1/posts/${postId}`)
      .set("x-test-user", "admin")
      .expect(200);
    await api.get(`/api/v1/posts/${postId}`).expect(404);
  });

  test("paginates root comments with attached replies and preserves replies when parent is deleted", async () => {
    const created = await api
      .post("/api/v1/posts")
      .set("x-test-user", "author")
      .send({ content: "Bài viết kiểm thử phân trang bình luận" })
      .expect(201);
    const postId = created.body.data.id;
    createdPostIds.push(postId);

    // Create 2 root comments + 1 reply under root 1
    const r1 = await api
      .post(`/api/v1/posts/${postId}/comments`)
      .set("x-test-user", "author")
      .send({ content: "Bình luận gốc 1" })
      .expect(201);
    const r2 = await api
      .post(`/api/v1/posts/${postId}/comments`)
      .set("x-test-user", "other")
      .send({ content: "Bình luận gốc 2" })
      .expect(201);
    const reply = await api
      .post(`/api/v1/posts/${postId}/comments`)
      .set("x-test-user", "other")
      .send({ content: "Phản hồi cho gốc 1", parentCommentId: r1.body.data.id })
      .expect(201);

    // Level-2 reply rejected
    await api
      .post(`/api/v1/posts/${postId}/comments`)
      .set("x-test-user", "author")
      .send({ content: "Cấp 2 không hợp lệ", parentCommentId: reply.body.data.id })
      .expect(409);

    // Page 1 with pageSize=1 must include root 1 AND its reply
    const page1 = await api.get(`/api/v1/posts/${postId}/comments?page=1&pageSize=1`).expect(200);
    expect(page1.body.data.pagination).toEqual({ page: 1, pageSize: 1, total: 2, totalPages: 2 });
    expect(page1.body.data.items.map((c) => c.id)).toEqual([r1.body.data.id, reply.body.data.id]);

    // Page 2 with pageSize=1 must include root 2
    const page2 = await api.get(`/api/v1/posts/${postId}/comments?page=2&pageSize=1`).expect(200);
    expect(page2.body.data.items.map((c) => c.id)).toEqual([r2.body.data.id]);

    // Delete root 1 -> tombstone placeholder kept because reply is still active
    await api
      .delete(`/api/v1/comments/${r1.body.data.id}`)
      .set("x-test-user", "author")
      .expect(200);

    // Simulate deletion after service validation but before the repository insert.
    await expect(createCommunityRepository(db).createComment({
      postId, authorId: otherUser.id, parentCommentId: r1.body.data.id, content: "Late reply",
    })).resolves.toBeNull();

    const afterParentDelete = await api.get(`/api/v1/posts/${postId}/comments?page=1&pageSize=1`).expect(200);
    expect(afterParentDelete.body.data.items).toHaveLength(2);
    expect(afterParentDelete.body.data.items[0]).toMatchObject({
      id: r1.body.data.id,
      isDeleted: true,
      author: null,
      content: null,
    });
    expect(afterParentDelete.body.data.items[1]).toMatchObject({
      id: reply.body.data.id,
      parentCommentId: r1.body.data.id,
      isDeleted: false,
      content: "Phản hồi cho gốc 1",
    });

    // Once the reply is also deleted, root 1 tombstone disappears completely
    await api
      .delete(`/api/v1/comments/${reply.body.data.id}`)
      .set("x-test-user", "other")
      .expect(200);

    const afterAllDelete = await api.get(`/api/v1/posts/${postId}/comments?page=1&pageSize=10`).expect(200);
    expect(afterAllDelete.body.data.pagination.total).toBe(1);
    expect(afterAllDelete.body.data.items.map((c) => c.id)).toEqual([r2.body.data.id]);
  });
});
