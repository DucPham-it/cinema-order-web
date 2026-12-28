import express, { Router } from "express";
import { send } from "../../../../../packages/server/http.js";
import { createCommunityRepository } from "./repository.js";
import { createCommunityService } from "./service.js";
import { createCommunityUploadService, MAX_IMAGE_BYTES } from "./uploads.js";
import {
  bulkDeleteCommentsBodySchema,
  bulkModerateCommentsBodySchema,
  commentIdParamSchema,
  createCommentBodySchema,
  createPostBodySchema,
  createUploadUrlBodySchema,
  listAdminCommentsQuerySchema,
  listCommentsQuerySchema,
  listPostsQuerySchema,
  moderateContentBodySchema,
  postIdParamSchema,
  putReactionBodySchema,
  updateCommentBodySchema,
  updatePostBodySchema,
} from "./schemas.js";

const passthrough = (_req, _res, next) => next();

export const communityPaths = [
  "/posts/upload-url",
  "/posts",
  "/posts/{postId}",
  "/posts/{postId}/reaction",
  "/posts/{postId}/comments",
  "/comments/{commentId}",
];

export const adminCommunityPaths = [
  "/admin/comments",
  "/admin/comments/bulk-delete",
  "/admin/comments/bulk-moderation",
  "/admin/posts/{postId}/moderation",
  "/admin/comments/{commentId}/moderation",
];

export function createCommunityRouter({
  db,
  auth,
  env = process.env,
  uploadService = createCommunityUploadService({ env }),
  service = createCommunityService(createCommunityRepository(db), {
    assertAllowedImageUrl: uploadService.assertAllowedImageUrl,
  }),
  writeLimiter = passthrough,
}) {
  const router = Router();
  const optionalAuth = auth.optionalAuthenticate ?? passthrough;

  router.post("/posts/upload-url", writeLimiter, auth.authenticate, async (req, res) => {
    const { contentType, fileSize } = createUploadUrlBodySchema.parse(req.body);
    const baseUrl = `${req.protocol}://${req.get("host")}`;
    const signed = await uploadService.createSignedUpload({
      actorId: req.user.id,
      contentType,
      fileSize,
      baseUrl,
    });
    return send(res, 201, signed, "Created");
  });

  if (uploadService.isLocalFallbackEnabled) {
    router.put(
      "/posts/uploads/:filename",
      writeLimiter,
      express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: MAX_IMAGE_BYTES }),
      async (req, res) => {
        const contentType = (req.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
        const result = await uploadService.saveLocalUpload({
          filename: req.params.filename,
          token: req.query.token,
          contentType,
          body: req.body,
        });
        return send(res, 200, result);
      },
    );

    router.get("/posts/uploads/:filename", async (req, res) => {
      const { buffer, contentType } = await uploadService.readLocalUpload(req.params.filename);
      res.set("Content-Type", contentType);
      res.set("Cross-Origin-Resource-Policy", "cross-origin");
      res.set("Cache-Control", "public, max-age=86400");
      return res.status(200).send(buffer);
    });
  }

  router.get("/posts", optionalAuth, async (req, res) => {
    const query = listPostsQuerySchema.parse(req.query);
    return send(res, 200, await service.listPosts(query, req.user ?? null));
  });

  router.get("/posts/:postId", optionalAuth, async (req, res) => {
    const { postId } = postIdParamSchema.parse(req.params);
    return send(res, 200, await service.getPost(postId, req.user ?? null));
  });

  router.post("/posts", writeLimiter, auth.authenticate, async (req, res) => {
    const body = createPostBodySchema.parse(req.body);
    return send(res, 201, await service.createPost(body, req.user), "Created");
  });

  router.patch("/posts/:postId", writeLimiter, auth.authenticate, async (req, res) => {
    const { postId } = postIdParamSchema.parse(req.params);
    const body = updatePostBodySchema.parse(req.body);
    return send(res, 200, await service.updatePost(postId, body, req.user));
  });

  router.delete("/posts/:postId", writeLimiter, auth.authenticate, async (req, res) => {
    const { postId } = postIdParamSchema.parse(req.params);
    return send(res, 200, await service.deletePost(postId, req.user));
  });

  router.put("/posts/:postId/reaction", writeLimiter, auth.authenticate, async (req, res) => {
    const { postId } = postIdParamSchema.parse(req.params);
    const { type } = putReactionBodySchema.parse(req.body);
    return send(res, 200, await service.setReaction(postId, type, req.user));
  });

  router.delete("/posts/:postId/reaction", writeLimiter, auth.authenticate, async (req, res) => {
    const { postId } = postIdParamSchema.parse(req.params);
    return send(res, 200, await service.removeReaction(postId, req.user));
  });

  router.get("/posts/:postId/comments", async (req, res) => {
    const { postId } = postIdParamSchema.parse(req.params);
    const query = listCommentsQuerySchema.parse(req.query);
    return send(res, 200, await service.listComments(postId, query));
  });

  router.post("/posts/:postId/comments", writeLimiter, auth.authenticate, async (req, res) => {
    const { postId } = postIdParamSchema.parse(req.params);
    const body = createCommentBodySchema.parse(req.body);
    return send(res, 201, await service.createComment(postId, body, req.user), "Created");
  });

  router.patch("/comments/:commentId", writeLimiter, auth.authenticate, async (req, res) => {
    const { commentId } = commentIdParamSchema.parse(req.params);
    const body = updateCommentBodySchema.parse(req.body);
    return send(res, 200, await service.updateComment(commentId, body, req.user));
  });

  router.delete("/comments/:commentId", writeLimiter, auth.authenticate, async (req, res) => {
    const { commentId } = commentIdParamSchema.parse(req.params);
    return send(res, 200, await service.deleteComment(commentId, req.user));
  });

  return router;
}

export function createCommunityAdminRouter({
  db,
  service = createCommunityService(createCommunityRepository(db)),
  writeLimiter = passthrough,
}) {
  const router = Router();

  router.get("/admin/comments", async (req, res) => {
    const query = listAdminCommentsQuerySchema.parse(req.query);
    return send(res, 200, await service.listAdminComments(query));
  });

  router.post("/admin/comments/bulk-delete", writeLimiter, async (req, res) => {
    const body = bulkDeleteCommentsBodySchema.parse(req.body);
    return send(res, 200, await service.bulkDeleteComments(body, req.user));
  });

  router.post("/admin/comments/bulk-moderation", writeLimiter, async (req, res) => {
    const body = bulkModerateCommentsBodySchema.parse(req.body);
    return send(res, 200, await service.bulkModerateComments(body, req.user));
  });

  router.patch("/admin/posts/:postId/moderation", writeLimiter, async (req, res) => {
    const { postId } = postIdParamSchema.parse(req.params);
    const body = moderateContentBodySchema.parse(req.body);
    return send(res, 200, await service.moderatePost(postId, body, req.user));
  });

  router.patch("/admin/comments/:commentId/moderation", writeLimiter, async (req, res) => {
    const { commentId } = commentIdParamSchema.parse(req.params);
    const body = moderateContentBodySchema.parse(req.body);
    return send(res, 200, await service.moderateComment(commentId, body, req.user));
  });

  return router;
}
