import * as schemas from "./community.js";
import { errorResponses, successResponse } from "./responses.js";

const PUBLIC_READ_ERRORS = [404, 422, 429, 500];
const PUBLIC_LIST_ERRORS = [422, 429, 500];
const AUTH_WRITE_ERRORS = [400, 401, 403, 404, 413, 422, 429, 500];
const UPLOAD_ERRORS = [400, 401, 413, 422, 429, 500, 502, 503, 504];

const AUTHOR_ID = "00000000-0000-4000-8000-000000000001";
const MOVIE_ID = "00000000-0000-4000-8000-000000000010";
const POST_ID = "00000000-0000-4000-8000-000000000101";
const COMMENT_ID = "00000000-0000-4000-8000-000000000201";
const REPLY_ID = "00000000-0000-4000-8000-000000000202";

const DEMO_AUTHOR = {
  id: AUTHOR_ID,
  fullName: "Minh Anh",
  role: "customer",
};

const DEMO_MOVIE = {
  id: MOVIE_ID,
  title: "Dune: Phần Hai",
  slug: "dune-phan-hai",
  posterUrl: "https://demo.supabase.co/storage/v1/object/public/community-images/posts/poster.jpg",
};

const DEMO_REACTION_COUNTS = {
  like: 1,
  love: 0,
  haha: 0,
  wow: 0,
  sad: 0,
  angry: 0,
  dizzy: 2,
  total: 3,
};

const DEMO_POST = {
  id: POST_ID,
  author: DEMO_AUTHOR,
  movie: DEMO_MOVIE,
  content: "Phim quá mãn nhãn, âm thanh tuyệt vời!",
  imageUrl:
    "https://demo.supabase.co/storage/v1/object/public/community-images/posts/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000301.png",
  reactionCounts: DEMO_REACTION_COUNTS,
  viewerReaction: null,
  commentCount: 2,
  createdAt: "2026-12-26T12:00:00.000Z",
  updatedAt: null,
};

const DEMO_COMMENT = {
  id: COMMENT_ID,
  postId: POST_ID,
  parentCommentId: null,
  author: DEMO_AUTHOR,
  content: "Đoạn cuối gây bất ngờ thật!",
  isDeleted: false,
  createdAt: "2026-12-26T12:10:00.000Z",
  updatedAt: null,
};

const DEMO_REPLY = {
  id: REPLY_ID,
  postId: POST_ID,
  parentCommentId: COMMENT_ID,
  author: DEMO_AUTHOR,
  content: "Đồng ý luôn!",
  isDeleted: false,
  createdAt: "2026-12-26T12:12:00.000Z",
  updatedAt: null,
};

const POST_ID_PARAMETER = {
  name: "postId",
  in: "path",
  required: true,
  schema: { type: "string", format: "uuid" },
  example: POST_ID,
};

const COMMENT_ID_PARAMETER = {
  name: "commentId",
  in: "path",
  required: true,
  schema: { type: "string", format: "uuid" },
  example: COMMENT_ID,
};

const LIST_POSTS_PARAMETERS = [
  {
    name: "page",
    in: "query",
    required: false,
    schema: { type: "integer", minimum: 1, default: 1 },
    example: 1,
  },
  {
    name: "pageSize",
    in: "query",
    required: false,
    schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
    example: 20,
  },
  {
    name: "movieId",
    in: "query",
    required: false,
    schema: { type: "string", format: "uuid" },
    example: MOVIE_ID,
  },
  {
    name: "authorId",
    in: "query",
    required: false,
    schema: { type: "string", format: "uuid" },
    example: AUTHOR_ID,
  },
];

const LIST_COMMENTS_PARAMETERS = [
  POST_ID_PARAMETER,
  {
    name: "page",
    in: "query",
    required: false,
    schema: { type: "integer", minimum: 1, default: 1 },
    example: 1,
  },
  {
    name: "pageSize",
    in: "query",
    required: false,
    schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
    example: 20,
  },
];

function publicOp(operationId, summary, description, extra = {}) {
  return {
    operationId,
    summary,
    tags: ["community"],
    "x-permissions": "Public (optional Bearer for viewerReaction)",
    security: [],
    description,
    ...extra,
  };
}

function authOp(operationId, summary, description, extra = {}) {
  return {
    operationId,
    summary,
    tags: ["community"],
    "x-permissions": "User",
    security: [{ bearerAuth: [] }],
    description,
    ...extra,
  };
}

const ADMIN_ID = "00000000-0000-4000-8000-000000000099";

const DEMO_ADMIN_MODERATION_ITEM = {
  id: POST_ID,
  kind: "post",
  postId: POST_ID,
  parentCommentId: null,
  author: {
    ...DEMO_AUTHOR,
    email: "minh.anh@example.com",
  },
  movie: DEMO_MOVIE,
  content: "Phim quá mãn nhãn, âm thanh tuyệt vời!",
  imageUrl: DEMO_POST.imageUrl,
  moderationStatus: "hidden",
  moderationReason: "Nội dung chứa ngôn từ không phù hợp",
  moderatedBy: {
    id: ADMIN_ID,
    fullName: "Quản trị viên",
  },
  moderatedAt: "2026-12-28T09:00:00.000Z",
  createdAt: "2026-12-26T12:00:00.000Z",
  updatedAt: null,
};

const LIST_ADMIN_COMMENTS_PARAMETERS = [
  {
    name: "page",
    in: "query",
    required: false,
    schema: { type: "integer", minimum: 1, default: 1 },
    example: 1,
  },
  {
    name: "pageSize",
    in: "query",
    required: false,
    schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
    example: 20,
  },
  {
    name: "type",
    in: "query",
    required: false,
    schema: { type: "string", enum: ["all", "post", "reply"], default: "all" },
    example: "all",
  },
  {
    name: "status",
    in: "query",
    required: false,
    schema: { type: "string", enum: ["all", "approved", "hidden"], default: "all" },
    example: "all",
  },
  {
    name: "movieId",
    in: "query",
    required: false,
    schema: { type: "string", format: "uuid" },
    example: MOVIE_ID,
  },
  {
    name: "search",
    in: "query",
    required: false,
    schema: { type: "string", maxLength: 200 },
    example: "mãn nhãn",
  },
];

function adminOp(operationId, summary, description, extra = {}) {
  return {
    operationId,
    summary,
    tags: ["community"],
    "x-permissions": "Admin",
    security: [{ bearerAuth: [] }],
    description,
    ...extra,
  };
}

export const communityModule = {
  service: "core",
  routes: [
    {
      method: "post",
      path: "/posts/upload-url",
      operation: authOp(
        "post_posts_upload_url",
        "Create signed image upload URL",
        "Validate image MIME type (image/jpeg, image/png, image/webp) and fileSize (<= 5 MB), then issue a short-lived signed PUT URL for Supabase Storage (or local development fallback).",
        {
          "x-error-codes": {
            422: ["VALIDATION_ERROR"],
            502: ["STORAGE_UPLOAD_FAILED"],
            503: ["STORAGE_NOT_CONFIGURED"],
            504: ["STORAGE_UPLOAD_TIMEOUT"],
          },
        },
      ),
      body: schemas.createUploadUrlBodySchema,
      bodyExample: { contentType: "image/png", fileSize: 204800 },
      responses: {
        201: successResponse(201, schemas.signedUploadResponseSchema, {
          uploadUrl:
            "https://demo.supabase.co/storage/v1/object/upload/sign/community-images/posts/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000301.png?token=signed-demo",
          publicUrl:
            "https://demo.supabase.co/storage/v1/object/public/community-images/posts/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000301.png",
          method: "PUT",
          headers: { "Content-Type": "image/png" },
          expiresInSeconds: 120,
        }),
        ...errorResponses(UPLOAD_ERRORS, {
          502: { code: "STORAGE_UPLOAD_FAILED", message: "Không thể khởi tạo phiên tải ảnh lên kho lưu trữ" },
          503: { code: "STORAGE_NOT_CONFIGURED", message: "Dịch vụ lưu trữ hình ảnh chưa được cấu hình" },
          504: { code: "STORAGE_UPLOAD_TIMEOUT", message: "Kho lưu trữ hình ảnh phản hồi quá thời gian cho phép" },
        }),
      },
    },
    {
      method: "get",
      path: "/posts",
      operation: publicOp(
        "get_posts",
        "List community posts",
        "Return paginated active community posts ordered by created_at DESC, id DESC. Filter by movieId and/or authorId. Authenticated callers receive their viewerReaction.",
        { parameters: LIST_POSTS_PARAMETERS },
      ),
      responses: {
        200: successResponse(200, schemas.listPostsResponseSchema, {
          items: [DEMO_POST],
          pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
        }),
        ...errorResponses(PUBLIC_LIST_ERRORS),
      },
    },
    {
      method: "get",
      path: "/posts/{postId}",
      operation: publicOp(
        "get_posts_postId",
        "Get community post detail",
        "Return a single active community post with reaction counts, comment count, and viewerReaction when authenticated.",
        { parameters: [POST_ID_PARAMETER] },
      ),
      responses: {
        200: successResponse(200, schemas.communityPostSchema, DEMO_POST),
        ...errorResponses(PUBLIC_READ_ERRORS),
      },
    },
    {
      method: "post",
      path: "/posts",
      operation: authOp(
        "post_posts",
        "Create community post",
        "Create a new community post with optional movieId tag and validated imageUrl restricted to configured storage origins.",
        {
          "x-error-codes": {
            404: ["NOT_FOUND"],
            422: ["VALIDATION_ERROR", "INVALID_IMAGE_URL"],
          },
        },
      ),
      body: schemas.createPostBodySchema,
      bodyExample: {
        content: "Phim quá mãn nhãn, âm thanh tuyệt vời!",
        movieId: MOVIE_ID,
        imageUrl: DEMO_POST.imageUrl,
      },
      responses: {
        201: successResponse(201, schemas.communityPostSchema, DEMO_POST),
        ...errorResponses(AUTH_WRITE_ERRORS),
      },
    },
    {
      method: "patch",
      path: "/posts/{postId}",
      operation: authOp(
        "patch_posts_postId",
        "Update community post",
        "Only the post author can update content, movieId, or imageUrl (validated against allowed storage origins).",
        {
          parameters: [POST_ID_PARAMETER],
          "x-error-codes": {
            403: ["FORBIDDEN"],
            404: ["NOT_FOUND"],
            422: ["VALIDATION_ERROR", "INVALID_IMAGE_URL"],
          },
        },
      ),
      body: schemas.updatePostBodySchema,
      bodyExample: { content: "Cập nhật cảm nhận sau khi xem lại IMAX." },
      responses: {
        200: successResponse(200, schemas.communityPostSchema, {
          ...DEMO_POST,
          content: "Cập nhật cảm nhận sau khi xem lại IMAX.",
          updatedAt: "2026-12-26T12:30:00.000Z",
        }),
        ...errorResponses(AUTH_WRITE_ERRORS),
      },
    },
    {
      method: "delete",
      path: "/posts/{postId}",
      operation: authOp(
        "delete_posts_postId",
        "Soft-delete community post",
        "Only the post author or an Admin can soft-delete a post.",
        {
          "x-permissions": "Author or Admin",
          parameters: [POST_ID_PARAMETER],
        },
      ),
      responses: {
        200: successResponse(200, schemas.deletedResponseSchema, { deleted: true }),
        ...errorResponses([401, 403, 404, 422, 429, 500]),
      },
    },
    {
      method: "put",
      path: "/posts/{postId}/reaction",
      operation: authOp(
        "put_posts_postId_reaction",
        "Set or switch reaction on a post",
        "Idempotently upsert one of the 7 reaction types (like, love, haha, wow, sad, angry, dizzy) for the current user.",
        { parameters: [POST_ID_PARAMETER] },
      ),
      body: schemas.putReactionBodySchema,
      bodyExample: { type: "dizzy" },
      responses: {
        200: successResponse(200, schemas.reactionMutationResponseSchema, {
          postId: POST_ID,
          viewerReaction: "dizzy",
          reactionCounts: DEMO_REACTION_COUNTS,
        }),
        ...errorResponses(AUTH_WRITE_ERRORS),
      },
    },
    {
      method: "delete",
      path: "/posts/{postId}/reaction",
      operation: authOp(
        "delete_posts_postId_reaction",
        "Remove reaction from a post",
        "Remove the current user's reaction from the post and return updated reaction counts.",
        { parameters: [POST_ID_PARAMETER] },
      ),
      responses: {
        200: successResponse(200, schemas.reactionMutationResponseSchema, {
          postId: POST_ID,
          viewerReaction: null,
          reactionCounts: {
            ...DEMO_REACTION_COUNTS,
            dizzy: 1,
            total: 2,
          },
        }),
        ...errorResponses([401, 404, 422, 429, 500]),
      },
    },
    {
      method: "get",
      path: "/posts/{postId}/comments",
      operation: publicOp(
        "get_posts_postId_comments",
        "List post comments with root-based pagination",
        "Paginate root comments (including deleted-parent placeholders that still have active replies) and attach all active level-1 replies for those roots.",
        { parameters: LIST_COMMENTS_PARAMETERS },
      ),
      responses: {
        200: successResponse(200, schemas.listCommentsResponseSchema, {
          items: [DEMO_COMMENT, DEMO_REPLY],
          pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
        }),
        ...errorResponses(PUBLIC_READ_ERRORS),
      },
    },
    {
      method: "post",
      path: "/posts/{postId}/comments",
      operation: authOp(
        "post_posts_postId_comments",
        "Create a comment or level-1 reply",
        "Create a root comment or a level-1 reply to an active root comment on the same post. Nested level-2 replies return 409 INVALID_COMMENT_PARENT.",
        {
          parameters: [POST_ID_PARAMETER],
          "x-error-codes": {
            404: ["NOT_FOUND"],
            409: ["INVALID_COMMENT_PARENT"],
          },
        },
      ),
      body: schemas.createCommentBodySchema,
      bodyExample: {
        content: "Đồng ý luôn!",
        parentCommentId: COMMENT_ID,
      },
      responses: {
        201: successResponse(201, schemas.communityCommentSchema, DEMO_REPLY),
        ...errorResponses([400, 401, 404, 409, 413, 422, 429, 500], {
          409: {
            code: "INVALID_COMMENT_PARENT",
            message: "Chỉ hỗ trợ trả lời bình luận gốc tối đa 1 cấp",
          },
        }),
      },
    },
    {
      method: "patch",
      path: "/comments/{commentId}",
      operation: authOp(
        "patch_comments_commentId",
        "Update a comment",
        "Only the comment author can edit an active comment.",
        { parameters: [COMMENT_ID_PARAMETER] },
      ),
      body: schemas.updateCommentBodySchema,
      bodyExample: { content: "Đoạn cuối gây bất ngờ thật sự!" },
      responses: {
        200: successResponse(200, schemas.communityCommentSchema, {
          ...DEMO_COMMENT,
          content: "Đoạn cuối gây bất ngờ thật sự!",
          updatedAt: "2026-12-26T12:15:00.000Z",
        }),
        ...errorResponses(AUTH_WRITE_ERRORS),
      },
    },
    {
      method: "delete",
      path: "/comments/{commentId}",
      operation: authOp(
        "delete_comments_commentId",
        "Soft-delete a comment",
        "Only the comment author or an Admin can soft-delete a comment. Active replies under a deleted root comment remain visible under a deleted-parent placeholder.",
        {
          "x-permissions": "Author or Admin",
          parameters: [COMMENT_ID_PARAMETER],
        },
      ),
      responses: {
        200: successResponse(200, schemas.deletedResponseSchema, { deleted: true }),
        ...errorResponses([401, 403, 404, 422, 429, 500]),
      },
    },
    {
      method: "get",
      path: "/admin/comments",
      operation: adminOp(
        "get_admin_comments",
        "List user comments and replies for moderation",
        "Return paginated user movie comments (posts) and replies (post_comments) for Admin moderation with filters by type, moderation status, movieId, and search query.",
        { parameters: LIST_ADMIN_COMMENTS_PARAMETERS },
      ),
      responses: {
        200: successResponse(200, schemas.listAdminCommentsResponseSchema, {
          items: [DEMO_ADMIN_MODERATION_ITEM],
          pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
          counts: { total: 1, approved: 0, hidden: 1 },
        }),
        ...errorResponses([401, 403, 422, 429, 500]),
      },
    },
    {
      method: "post",
      path: "/admin/comments/bulk-delete",
      operation: adminOp(
        "post_admin_comments_bulk_delete",
        "Bulk soft-delete comments and replies",
        "Soft-delete either a list of selected posts/replies or every item matching the current moderation filters (type, status, movieId, search).",
      ),
      body: schemas.bulkDeleteCommentsBodySchema,
      bodyExample: {
        mode: "selected",
        items: [{ id: POST_ID, kind: "post" }],
      },
      responses: {
        200: successResponse(200, schemas.bulkDeleteCommentsResponseSchema, {
          deletedPosts: 1,
          deletedReplies: 0,
          totalDeleted: 1,
        }),
        ...errorResponses([400, 401, 403, 422, 429, 500]),
      },
    },
    {
      method: "post",
      path: "/admin/comments/bulk-moderation",
      operation: adminOp(
        "post_admin_comments_bulk_moderation",
        "Bulk hide or restore comments and replies",
        "Hide or restore either a list of selected posts/replies or every item matching the current moderation filters (type, status, movieId, search).",
      ),
      body: schemas.bulkModerateCommentsBodySchema,
      bodyExample: {
        mode: "selected",
        targetStatus: "hidden",
        reason: "Spam hoặc quảng cáo trái phép",
        items: [{ id: POST_ID, kind: "post" }],
      },
      responses: {
        200: successResponse(200, schemas.bulkModerateCommentsResponseSchema, {
          updatedPosts: 1,
          updatedReplies: 0,
          totalUpdated: 1,
        }),
        ...errorResponses([400, 401, 403, 422, 429, 500]),
      },
    },
    {
      method: "patch",
      path: "/admin/posts/{postId}/moderation",
      operation: adminOp(
        "patch_admin_posts_postId_moderation",
        "Moderate a movie comment (post)",
        "Hide or restore a user movie comment with an optional moderation reason.",
        { parameters: [POST_ID_PARAMETER] },
      ),
      body: schemas.moderateContentBodySchema,
      bodyExample: {
        status: "hidden",
        reason: "Nội dung chứa ngôn từ không phù hợp",
      },
      responses: {
        200: successResponse(200, schemas.adminModerationItemSchema, DEMO_ADMIN_MODERATION_ITEM),
        ...errorResponses([400, 401, 403, 404, 422, 429, 500]),
      },
    },
    {
      method: "patch",
      path: "/admin/comments/{commentId}/moderation",
      operation: adminOp(
        "patch_admin_comments_commentId_moderation",
        "Moderate a comment reply",
        "Hide or restore a user reply with an optional moderation reason.",
        { parameters: [COMMENT_ID_PARAMETER] },
      ),
      body: schemas.moderateContentBodySchema,
      bodyExample: {
        status: "hidden",
        reason: "Nội dung chứa ngôn từ không phù hợp",
      },
      responses: {
        200: successResponse(200, schemas.adminModerationItemSchema, {
          ...DEMO_ADMIN_MODERATION_ITEM,
          id: COMMENT_ID,
          kind: "reply",
          postId: POST_ID,
          imageUrl: null,
          content: "Đoạn cuối gây bất ngờ thật!",
        }),
        ...errorResponses([400, 401, 403, 404, 422, 429, 500]),
      },
    },
  ],
};
