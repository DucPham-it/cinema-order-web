import { AppError } from "../../../../../packages/server/http.js";

const notFound = (message = "Không tìm thấy tài nguyên") =>
  new AppError(404, "NOT_FOUND", message);

const forbidden = (message = "Bạn không có quyền thực hiện thao tác này") =>
  new AppError(403, "FORBIDDEN", message);

export function createCommunityService(repository, { assertAllowedImageUrl } = {}) {
  return {
    async listPosts(query, viewer = null) {
      return repository.listPosts({
        ...query,
        viewerUserId: viewer?.id ?? null,
      });
    },

    async getPost(postId, viewer = null) {
      const post = await repository.findPostById(postId, viewer?.id ?? null);
      if (!post) throw notFound("Không tìm thấy bài viết");
      return post;
    },

    async createPost(input, actor) {
      if (input.imageUrl != null && assertAllowedImageUrl) {
        assertAllowedImageUrl(input.imageUrl);
      }
      if (input.movieId) {
        const exists = await repository.movieExists(input.movieId);
        if (!exists) throw notFound("Không tìm thấy phim được gắn thẻ");
      }

      return repository.createPost({
        authorId: actor.id,
        content: input.content,
        movieId: input.movieId ?? null,
        imageUrl: input.imageUrl ?? null,
      });
    },

    async updatePost(postId, input, actor) {
      const existing = await repository.findActivePostMeta(postId);
      if (!existing) throw notFound("Không tìm thấy bài viết");
      if (existing.authorId !== actor.id) {
        throw forbidden("Chỉ tác giả mới có thể chỉnh sửa bài viết");
      }

      if (input.imageUrl != null && assertAllowedImageUrl) {
        assertAllowedImageUrl(input.imageUrl);
      }
      if (input.movieId) {
        const exists = await repository.movieExists(input.movieId);
        if (!exists) throw notFound("Không tìm thấy phim được gắn thẻ");
      }

      const updated = await repository.updatePost(postId, input, actor.id);
      if (!updated) throw notFound("Không tìm thấy bài viết");
      return updated;
    },

    async deletePost(postId, actor) {
      const existing = await repository.findActivePostMeta(postId, {
        includeHidden: actor.role === "admin",
      });
      if (!existing) throw notFound("Không tìm thấy bài viết");
      if (existing.authorId !== actor.id && actor.role !== "admin") {
        throw forbidden("Chỉ tác giả hoặc quản trị viên mới có thể xóa bài viết");
      }

      const deleted = await repository.softDeletePost(postId);
      if (!deleted) throw notFound("Không tìm thấy bài viết");
      return { deleted: true };
    },

    async setReaction(postId, type, actor) {
      const existing = await repository.findActivePostMeta(postId);
      if (!existing) throw notFound("Không tìm thấy bài viết");

      const reactionCounts = await repository.upsertReaction({
        postId,
        userId: actor.id,
        type,
      });

      return {
        postId,
        viewerReaction: type,
        reactionCounts,
      };
    },

    async removeReaction(postId, actor) {
      const existing = await repository.findActivePostMeta(postId);
      if (!existing) throw notFound("Không tìm thấy bài viết");

      const reactionCounts = await repository.deleteReaction({
        postId,
        userId: actor.id,
      });

      return {
        postId,
        viewerReaction: null,
        reactionCounts,
      };
    },

    async listComments(postId, query) {
      const existing = await repository.findActivePostMeta(postId);
      if (!existing) throw notFound("Không tìm thấy bài viết");
      return repository.listComments(postId, query);
    },

    async createComment(postId, input, actor) {
      const existing = await repository.findActivePostMeta(postId);
      if (!existing) throw notFound("Không tìm thấy bài viết");

      if (input.parentCommentId) {
        const parent = await repository.findCommentMeta(input.parentCommentId);
        if (!parent) throw notFound("Không tìm thấy bình luận cha");
        if (parent.postId !== postId || parent.parentCommentId !== null) {
          throw new AppError(
            409,
            "INVALID_COMMENT_PARENT",
            "Chỉ hỗ trợ trả lời bình luận gốc tối đa 1 cấp",
          );
        }
      }

      const comment = await repository.createComment({
        postId,
        authorId: actor.id,
        parentCommentId: input.parentCommentId ?? null,
        content: input.content,
      });
      if (!comment) throw notFound("Bài viết hoặc bình luận cha đã bị xóa");
      return comment;
    },

    async updateComment(commentId, input, actor) {
      const existing = await repository.findCommentMeta(commentId);
      if (!existing) throw notFound("Không tìm thấy bình luận");
      if (existing.authorId !== actor.id) {
        throw forbidden("Chỉ tác giả mới có thể chỉnh sửa bình luận");
      }

      const updated = await repository.updateComment(commentId, input.content);
      if (!updated) throw notFound("Không tìm thấy bình luận");
      return updated;
    },

    async deleteComment(commentId, actor) {
      const existing = await repository.findCommentMeta(commentId, {
        includeHidden: actor.role === "admin",
      });
      if (!existing) throw notFound("Không tìm thấy bình luận");
      if (existing.authorId !== actor.id && actor.role !== "admin") {
        throw forbidden("Chỉ tác giả hoặc quản trị viên mới có thể xóa bình luận");
      }

      const deleted = await repository.softDeleteComment(commentId);
      if (!deleted) throw notFound("Không tìm thấy bình luận");
      return { deleted: true };
    },

    async listAdminComments(query) {
      return repository.listAdminComments(query);
    },

    async moderatePost(postId, input, actor) {
      if (actor.role !== "admin") {
        throw forbidden("Chỉ quản trị viên mới có quyền kiểm duyệt bình luận");
      }
      const moderated = await repository.moderatePost(postId, {
        status: input.status,
        reason: input.status === "hidden" ? (input.reason ?? null) : null,
        moderatorId: actor.id,
      });
      if (!moderated) throw notFound("Không tìm thấy bình luận");
      return moderated;
    },

    async moderateComment(commentId, input, actor) {
      if (actor.role !== "admin") {
        throw forbidden("Chỉ quản trị viên mới có quyền kiểm duyệt bình luận");
      }
      const moderated = await repository.moderateComment(commentId, {
        status: input.status,
        reason: input.status === "hidden" ? (input.reason ?? null) : null,
        moderatorId: actor.id,
      });
      if (!moderated) throw notFound("Không tìm thấy phản hồi");
      return moderated;
    },

    async bulkDeleteComments(input, actor) {
      if (actor.role !== "admin") {
        throw forbidden("Chỉ quản trị viên mới có quyền xóa hàng loạt bình luận");
      }
      return repository.bulkDeleteComments(input);
    },

    async bulkModerateComments(input, actor) {
      if (actor.role !== "admin") {
        throw forbidden("Chỉ quản trị viên mới có quyền kiểm duyệt hàng loạt bình luận");
      }
      return repository.bulkModerateComments(
        {
          ...input,
          reason: input.targetStatus === "hidden" ? (input.reason ?? null) : null,
        },
        actor.id,
      );
    },
  };
}
