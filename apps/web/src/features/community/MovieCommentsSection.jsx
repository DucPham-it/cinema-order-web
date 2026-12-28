import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { useSession } from "../../app/providers.jsx";
import { Button } from "../../components/ui/button.jsx";
import { useLanguage } from "../../lib/i18n.js";
import {
  communityMessage,
  createPost,
  deletePost,
  listPosts,
  removePostReaction,
  setPostReaction,
  updatePost,
} from "./community-api.js";
import { PostCard } from "./components/PostCard.jsx";
import { PostComposer } from "./components/PostComposer.jsx";
import { MovieRatingInput } from "./MovieRating.jsx";
import "./community.css";

export function MovieCommentsSection({ movieId }) {
  const { t } = useLanguage();
  const { user, ready } = useSession();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [composerError, setComposerError] = useState("");
  const [actionError, setActionError] = useState("");

  const postsQuery = useQuery({
    queryKey: ["community", "posts", { page, movieId, viewerId: user?.id ?? null }],
    queryFn: () => listPosts({ page, pageSize: 10, movieId }),
    enabled: Boolean(movieId) && ready,
  });

  const createMutation = useMutation({
    mutationFn: createPost,
    onSuccess: () => {
      setComposerError("");
      setPage(1);
      queryClient.invalidateQueries({ queryKey: ["community", "posts"] });
    },
    onError: (err) => {
      setComposerError(communityMessage(err, "Không thể gửi bình luận. Vui lòng thử lại."));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ postId, payload }) => updatePost(postId, payload),
    onSuccess: () => {
      setActionError("");
      queryClient.invalidateQueries({ queryKey: ["community", "posts"] });
    },
    onError: (err) => {
      setActionError(communityMessage(err, "Không thể cập nhật bình luận."));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (postId) => deletePost(postId),
    onSuccess: () => {
      setActionError("");
      queryClient.invalidateQueries({ queryKey: ["community", "posts"] });
    },
    onError: (err) => {
      setActionError(communityMessage(err, "Không thể xóa bình luận."));
    },
  });

  const reactionMutation = useMutation({
    mutationFn: ({ postId, type }) =>
      type ? setPostReaction(postId, type) : removePostReaction(postId),
    onSuccess: (result, variables) => {
      setActionError("");
      const actorId = variables?.actorId ?? null;
      if (actorId) {
        queryClient.setQueriesData(
          {
            queryKey: ["community", "posts"],
            predicate: (query) => query.queryKey[2]?.viewerId === actorId,
          },
          (old) => {
            if (!old?.items) return old;
            return {
              ...old,
              items: old.items.map((item) =>
                item.id === result.postId
                  ? {
                      ...item,
                      viewerReaction: result.viewerReaction,
                      reactionCounts: result.reactionCounts,
                    }
                  : item,
              ),
            };
          },
        );
      }
      queryClient.invalidateQueries({
        queryKey: ["community", "posts"],
        predicate: (query) => query.queryKey[2]?.viewerId === actorId,
      });
    },
    onError: (err) => {
      setActionError(communityMessage(err, "Không thể cập nhật cảm xúc."));
    },
  });

  const posts = postsQuery.data?.items ?? [];
  const pagination = postsQuery.data?.pagination ?? { page: 1, totalPages: 1, total: 0 };

  return (
    <section className="movie-comments-section" aria-label={t("Bình luận về phim")}>
      <div className="movie-comments-heading">
        <h2>{t("Bình luận")}</h2>
        {pagination.total > 0 && (
          <span className="community-timestamp">{t(pagination.total === 1 ? "1 bình luận" : "{count} bình luận", { count: pagination.total })}</span>
        )}
      </div>

      <MovieRatingInput movieId={movieId} />

      {ready && user ? (
        <PostComposer
          movieId={movieId}
          onSubmit={(payload) => createMutation.mutateAsync(payload)}
          isSubmitting={createMutation.isPending}
          errorMessage={composerError}
        />
      ) : ready ? (
        <div className="community-guest-cta" aria-label={t("Yêu cầu đăng nhập")}>
          <p>{t("Đăng nhập để bình luận, chèn hình ảnh và thả cảm xúc về bộ phim này.")}</p>
          <Button asChild>
            <Link to="/login">{t("Đăng nhập ngay")}</Link>
          </Button>
        </div>
      ) : null}

      {actionError && (
        <p className="community-error" role="alert">{t(actionError)}</p>
      )}

      <div className="movie-comments-list">
        {postsQuery.isLoading ? (
          <div className="community-card community-empty" role="status">
            {t("Đang tải bình luận…")}
          </div>
        ) : postsQuery.isError ? (
          <div className="community-card community-empty" role="alert">
            {t("Chưa tải được bình luận. Vui lòng thử lại sau.")}
          </div>
        ) : posts.length === 0 ? (
          <div className="community-card community-empty">
            {t("Chưa có bình luận nào.")}
          </div>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUser={user}
              onUpdatePost={(postId, payload) => updateMutation.mutateAsync({ postId, payload })}
              onDeletePost={(postId) => deleteMutation.mutateAsync(postId)}
              onSelectReaction={(postId, type) =>
                reactionMutation.mutate({ postId, type, actorId: user?.id ?? null })
              }
              onRemoveReaction={(postId) =>
                reactionMutation.mutate({ postId, type: null, actorId: user?.id ?? null })
              }
              isReactionPending={reactionMutation.isPending}
              isUpdating={updateMutation.isPending}
              isDeleting={deleteMutation.isPending}
            />
          ))
        )}
      </div>

      {pagination.totalPages > 1 && (
        <nav className="community-pagination" aria-label={t("Phân trang bình luận")}>
          <Button
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            {t("Trang trước")}
          </Button>
          <span className="community-timestamp">
            {t("Trang {page}/{last}", { page: pagination.page, last: pagination.totalPages })}
          </span>
          <Button
            variant="outline"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            {t("Trang sau")}
          </Button>
        </nav>
      )}
    </section>
  );
}
