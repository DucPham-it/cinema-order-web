import { api } from "../../api/client.js";
import { requestMessage } from "../../components/form.jsx";

const uploadTimeout = "Tải hình ảnh quá thời gian cho phép. Vui lòng thử lại.";
const communityErrors = {
  INVALID_COMMENT_PARENT: "Chỉ có thể trả lời bình luận gốc.",
  UPLOAD_TOKEN_EXPIRED: "Phiên tải ảnh đã hết hạn. Vui lòng thử lại.",
  INVALID_IMAGE_URL: "URL hình ảnh không hợp lệ.",
  RATING_NOT_ELIGIBLE: "Bạn chỉ có thể đánh giá sau khi đã xem phim này (đã qua giờ chiếu).",
};

export function communityMessage(error, fallback) {
  if (error?.message === uploadTimeout) return uploadTimeout;
  const { status, data } = error?.response ?? {};
  const code = data?.error?.code;
  if (Object.hasOwn(communityErrors, code)) return communityErrors[code];
  if (status === 404) return "Không tìm thấy nội dung.";
  return [401, 403, 422, 429].includes(status) ? requestMessage(error) : fallback;
}

export async function listPosts({ page = 1, pageSize = 10, movieId, authorId } = {}) {
  const params = { page, pageSize };
  if (movieId) params.movieId = movieId;
  if (authorId) params.authorId = authorId;
  const { data } = await api.get("/posts", { params });
  return data.data;
}

export async function getPost(postId) {
  const { data } = await api.get(`/posts/${postId}`);
  return data.data;
}

export async function createPost({ content, movieId = null, imageUrl = null }) {
  const { data } = await api.post("/posts", {
    content,
    movieId: movieId || null,
    imageUrl: imageUrl || null,
  });
  return data.data;
}

export async function updatePost(postId, payload) {
  const { data } = await api.patch(`/posts/${postId}`, payload);
  return data.data;
}

export async function deletePost(postId) {
  const { data } = await api.delete(`/posts/${postId}`);
  return data.data;
}

export async function setPostReaction(postId, type) {
  const { data } = await api.put(`/posts/${postId}/reaction`, { type });
  return data.data;
}

export async function removePostReaction(postId) {
  const { data } = await api.delete(`/posts/${postId}/reaction`);
  return data.data;
}

export async function listComments(postId, { page = 1, pageSize = 50 } = {}) {
  const { data } = await api.get(`/posts/${postId}/comments`, {
    params: { page, pageSize },
  });
  return data.data;
}

export async function createComment(postId, { content, parentCommentId = null }) {
  const { data } = await api.post(`/posts/${postId}/comments`, {
    content,
    parentCommentId: parentCommentId || null,
  });
  return data.data;
}

export async function updateComment(commentId, { content }) {
  const { data } = await api.patch(`/comments/${commentId}`, { content });
  return data.data;
}

export async function deleteComment(commentId) {
  const { data } = await api.delete(`/comments/${commentId}`);
  return data.data;
}

export async function requestImageUploadUrl({ contentType, fileSize }) {
  const { data } = await api.post("/posts/upload-url", { contentType, fileSize });
  return data.data;
}

const IMAGE_UPLOAD_TIMEOUT_MS = 30_000;

export async function uploadPostImage(file, { timeoutMs = IMAGE_UPLOAD_TIMEOUT_MS } = {}) {
  const signed = await requestImageUploadUrl({
    contentType: file.type,
    fileSize: file.size,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetch(signed.uploadUrl, {
      method: signed.method || "PUT",
      headers: {
        "Content-Type": file.type,
        ...(signed.headers ?? {}),
      },
      body: file,
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === "AbortError" || err?.name === "TimeoutError") {
      throw new Error(uploadTimeout);
    }
    throw new Error("Tải hình ảnh lên kho lưu trữ thất bại");
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new Error("Tải hình ảnh lên kho lưu trữ thất bại");
  }

  return signed.publicUrl;
}

export async function listMoviesForTagging() {
  const { data } = await api.get("/movies", {
    params: { page: 1, pageSize: 50 },
    skipAuth: true,
  });
  return data?.data?.items ?? [];
}

export async function getMovieRating(movieId) {
  const { data } = await api.get(`/movies/${encodeURIComponent(movieId)}/rating`);
  return (
    data?.data ?? {
      movieId,
      averageRating: null,
      ratingCount: 0,
      viewerRating: null,
      canRate: false,
    }
  );
}

export async function rateMovie(movieId, rating) {
  const { data } = await api.put(`/movies/${encodeURIComponent(movieId)}/rating`, { rating });
  return data.data;
}
