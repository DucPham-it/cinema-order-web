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
