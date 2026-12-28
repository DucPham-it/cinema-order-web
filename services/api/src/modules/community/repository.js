import { REACTION_TYPES } from "./schemas.js";

const SCHEMA = "cinema_core";

export function emptyReactionCounts() {
  return {
    like: 0,
    love: 0,
    haha: 0,
    wow: 0,
    sad: 0,
    angry: 0,
    dizzy: 0,
    total: 0,
  };
}

function toIso(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toAuthor(row) {
  return {
    id: row.author_id,
    fullName: row.author_full_name,
    role: row.author_role,
  };
}

function toMovie(row) {
  if (!row.movie_id) return null;
  return {
    id: row.movie_id,
    title: row.movie_title,
    slug: row.movie_slug,
    posterUrl: row.movie_poster_url ?? null,
  };
}

function toComment(row) {
  const isDeleted = Boolean(row.deleted_at);
  return {
    id: row.id,
    postId: row.post_id,
    parentCommentId: row.parent_comment_id ?? null,
    author: isDeleted ? null : toAuthor(row),
    content: isDeleted ? null : row.content,
    isDeleted,
    createdAt: toIso(row.created_at),
    updatedAt: isDeleted ? null : toIso(row.updated_at),
  };
}

export function createCommunityRepository(db) {
  function basePostsQuery() {
    return db
      .withSchema(SCHEMA)
      .from("posts as p")
      .join("users as u", "u.id", "p.author_id")
      .leftJoin("movies as m", "m.id", "p.movie_id")
      .whereNull("p.deleted_at")
      .select(
        "p.id",
        "p.author_id",
        "p.movie_id",
        "p.content",
        "p.image_url",
        "p.created_at",
        "p.updated_at",
        "u.full_name as author_full_name",
        "u.role as author_role",
        "m.title as movie_title",
        "m.slug as movie_slug",
        "m.poster_url as movie_poster_url",
      );
  }

  async function getReactionCountsByPostIds(postIds) {
    const countsByPost = new Map();
    for (const id of postIds) {
      countsByPost.set(id, emptyReactionCounts());
    }
    if (!postIds.length) return countsByPost;

    const rows = await db
      .withSchema(SCHEMA)
      .from("post_reactions")
      .whereIn("post_id", postIds)
      .groupBy("post_id", "type")
      .select("post_id", "type")
      .count("* as count");

    for (const row of rows) {
      const entry = countsByPost.get(row.post_id);
      if (!entry || !REACTION_TYPES.includes(row.type)) continue;
      const value = Number(row.count);
      entry[row.type] = value;
      entry.total += value;
    }

    return countsByPost;
  }

  async function hydratePosts(rows, viewerUserId = null) {
    if (!rows.length) return [];
    const postIds = rows.map((row) => row.id);

    const [countsByPost, commentRows, viewerRows] = await Promise.all([
      getReactionCountsByPostIds(postIds),
      db
        .withSchema(SCHEMA)
        .from("post_comments")
        .whereNull("deleted_at")
        .whereIn("post_id", postIds)
        .groupBy("post_id")
        .select("post_id")
        .count("* as count"),
      viewerUserId
        ? db
            .withSchema(SCHEMA)
            .from("post_reactions")
            .where({ user_id: viewerUserId })
            .whereIn("post_id", postIds)
            .select("post_id", "type")
        : Promise.resolve([]),
    ]);

    const commentsByPost = new Map(
      commentRows.map((row) => [row.post_id, Number(row.count)]),
    );
    const viewerByPost = new Map(
      viewerRows.map((row) => [row.post_id, row.type]),
    );

    return rows.map((row) => ({
      id: row.id,
      author: toAuthor(row),
      movie: toMovie(row),
      content: row.content,
      imageUrl: row.image_url ?? null,
      reactionCounts: countsByPost.get(row.id) ?? emptyReactionCounts(),
      viewerReaction: viewerUserId ? (viewerByPost.get(row.id) ?? null) : null,
      commentCount: commentsByPost.get(row.id) ?? 0,
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
    }));
  }

  return {
    async listPosts({ page, pageSize, movieId, authorId, viewerUserId }) {
      const countQuery = db
        .withSchema(SCHEMA)
        .from("posts")
        .whereNull("deleted_at");

      const dataQuery = basePostsQuery();

      if (movieId) {
        countQuery.where("movie_id", movieId);
        dataQuery.where("p.movie_id", movieId);
      }
      if (authorId) {
        countQuery.where("author_id", authorId);
        dataQuery.where("p.author_id", authorId);
      }

      const [countRow, rows] = await Promise.all([
        countQuery.count("* as total").first(),
        dataQuery
          .orderBy([
            { column: "p.created_at", order: "desc" },
            { column: "p.id", order: "desc" },
          ])
          .limit(pageSize)
          .offset((page - 1) * pageSize),
      ]);

      const total = Number(countRow?.total ?? 0);
      const items = await hydratePosts(rows, viewerUserId);

      return {
        items,
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    },

    async findPostById(postId, viewerUserId = null) {
      const row = await basePostsQuery().where("p.id", postId).first();
      if (!row) return null;
      const [post] = await hydratePosts([row], viewerUserId);
      return post;
    },

    async findActivePostMeta(postId) {
      const row = await db
        .withSchema(SCHEMA)
        .from("posts")
        .where({ id: postId })
        .whereNull("deleted_at")
        .first("id", "author_id");
      if (!row) return null;
      return { id: row.id, authorId: row.author_id };
    },

    async movieExists(movieId) {
      const row = await db
        .withSchema(SCHEMA)
        .from("movies")
        .where({ id: movieId })
        .first("id");
      return Boolean(row);
    },

    async createPost({ authorId, content, movieId = null, imageUrl = null }) {
      const [inserted] = await db
        .withSchema(SCHEMA)
        .from("posts")
        .insert({
          author_id: authorId,
          movie_id: movieId ?? null,
          content,
          image_url: imageUrl ?? null,
        })
        .returning("id");

      return this.findPostById(inserted.id, authorId);
    },

    async updatePost(postId, patch, viewerUserId) {
      const updates = { updated_at: db.fn.now() };
      if (patch.content !== undefined) updates.content = patch.content;
      if (patch.movieId !== undefined) updates.movie_id = patch.movieId;
      if (patch.imageUrl !== undefined) updates.image_url = patch.imageUrl;

      const updated = await db
        .withSchema(SCHEMA)
        .from("posts")
        .where({ id: postId })
        .whereNull("deleted_at")
        .update(updates);

      if (!updated) return null;
      return this.findPostById(postId, viewerUserId);
    },

    async softDeletePost(postId) {
      const updated = await db
        .withSchema(SCHEMA)
        .from("posts")
        .where({ id: postId })
        .whereNull("deleted_at")
        .update({ deleted_at: db.fn.now() });

      return updated > 0;
    },

    async upsertReaction({ postId, userId, type }) {
      await db
        .withSchema(SCHEMA)
        .from("post_reactions")
        .insert({
          post_id: postId,
          user_id: userId,
          type,
          updated_at: db.fn.now(),
        })
        .onConflict(["post_id", "user_id"])
        .merge({
          type,
          updated_at: db.fn.now(),
        });

      const countsByPost = await getReactionCountsByPostIds([postId]);
      return countsByPost.get(postId) ?? emptyReactionCounts();
    },

    async deleteReaction({ postId, userId }) {
      await db
        .withSchema(SCHEMA)
        .from("post_reactions")
        .where({ post_id: postId, user_id: userId })
        .del();

      const countsByPost = await getReactionCountsByPostIds([postId]);
      return countsByPost.get(postId) ?? emptyReactionCounts();
    },

    async listComments(postId, { page, pageSize }) {
      const visibleRootFilter = function () {
        this.whereNull("c.deleted_at").orWhereExists(function () {
          this.select(1)
            .from(`${SCHEMA}.post_comments as r`)
            .whereRaw("r.parent_comment_id = c.id")
            .whereNull("r.deleted_at");
        });
      };

      const [countRow, rootRows] = await Promise.all([
        db
          .withSchema(SCHEMA)
          .from("post_comments as c")
          .where("c.post_id", postId)
          .whereNull("c.parent_comment_id")
          .where(visibleRootFilter)
          .count("* as total")
          .first(),
        db
          .withSchema(SCHEMA)
          .from("post_comments as c")
          .join("users as u", "u.id", "c.author_id")
          .where("c.post_id", postId)
          .whereNull("c.parent_comment_id")
          .where(visibleRootFilter)
          .select(
            "c.id",
            "c.post_id",
            "c.parent_comment_id",
            "c.author_id",
            "c.content",
            "c.created_at",
            "c.updated_at",
            "c.deleted_at",
            "u.full_name as author_full_name",
            "u.role as author_role",
          )
          .orderBy([
            { column: "c.created_at", order: "asc" },
            { column: "c.id", order: "asc" },
          ])
          .limit(pageSize)
          .offset((page - 1) * pageSize),
      ]);

      const rootIds = rootRows.map((row) => row.id);
      const replyRows = rootIds.length
        ? await db
            .withSchema(SCHEMA)
            .from("post_comments as c")
            .join("users as u", "u.id", "c.author_id")
            .where("c.post_id", postId)
            .whereIn("c.parent_comment_id", rootIds)
            .whereNull("c.deleted_at")
            .select(
              "c.id",
              "c.post_id",
              "c.parent_comment_id",
              "c.author_id",
              "c.content",
              "c.created_at",
              "c.updated_at",
              "c.deleted_at",
              "u.full_name as author_full_name",
              "u.role as author_role",
            )
            .orderBy([
              { column: "c.created_at", order: "asc" },
              { column: "c.id", order: "asc" },
            ])
        : [];

      const total = Number(countRow?.total ?? 0);
      return {
        items: [...rootRows.map(toComment), ...replyRows.map(toComment)],
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    },

    async findCommentMeta(commentId) {
      const row = await db
        .withSchema(SCHEMA)
        .from("post_comments")
        .where({ id: commentId })
        .whereNull("deleted_at")
        .first("id", "post_id", "author_id", "parent_comment_id");
      if (!row) return null;
      return {
        id: row.id,
        postId: row.post_id,
        authorId: row.author_id,
        parentCommentId: row.parent_comment_id ?? null,
      };
    },

    async findCommentById(commentId) {
      const row = await db
        .withSchema(SCHEMA)
        .from("post_comments as c")
        .join("users as u", "u.id", "c.author_id")
        .where("c.id", commentId)
        .whereNull("c.deleted_at")
        .first(
          "c.id",
          "c.post_id",
          "c.parent_comment_id",
          "c.author_id",
          "c.content",
          "c.created_at",
          "c.updated_at",
          "u.full_name as author_full_name",
          "u.role as author_role",
        );
      return row ? toComment(row) : null;
    },

    async createComment({ postId, authorId, parentCommentId = null, content }) {
      return db.transaction(async (trx) => {
        // Serialize with soft deletion while allowing concurrent replies.
        const post = await trx.withSchema(SCHEMA).from("posts")
          .where({ id: postId }).whereNull("deleted_at").forShare().first("id");
        if (!post) return null;
        if (parentCommentId) {
          const parent = await trx.withSchema(SCHEMA).from("post_comments")
            .where({ id: parentCommentId, post_id: postId })
            .whereNull("parent_comment_id").whereNull("deleted_at").forShare().first("id");
          if (!parent) return null;
        }
        const [inserted] = await trx.withSchema(SCHEMA).from("post_comments")
          .insert({ post_id: postId, author_id: authorId, parent_comment_id: parentCommentId, content })
          .returning("id");
        return createCommunityRepository(trx).findCommentById(inserted.id);
      });
    },

    async updateComment(commentId, content) {
      const updated = await db
        .withSchema(SCHEMA)
        .from("post_comments")
        .where({ id: commentId })
        .whereNull("deleted_at")
        .update({ content, updated_at: db.fn.now() });

      if (!updated) return null;
      return this.findCommentById(commentId);
    },

    async softDeleteComment(commentId) {
      const updated = await db
        .withSchema(SCHEMA)
        .from("post_comments")
        .where({ id: commentId })
        .whereNull("deleted_at")
        .update({ deleted_at: db.fn.now() });

      return updated > 0;
    },

    async hasUserWatchedMovie(userId, movieId) {
      const row = await db
        .withSchema(SCHEMA)
        .from("bookings as b")
        .join("showtimes as s", "s.id", "b.showtime_id")
        .where({
          "b.user_id": userId,
          "b.status": "confirmed",
          "s.movie_id": movieId,
        })
        .whereNot("s.status", "cancelled")
        .where(function () {
          this.where("s.ends_at", "<=", db.fn.now()).orWhere("s.status", "completed");
        })
        .first("b.id");
      return Boolean(row);
    },

    async getMovieRatingSummary(movieId, viewerUserId = null) {
      const [stats, viewerRow, canRate] = await Promise.all([
        db
          .withSchema(SCHEMA)
          .from("movie_ratings")
          .where({ movie_id: movieId })
          .select(
            db.raw("count(*)::int as rating_count"),
            db.raw("round(avg(rating)::numeric, 1) as average_rating"),
          )
          .first(),
        viewerUserId
          ? db
              .withSchema(SCHEMA)
              .from("movie_ratings")
              .where({ movie_id: movieId, user_id: viewerUserId })
              .first("rating")
          : Promise.resolve(null),
        viewerUserId
          ? this.hasUserWatchedMovie(viewerUserId, movieId)
          : Promise.resolve(false),
      ]);

      const ratingCount = Number(stats?.rating_count ?? 0);
      return {
        movieId,
        averageRating: ratingCount > 0 ? Number(stats.average_rating) : null,
        ratingCount,
        viewerRating: viewerRow ? Number(viewerRow.rating) : null,
        canRate: Boolean(canRate),
      };
    },

    async upsertMovieRating({ movieId, userId, rating }) {
      await db
        .withSchema(SCHEMA)
        .from("movie_ratings")
        .insert({
          movie_id: movieId,
          user_id: userId,
          rating,
          updated_at: db.fn.now(),
        })
        .onConflict(["movie_id", "user_id"])
        .merge({
          rating,
          updated_at: db.fn.now(),
        });

      return this.getMovieRatingSummary(movieId, userId);
    },
  };
}
