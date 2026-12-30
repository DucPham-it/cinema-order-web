import { z } from "zod";

export const REACTION_TYPES = [
  "like",
  "love",
  "haha",
  "wow",
  "sad",
  "angry",
  "dizzy",
];

export const reactionTypeSchema = z.enum(REACTION_TYPES);

export const MODERATION_STATUSES = ["approved", "hidden"];

export const moderationStatusSchema = z.enum(MODERATION_STATUSES);

export const moderationKindSchema = z.enum(["post", "reply"]);

export const uuidSchema = z.guid().toLowerCase();

export const safeImageUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }, "URL hình ảnh phải bắt đầu bằng http:// hoặc https://");

// ======================================================
// Request schemas (shared with Core Community routes)
// ======================================================

export const postIdParamSchema = z.object({
  postId: uuidSchema,
});

export const commentIdParamSchema = z.object({
  commentId: uuidSchema,
});

export const listPostsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  movieId: uuidSchema.optional(),
  authorId: uuidSchema.optional(),
});

export const createPostBodySchema = z.object({
  content: z.string().trim().min(1).max(5000),
  movieId: uuidSchema.nullable().optional(),
  imageUrl: safeImageUrlSchema.nullable().optional(),
});

export const updatePostBodySchema = z
  .object({
    content: z.string().trim().min(1).max(5000).optional(),
    movieId: uuidSchema.nullable().optional(),
    imageUrl: safeImageUrlSchema.nullable().optional(),
  })
  .refine(
    (data) =>
      data.content !== undefined ||
      data.movieId !== undefined ||
      data.imageUrl !== undefined,
    { message: "Cần ít nhất một trường để cập nhật bài viết" },
  );

export const putReactionBodySchema = z.object({
  type: reactionTypeSchema,
});

export const listCommentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const createCommentBodySchema = z.object({
  content: z.string().trim().min(1).max(2000),
  parentCommentId: uuidSchema.nullable().optional(),
});

export const updateCommentBodySchema = z.object({
  content: z.string().trim().min(1).max(2000),
});

export const createUploadUrlBodySchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  fileSize: z.number().int().min(1).max(5 * 1024 * 1024),
});

export const listAdminCommentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  type: z.enum(["all", "post", "reply"]).default("all"),
  status: z.enum(["all", "approved", "hidden"]).default("all"),
  movieId: uuidSchema.optional(),
  search: z.string().trim().max(200).optional(),
});

export const moderateContentBodySchema = z.object({
  status: moderationStatusSchema,
  reason: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().min(1).max(500).nullable().optional(),
  ),
});

export const bulkDeleteItemSchema = z.object({
  id: uuidSchema,
  kind: moderationKindSchema,
});

export const bulkDeleteCommentsBodySchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("selected"),
    items: z.array(bulkDeleteItemSchema).min(1).max(200),
  }),
  z.object({
    mode: z.literal("filter"),
    type: z.enum(["all", "post", "reply"]).default("all"),
    status: z.enum(["all", "approved", "hidden"]).default("all"),
    movieId: uuidSchema.optional(),
    search: z.string().trim().max(200).optional(),
  }),
]);

const optionalModerationReasonSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().trim().min(1).max(500).nullable().optional(),
);

export const bulkModerateCommentsBodySchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("selected"),
    targetStatus: moderationStatusSchema,
    reason: optionalModerationReasonSchema,
    items: z.array(bulkDeleteItemSchema).min(1).max(200),
  }),
  z.object({
    mode: z.literal("filter"),
    targetStatus: moderationStatusSchema,
    reason: optionalModerationReasonSchema,
    type: z.enum(["all", "post", "reply"]).default("all"),
    status: z.enum(["all", "approved", "hidden"]).default("all"),
    movieId: uuidSchema.optional(),
    search: z.string().trim().max(200).optional(),
  }),
]);

// ======================================================
// Response schemas
// ======================================================

export const communityAuthorSchema = z.strictObject({
  id: uuidSchema,
  fullName: z.string().min(1).max(120),
  role: z.enum(["customer", "staff", "manager", "admin"]),
});

export const communityMovieTagSchema = z.strictObject({
  id: uuidSchema,
  title: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  posterUrl: z.string().max(2048).nullable(),
});

export const reactionCountsSchema = z.strictObject({
  like: z.number().int().min(0),
  love: z.number().int().min(0),
  haha: z.number().int().min(0),
  wow: z.number().int().min(0),
  sad: z.number().int().min(0),
  angry: z.number().int().min(0),
  dizzy: z.number().int().min(0),
  total: z.number().int().min(0),
});

export const communityPostSchema = z.strictObject({
  id: uuidSchema,
  author: communityAuthorSchema,
  movie: communityMovieTagSchema.nullable(),
  content: z.string().min(1).max(5000),
  imageUrl: z.string().max(2048).nullable(),
  reactionCounts: reactionCountsSchema,
  viewerReaction: reactionTypeSchema.nullable(),
  commentCount: z.number().int().min(0),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime().nullable(),
});

export const communityPaginationSchema = z.strictObject({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1).max(100),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(0),
});

export const listPostsResponseSchema = z.strictObject({
  items: z.array(communityPostSchema),
  pagination: communityPaginationSchema,
});

export const deletedResponseSchema = z.strictObject({
  deleted: z.literal(true),
});

export const reactionMutationResponseSchema = z.strictObject({
  postId: uuidSchema,
  viewerReaction: reactionTypeSchema.nullable(),
  reactionCounts: reactionCountsSchema,
});

export const communityCommentSchema = z.strictObject({
  id: uuidSchema,
  postId: uuidSchema,
  parentCommentId: uuidSchema.nullable(),
  author: communityAuthorSchema.nullable(),
  content: z.string().min(1).max(2000).nullable(),
  isDeleted: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime().nullable(),
});

export const listCommentsResponseSchema = z.strictObject({
  items: z.array(communityCommentSchema),
  pagination: communityPaginationSchema,
});

export const signedUploadResponseSchema = z.strictObject({
  uploadUrl: z.string().min(1).max(4096),
  publicUrl: z.string().min(1).max(2048),
  method: z.literal("PUT"),
  headers: z.strictObject({
    "Content-Type": z.enum(["image/jpeg", "image/png", "image/webp"]),
  }),
  expiresInSeconds: z.number().int().min(1),
});

export const adminModerationAuthorSchema = z.strictObject({
  id: uuidSchema,
  fullName: z.string().min(1).max(120),
  email: z.string().min(1).max(320),
  role: z.enum(["customer", "staff", "manager", "admin"]),
});

export const adminModeratorSchema = z.strictObject({
  id: uuidSchema,
  fullName: z.string().min(1).max(120),
});

export const adminModerationItemSchema = z.strictObject({
  id: uuidSchema,
  kind: moderationKindSchema,
  postId: uuidSchema,
  parentCommentId: uuidSchema.nullable(),
  author: adminModerationAuthorSchema,
  movie: communityMovieTagSchema.nullable(),
  content: z.string().min(1).max(5000),
  imageUrl: z.string().max(2048).nullable(),
  moderationStatus: moderationStatusSchema,
  moderationReason: z.string().min(1).max(500).nullable(),
  moderatedBy: adminModeratorSchema.nullable(),
  moderatedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime().nullable(),
});

export const adminModerationCountsSchema = z.strictObject({
  total: z.number().int().min(0),
  approved: z.number().int().min(0),
  hidden: z.number().int().min(0),
});

export const listAdminCommentsResponseSchema = z.strictObject({
  items: z.array(adminModerationItemSchema),
  pagination: communityPaginationSchema,
  counts: adminModerationCountsSchema,
});

export const bulkDeleteCommentsResponseSchema = z.strictObject({
  deletedPosts: z.number().int().min(0),
  deletedReplies: z.number().int().min(0),
  totalDeleted: z.number().int().min(0),
});

export const bulkModerateCommentsResponseSchema = z.strictObject({
  updatedPosts: z.number().int().min(0),
  updatedReplies: z.number().int().min(0),
  totalUpdated: z.number().int().min(0),
});
