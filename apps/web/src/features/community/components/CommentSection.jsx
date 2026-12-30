import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { Button } from "../../../components/ui/button.jsx";
import { useLanguage } from "../../../lib/i18n.js";
import {
  communityMessage,
  createComment,
  deleteComment,
  listComments,
  updateComment,
} from "../community-api.js";
import { formatCommunityTime, ROLE_LABELS } from "../reactions.js";
import { DeleteConfirmDialog } from "./DeleteConfirmDialog.jsx";

function EditIcon() {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

function CommentItem({
  comment,
  replies = [],
  currentUser,
  onReply,
  onEdit,
  onDelete,
  isMutating,
}) {
  const { t, locale } = useLanguage();
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(comment.content ?? "");
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState("");

  if (comment.isDeleted) {
    return (
      <li className="community-comment-item community-comment-item-deleted">
        <p className="community-comment-deleted">{t("Bình luận này đã bị xóa.")}</p>
        {replies.length > 0 && (
          <ul className="community-comment-replies">
            {replies.map((reply) => (
              <CommentItem
                key={reply.id}
                comment={reply}
                currentUser={currentUser}
                onEdit={onEdit}
                onDelete={onDelete}
                isMutating={isMutating}
              />
            ))}
          </ul>
        )}
      </li>
    );
  }

  const isOwner = currentUser?.id === comment.author?.id;
  const canDelete = isOwner || currentUser?.role === "admin";
  const canReply = Boolean(currentUser) && !comment.parentCommentId;

  async function submitEdit(event) {
    event.preventDefault();
    const trimmed = editText.trim();
    if (!trimmed) return;
    await onEdit(comment.id, trimmed);
    setEditing(false);
  }

  async function submitReply(event) {
    event.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed) return;
    await onReply(comment.id, trimmed);
    setReplyText("");
    setReplyOpen(false);
  }

  return (
    <li className="community-comment-item">
      <div className="community-comment-head">
        <div className="community-author-name">
          <span>{comment.author.fullName}</span>
          {comment.author.role && comment.author.role !== "customer" && (
            <span className="community-role-badge">
              {t(ROLE_LABELS[comment.author.role] ?? comment.author.role)}
            </span>
          )}
        </div>
        <span className="community-timestamp">
          {formatCommunityTime(comment.createdAt, locale)}
          {comment.updatedAt ? t(" · đã chỉnh sửa") : ""}
        </span>
      </div>

      {editing ? (
        <form className="community-comment-form" onSubmit={submitEdit}>
          <input
            aria-label={t("Chỉnh sửa bình luận")}
            value={editText}
            maxLength={2000}
            onChange={(e) => setEditText(e.target.value)}
          />
          <Button type="submit" disabled={isMutating || !editText.trim()}>
            {t("Lưu")}
          </Button>
          <button
            type="button"
            className="community-btn-ghost"
            onClick={() => {
              setEditing(false);
              setEditText(comment.content);
            }}
          >
            {t("Hủy")}
          </button>
        </form>
      ) : (
        <p className="community-comment-body">{comment.content}</p>
      )}

      <div className="community-comment-foot">
        {canReply && (
          <button
            type="button"
            className="community-btn-ghost"
            onClick={() => setReplyOpen((prev) => !prev)}
          >
            {t("Trả lời")}
          </button>
        )}
        {isOwner && !editing && (
          <button
            type="button"
            className="community-icon-action-btn"
            aria-label={t("Sửa")}
            title={t("Sửa")}
            onClick={() => {
              setEditText(comment.content);
              setEditing(true);
            }}
          >
            <EditIcon />
          </button>
        )}
        {canDelete && (
          <button
            type="button"
            className="community-icon-action-btn community-btn-danger"
            aria-label={t("Xóa")}
            title={t("Xóa")}
            disabled={isMutating}
            onClick={() => onDelete(comment.id)}
          >
            <TrashIcon />
          </button>
        )}
      </div>

      {replyOpen && (
        <form className="community-comment-form" onSubmit={submitReply}>
          <input
            aria-label={t("Trả lời {name}", { name: comment.author.fullName })}
            placeholder={t("Trả lời {name}…", { name: comment.author.fullName })}
            value={replyText}
            maxLength={2000}
            onChange={(e) => setReplyText(e.target.value)}
          />
          <Button type="submit" disabled={isMutating || !replyText.trim()}>
            {t("Gửi")}
          </Button>
        </form>
      )}

      {replies.length > 0 && (
        <ul className="community-comment-replies">
          {replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              currentUser={currentUser}
              onEdit={onEdit}
              onDelete={onDelete}
              isMutating={isMutating}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function CommentSection({ postId, currentUser }) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [newComment, setNewComment] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [pendingDeleteId, setPendingDeleteId] = useState(null);

  const commentsQuery = useQuery({
    queryKey: ["community", "comments", postId, { page, pageSize: 20 }],
    queryFn: () => listComments(postId, { page, pageSize: 20 }),
  });

  function invalidateAll() {
    queryClient.invalidateQueries({ queryKey: ["community", "comments", postId] });
    queryClient.invalidateQueries({ queryKey: ["community", "posts"] });
    queryClient.invalidateQueries({ queryKey: ["community", "post", postId] });
  }

  const createMutation = useMutation({
    mutationFn: ({ content, parentCommentId = null }) =>
      createComment(postId, { content, parentCommentId }),
    onSuccess: () => {
      setErrorMsg("");
      invalidateAll();
    },
    onError: (err) => {
      setErrorMsg(communityMessage(err, "Không thể gửi bình luận. Vui lòng thử lại."));
    },
  });

  const editMutation = useMutation({
    mutationFn: ({ commentId, content }) => updateComment(commentId, { content }),
    onSuccess: () => {
      setErrorMsg("");
      invalidateAll();
    },
    onError: (err) => {
      setErrorMsg(communityMessage(err, "Không thể cập nhật bình luận."));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (commentId) => deleteComment(commentId),
    onSuccess: () => {
      setErrorMsg("");
      invalidateAll();
    },
    onError: (err) => {
      setErrorMsg(communityMessage(err, "Không thể xóa bình luận."));
    },
  });

  const { roots, repliesByParent } = useMemo(() => {
    const items = commentsQuery.data?.items ?? [];
    const rootList = [];
    const rootIds = new Set();
    const replyMap = new Map();
    for (const item of items) {
      if (item.parentCommentId) {
        const list = replyMap.get(item.parentCommentId) ?? [];
        list.push(item);
        replyMap.set(item.parentCommentId, list);
      } else {
        rootList.push(item);
        rootIds.add(item.id);
      }
    }
    for (const parentId of replyMap.keys()) {
      if (!rootIds.has(parentId)) {
        rootList.push({
          id: parentId,
          postId,
          parentCommentId: null,
          author: null,
          content: null,
          isDeleted: true,
          createdAt: null,
          updatedAt: null,
        });
      }
    }
    return { roots: rootList, repliesByParent: replyMap };
  }, [commentsQuery.data, postId]);

  const pagination = commentsQuery.data?.pagination ?? { page: 1, totalPages: 1, total: 0 };

  const isMutating =
    createMutation.isPending || editMutation.isPending || deleteMutation.isPending;

  async function handleSubmitRoot(event) {
    event.preventDefault();
    const trimmed = newComment.trim();
    if (!trimmed) return;
    await createMutation.mutateAsync({ content: trimmed });
    setNewComment("");
  }

  return (
    <div className="community-comments" aria-label={t("Bình luận bài viết")}>
      {currentUser ? (
        <form className="community-comment-form" onSubmit={handleSubmitRoot}>
          <input
            aria-label={t("Viết bình luận")}
            placeholder={t("Viết bình luận của bạn…")}
            value={newComment}
            maxLength={2000}
            onChange={(e) => setNewComment(e.target.value)}
          />
          <Button type="submit" disabled={isMutating || !newComment.trim()}>
            {t(createMutation.isPending ? "Đang gửi…" : "Bình luận")}
          </Button>
        </form>
      ) : (
        <p className="community-timestamp" style={{ margin: 0 }}>
          <Link to="/login">{t("Đăng nhập")}</Link>{t(" để tham gia bình luận.")}
        </p>
      )}

      {errorMsg && (
        <p className="community-error" role="alert">{t(errorMsg)}</p>
      )}

      {commentsQuery.isLoading ? (
        <p className="community-timestamp" role="status">{t("Đang tải bình luận…")}</p>
      ) : commentsQuery.isError ? (
        <p className="community-error" role="alert">{t("Không tải được bình luận.")}</p>
      ) : roots.length === 0 ? (
        <p className="community-timestamp" style={{ margin: 0 }}>
          {t("Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ ý kiến!")}
        </p>
      ) : (
        <>
          <ul className="community-comment-list">
            {roots.map((comment) => (
              <CommentItem
                key={comment.id}
                comment={comment}
                replies={repliesByParent.get(comment.id) ?? []}
                currentUser={currentUser}
                isMutating={isMutating}
                onReply={(parentCommentId, content) =>
                  createMutation.mutateAsync({ content, parentCommentId })
                }
                onEdit={(commentId, content) =>
                  editMutation.mutateAsync({ commentId, content })
                }
                onDelete={(commentId) => setPendingDeleteId(commentId)}
              />
            ))}
          </ul>

          {pagination.totalPages > 1 && (
            <nav className="community-comment-pagination" aria-label={t("Phân trang phản hồi")}>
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
        </>
      )}

      <DeleteConfirmDialog
        open={Boolean(pendingDeleteId)}
        title="Xác nhận xóa phản hồi"
        message="Bạn có chắc chắn muốn xóa bình luận này không? Nếu có phản hồi bên dưới, các phản hồi đó vẫn sẽ được giữ lại."
        isPending={deleteMutation.isPending}
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={async () => {
          const targetId = pendingDeleteId;
          if (!targetId) return;
          try {
            await deleteMutation.mutateAsync(targetId);
          } finally {
            setPendingDeleteId(null);
          }
        }}
      />
    </div>
  );
}
