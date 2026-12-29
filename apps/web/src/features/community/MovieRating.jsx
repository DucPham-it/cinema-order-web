import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { useSession } from "../../app/providers.jsx";
import { useLanguage } from "../../lib/i18n.js";
import { communityMessage, getMovieRating, rateMovie } from "./community-api.js";
import "./community.css";

const STARS = [1, 2, 3, 4, 5];

function StarSvg({ fill = "empty", size = 18 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`movie-rating-star-svg is-${fill}`}
    >
      <path d="M12 2.5l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.4l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.5z" />
    </svg>
  );
}

export function useMovieRating(movieId) {
  const { user, ready } = useSession();
  return useQuery({
    queryKey: ["community", "rating", movieId, user?.id ?? null],
    queryFn: () => getMovieRating(movieId),
    enabled: Boolean(movieId) && ready,
  });
}

export function MovieRatingSummary({ movieId }) {
  const { t } = useLanguage();
  const ratingQuery = useMovieRating(movieId);
  const data = ratingQuery.data;
  const average = data?.averageRating ?? null;
  const count = data?.ratingCount ?? 0;
  const rounded = average != null ? Math.round(average) : 0;

  return (
    <section className="movie-rating-summary" aria-label={t("Đánh giá")}>
      <h2>{t("Đánh giá")}</h2>
      {ratingQuery.isLoading ? (
        <p className="movie-rating-meta" role="status">
          {t("Đang tải đánh giá…")}
        </p>
      ) : ratingQuery.isError ? (
        <div className="movie-rating-error-row" role="alert">
          <span className="community-error">
            {t("Chưa tải được đánh giá. Vui lòng thử lại.")}
          </span>
          <button
            type="button"
            className="community-btn-ghost"
            disabled={ratingQuery.isFetching}
            onClick={() => ratingQuery.refetch()}
          >
            {t("Thử lại")}
          </button>
        </div>
      ) : (
        <div className="movie-rating-summary-row">
          <span
            className="movie-rating-stars-static"
            aria-label={
              average != null
                ? t("{average} trên 5 sao", { average: average.toFixed(1) })
                : t("Chưa có đánh giá")
            }
          >
            {STARS.map((star) => (
              <StarSvg key={star} fill={star <= rounded ? "full" : "empty"} size={20} />
            ))}
          </span>
          <strong className="movie-rating-score">
            {average != null ? `${average.toFixed(1)} / 5` : t("Chưa có đánh giá")}
          </strong>
          <span className="movie-rating-count">
            ({t(count === 1 ? "1 lượt đánh giá" : "{count} lượt đánh giá", { count })})
          </span>
        </div>
      )}
    </section>
  );
}

export function MovieRatingInput({ movieId }) {
  const { t } = useLanguage();
  const { user, ready } = useSession();
  const queryClient = useQueryClient();
  const [hoverStar, setHoverStar] = useState(0);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const ratingQuery = useMovieRating(movieId);
  const data = ratingQuery.data;
  const viewerRating = data?.viewerRating ?? null;
  const canRate = Boolean(user && !ratingQuery.isError && data?.canRate);

  const rateMutation = useMutation({
    mutationFn: (stars) => rateMovie(movieId, stars),
    onSuccess: (updated) => {
      setErrorMessage("");
      setStatusMessage(t("Đã lưu đánh giá {rating}/5 sao.", { rating: updated.viewerRating }));
      queryClient.setQueryData(["community", "rating", movieId, user?.id ?? null], updated);
      queryClient.invalidateQueries({ queryKey: ["community", "rating", movieId] });
    },
    onError: (err) => {
      setStatusMessage("");
      setErrorMessage(
        communityMessage(err, "Không thể gửi đánh giá. Vui lòng thử lại."),
      );
    },
  });

  const activeStars = hoverStar || viewerRating || 0;

  return (
    <div className="movie-rating-box" aria-label={t("Đánh giá phim của bạn")}>
      <div className="movie-rating-box-head">
        <strong>{t("Đánh giá phim này")}</strong>
        {viewerRating != null && (
          <span className="movie-rating-your-score">
            {t("Đánh giá của bạn: {rating}/5 sao", { rating: viewerRating })}
          </span>
        )}
      </div>

      <div
        className="movie-rating-picker"
        role="group"
        aria-label={t("Chọn số sao đánh giá")}
        onMouseLeave={() => setHoverStar(0)}
      >
        {STARS.map((star) => {
          const filled = star <= activeStars;
          return (
            <button
              key={star}
              type="button"
              className={`movie-rating-star-btn${filled ? " is-filled" : ""}`}
              disabled={!canRate || rateMutation.isPending}
              aria-label={t("Đánh giá {count} sao", { count: star })}
              aria-pressed={viewerRating === star}
              onMouseEnter={() => {
                if (canRate) setHoverStar(star);
              }}
              onFocus={() => {
                if (canRate) setHoverStar(star);
              }}
              onBlur={() => setHoverStar(0)}
              onClick={() => rateMutation.mutate(star)}
            >
              <StarSvg fill={filled ? "full" : "empty"} size={24} />
            </button>
          );
        })}
      </div>

      {ratingQuery.isError ? (
        <div className="movie-rating-error-row" role="alert">
          <span className="community-error">
            {t("Chưa tải được đánh giá. Vui lòng thử lại.")}
          </span>
          <button
            type="button"
            className="community-btn-ghost"
            disabled={ratingQuery.isFetching}
            onClick={() => ratingQuery.refetch()}
          >
            {t("Thử lại")}
          </button>
        </div>
      ) : ready && !user ? (
        <p className="movie-rating-hint">
          <Link to="/login">{t("Đăng nhập")}</Link>
          {t(" để đánh giá phim sau khi xem.")}
        </p>
      ) : ready && user && !ratingQuery.isLoading && !canRate ? (
        <p className="movie-rating-hint">
          {t("Bạn chỉ có thể đánh giá sau khi đã xem phim này (đã qua giờ chiếu).")}
        </p>
      ) : canRate ? (
        <p className="movie-rating-hint">
          {t("Chọn từ 1 đến 5 sao để đánh giá bộ phim này.")}
        </p>
      ) : null}

      {statusMessage && (
        <p className="movie-rating-status" role="status">
          {statusMessage}
        </p>
      )}
      {errorMessage && (
        <p className="community-error" role="alert">
          {t(errorMessage)}
        </p>
      )}
    </div>
  );
}
