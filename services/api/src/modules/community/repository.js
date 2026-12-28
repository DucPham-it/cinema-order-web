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
  const isUnavailable = Boolean(row.deleted_at) || (row.moderation_status && row.moderation_status !== "approved");
  return {
    id: row.id,
    postId: row.post_id,
    parentCommentId: row.parent_comment_id ?? null,
    author: isUnavailable ? null : toAuthor(row),
    content: isUnavailable ? null : row.content,
    isDeleted: isUnavailable,
    createdAt: toIso(row.created_at),
    updatedAt: isUnavailable ? null : toIso(row.updated_at),
  };
}

function toAdminModerationItem(row) {
  return {
    id: row.id,
    kind: row.kind,
    postId: row.post_id,
    parentCommentId: row.parent_comment_id ?? null,
    author: {
      id: row.author_id,
      fullName: row.author_full_name,
      email: row.author_email,
      role: row.author_role,
    },
    movie: toMovie(row),
    content: row.content,
    imageUrl: row.image_url ?? null,
    moderationStatus: row.moderation_status ?? "approved",
    moderationReason: row.moderation_reason ?? null,
    moderatedBy: row.moderated_by
      ? { id: row.moderated_by, fullName: row.moderator_full_name ?? "Quản trị viên" }
      : null,
    moderatedAt: toIso(row.moderated_at),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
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
      .where("p.moderation_status", "approved")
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
        .where("moderation_status", "approved")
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
        .whereNull("deleted_at")
        .where("moderation_status", "approved");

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

    async findActivePostMeta(postId, { includeHidden = false } = {}) {
      const query = db
        .withSchema(SCHEMA)
        .from("posts")
        .where({ id: postId })
        .whereNull("deleted_at");
      if (!includeHidden) {
        query.where("moderation_status", "approved");
      }
      const row = await query.first("id", "author_id", "moderation_status");
      if (!row) return null;
      return {
        id: row.id,
        authorId: row.author_id,
        moderationStatus: row.moderation_status ?? "approved",
      };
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
        .where("moderation_status", "approved")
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
        this.where(function () {
          this.whereNull("c.deleted_at").andWhere("c.moderation_status", "approved");
        }).orWhereExists(function () {
          this.select(1)
            .from(`${SCHEMA}.post_comments as r`)
            .whereRaw("r.parent_comment_id = c.id")
            .whereNull("r.deleted_at")
            .where("r.moderation_status", "approved");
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
            "c.moderation_status",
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
            .where("c.moderation_status", "approved")
            .select(
              "c.id",
              "c.post_id",
              "c.parent_comment_id",
              "c.author_id",
              "c.content",
              "c.moderation_status",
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

    async findCommentMeta(commentId, { includeHidden = false } = {}) {
      const query = db
        .withSchema(SCHEMA)
        .from("post_comments")
        .where({ id: commentId })
        .whereNull("deleted_at");
      if (!includeHidden) {
        query.where("moderation_status", "approved");
      }
      const row = await query.first(
        "id",
        "post_id",
        "author_id",
        "parent_comment_id",
        "moderation_status",
      );
      if (!row) return null;
      return {
        id: row.id,
        postId: row.post_id,
        authorId: row.author_id,
        parentCommentId: row.parent_comment_id ?? null,
        moderationStatus: row.moderation_status ?? "approved",
      };
    },

    async findCommentById(commentId) {
      const row = await db
        .withSchema(SCHEMA)
        .from("post_comments as c")
        .join("users as u", "u.id", "c.author_id")
        .where("c.id", commentId)
        .whereNull("c.deleted_at")
        .where("c.moderation_status", "approved")
        .first(
          "c.id",
          "c.post_id",
          "c.parent_comment_id",
          "c.author_id",
          "c.content",
          "c.moderation_status",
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
          .where({ id: postId, moderation_status: "approved" }).whereNull("deleted_at").forShare().first("id");
        if (!post) return null;
        if (parentCommentId) {
          const parent = await trx.withSchema(SCHEMA).from("post_comments")
            .where({ id: parentCommentId, post_id: postId, moderation_status: "approved" })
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
        .where("moderation_status", "approved")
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

    async findAdminPostById(postId) {
      const row = await db
        .withSchema(SCHEMA)
        .from("posts as p")
        .join("users as u", "u.id", "p.author_id")
        .leftJoin("movies as m", "m.id", "p.movie_id")
        .leftJoin("users as mod_u", "mod_u.id", "p.moderated_by")
        .where("p.id", postId)
        .whereNull("p.deleted_at")
        .first(
          "p.id",
          db.raw("'post'::text as kind"),
          "p.id as post_id",
          db.raw("NULL::uuid as parent_comment_id"),
          "p.author_id",
          "u.full_name as author_full_name",
          "u.email as author_email",
          "u.role as author_role",
          "p.movie_id",
          "m.title as movie_title",
          "m.slug as movie_slug",
          "m.poster_url as movie_poster_url",
          "p.content",
          "p.image_url",
          "p.moderation_status",
          "p.moderation_reason",
          "p.moderated_by",
          "mod_u.full_name as moderator_full_name",
          "p.moderated_at",
          "p.created_at",
          "p.updated_at",
        );
      return row ? toAdminModerationItem(row) : null;
    },

    async findAdminCommentById(commentId) {
      const row = await db
        .withSchema(SCHEMA)
        .from("post_comments as c")
        .join("posts as p", function () {
          this.on("p.id", "=", "c.post_id").andOnNull("p.deleted_at");
        })
        .join("users as u", "u.id", "c.author_id")
        .leftJoin("movies as m", "m.id", "p.movie_id")
        .leftJoin("users as mod_u", "mod_u.id", "c.moderated_by")
        .where("c.id", commentId)
        .whereNull("c.deleted_at")
        .first(
          "c.id",
          db.raw("'reply'::text as kind"),
          "c.post_id",
          "c.parent_comment_id",
          "c.author_id",
          "u.full_name as author_full_name",
          "u.email as author_email",
          "u.role as author_role",
          "p.movie_id",
          "m.title as movie_title",
          "m.slug as movie_slug",
          "m.poster_url as movie_poster_url",
          "c.content",
          db.raw("NULL::text as image_url"),
          "c.moderation_status",
          "c.moderation_reason",
          "c.moderated_by",
          "mod_u.full_name as moderator_full_name",
          "c.moderated_at",
          "c.created_at",
          "c.updated_at",
        );
      return row ? toAdminModerationItem(row) : null;
    },

    async listAdminComments({ page, pageSize, type = "all", status = "all", movieId, search }) {
      const postsSelect = db
        .withSchema(SCHEMA)
        .from("posts as p")
        .join("users as u", "u.id", "p.author_id")
        .leftJoin("movies as m", "m.id", "p.movie_id")
        .leftJoin("users as mod_u", "mod_u.id", "p.moderated_by")
        .whereNull("p.deleted_at")
        .select(
          "p.id",
          db.raw("'post'::text as kind"),
          "p.id as post_id",
          db.raw("NULL::uuid as parent_comment_id"),
          "p.author_id",
          "u.full_name as author_full_name",
          "u.email as author_email",
          "u.role as author_role",
          "p.movie_id",
          "m.title as movie_title",
          "m.slug as movie_slug",
          "m.poster_url as movie_poster_url",
          "p.content",
          "p.image_url",
          "p.moderation_status",
          "p.moderation_reason",
          "p.moderated_by",
          "mod_u.full_name as moderator_full_name",
          "p.moderated_at",
          "p.created_at",
          "p.updated_at",
        );

      const repliesSelect = db
        .withSchema(SCHEMA)
        .from("post_comments as c")
        .join("posts as p", function () {
          this.on("p.id", "=", "c.post_id").andOnNull("p.deleted_at");
        })
        .join("users as u", "u.id", "c.author_id")
        .leftJoin("movies as m", "m.id", "p.movie_id")
        .leftJoin("users as mod_u", "mod_u.id", "c.moderated_by")
        .whereNull("c.deleted_at")
        .select(
          "c.id",
          db.raw("'reply'::text as kind"),
          "c.post_id",
          "c.parent_comment_id",
          "c.author_id",
          "u.full_name as author_full_name",
          "u.email as author_email",
          "u.role as author_role",
          "p.movie_id",
          "m.title as movie_title",
          "m.slug as movie_slug",
          "m.poster_url as movie_poster_url",
          "c.content",
          db.raw("NULL::text as image_url"),
          "c.moderation_status",
          "c.moderation_reason",
          "c.moderated_by",
          "mod_u.full_name as moderator_full_name",
          "c.moderated_at",
          "c.created_at",
          "c.updated_at",
        );

      const baseUnion =
        type === "post"
          ? postsSelect
          : type === "reply"
            ? repliesSelect
            : postsSelect.unionAll([repliesSelect]);

      const applyScopeFilters = (qb) => {
        if (movieId) {
          qb.where("movie_id", movieId);
        }
        if (search) {
          const escaped = search.replace(/[\\%_]/g, "\\$&");
          const pattern = `%${escaped}%`;
          qb.where(function () {
            this.whereRaw("content ILIKE ? ESCAPE '\\'", [pattern])
              .orWhereRaw("author_full_name ILIKE ? ESCAPE '\\'", [pattern])
              .orWhereRaw("author_email ILIKE ? ESCAPE '\\'", [pattern]);
          });
        }
      };

      const countsQuery = db
        .with("moderation_items", baseUnion)
        .from("moderation_items")
        .modify(applyScopeFilters)
        .select(
          db.raw("count(*)::int as total"),
          db.raw("count(*) filter (where moderation_status = 'approved')::int as approved"),
          db.raw("count(*) filter (where moderation_status = 'hidden')::int as hidden"),
        )
        .first();

      const dataQuery = db
        .with("moderation_items", baseUnion)
        .from("moderation_items")
        .modify(applyScopeFilters)
        .modify((qb) => {
          if (status !== "all") {
            qb.where("moderation_status", status);
          }
        })
        .orderBy([
          { column: "created_at", order: "desc" },
          { column: "id", order: "desc" },
        ])
        .limit(pageSize)
        .offset((page - 1) * pageSize);

      const [countsRow, rows] = await Promise.all([countsQuery, dataQuery]);
      const counts = {
        total: Number(countsRow?.total ?? 0),
        approved: Number(countsRow?.approved ?? 0),
        hidden: Number(countsRow?.hidden ?? 0),
      };
      const total =
        status === "approved"
          ? counts.approved
          : status === "hidden"
            ? counts.hidden
            : counts.total;

      return {
        items: rows.map(toAdminModerationItem),
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.ceil(total / pageSize),
        },
        counts,
      };
    },

    async moderatePost(postId, { status, reason = null, moderatorId }) {
      const updated = await db
        .withSchema(SCHEMA)
        .from("posts")
        .where({ id: postId })
        .whereNull("deleted_at")
        .update({
          moderation_status: status,
          moderation_reason: status === "hidden" ? (reason ?? null) : null,
          moderated_by: moderatorId,
          moderated_at: db.fn.now(),
        });
      if (!updated) return null;
      return this.findAdminPostById(postId);
    },

    async moderateComment(commentId, { status, reason = null, moderatorId }) {
      const updated = await db
        .withSchema(SCHEMA)
        .from("post_comments")
        .where({ id: commentId })
        .whereNull("deleted_at")
        .update({
          moderation_status: status,
          moderation_reason: status === "hidden" ? (reason ?? null) : null,
          moderated_by: moderatorId,
          moderated_at: db.fn.now(),
        });
      if (!updated) return null;
      return this.findAdminCommentById(commentId);
    },

    async bulkDeleteComments(input) {
      return db.transaction(async (trx) => {
        let deletedReplies = 0;
        let deletedPosts = 0;

        if (input.mode === "selected") {
          const postIds = [...new Set(input.items.filter((i) => i.kind === "post").map((i) => i.id))];
          const replyIds = [...new Set(input.items.filter((i) => i.kind === "reply").map((i) => i.id))];

          if (replyIds.length) {
            deletedReplies = await trx
              .withSchema(SCHEMA)
              .from("post_comments")
              .whereIn("id", replyIds)
              .whereNull("deleted_at")
              .whereIn("post_id", function () {
                this.select("id").from(`${SCHEMA}.posts`).whereNull("deleted_at");
              })
              .update({ deleted_at: trx.fn.now() });
          }

          if (postIds.length) {
            deletedPosts = await trx
              .withSchema(SCHEMA)
              .from("posts")
              .whereIn("id", postIds)
              .whereNull("deleted_at")
              .update({ deleted_at: trx.fn.now() });
          }
        } else {
          const { type = "all", status = "all", movieId, search } = input;
          const pattern = search ? `%${search.replace(/[\\%_]/g, "\\$&")}%` : null;

          const applyCommonFilters = (qb) => {
            if (status !== "all") {
              qb.where("moderation_status", status);
            }
            if (pattern) {
              qb.where(function () {
                this.whereRaw("content ILIKE ? ESCAPE '\\'", [pattern]).orWhereIn(
                  "author_id",
                  function () {
                    this.select("id")
                      .from(`${SCHEMA}.users`)
                      .whereRaw("full_name ILIKE ? ESCAPE '\\'", [pattern])
                      .orWhereRaw("email ILIKE ? ESCAPE '\\'", [pattern]);
                  },
                );
              });
            }
          };

          // Delete replies before posts so active parent posts are still visible to the filter subquery.
          if (type === "all" || type === "reply") {
            deletedReplies = await trx
              .withSchema(SCHEMA)
              .from("post_comments")
              .whereNull("deleted_at")
              .whereIn("post_id", function () {
                this.select("id").from(`${SCHEMA}.posts`).whereNull("deleted_at");
                if (movieId) this.where("movie_id", movieId);
              })
              .modify(applyCommonFilters)
              .update({ deleted_at: trx.fn.now() });
          }

          if (type === "all" || type === "post") {
            deletedPosts = await trx
              .withSchema(SCHEMA)
              .from("posts")
              .whereNull("deleted_at")
              .modify((qb) => {
                if (movieId) qb.where("movie_id", movieId);
              })
              .modify(applyCommonFilters)
              .update({ deleted_at: trx.fn.now() });
          }
        }

        const safePosts = Number(deletedPosts ?? 0);
        const safeReplies = Number(deletedReplies ?? 0);
        return {
          deletedPosts: safePosts,
          deletedReplies: safeReplies,
          totalDeleted: safePosts + safeReplies,
        };
      });
    },

    async bulkModerateComments(input, moderatorId) {
      return db.transaction(async (trx) => {
        const { targetStatus, reason = null } = input;
        const updates = {
          moderation_status: targetStatus,
          moderation_reason: targetStatus === "hidden" ? (reason ?? null) : null,
          moderated_by: moderatorId,
          moderated_at: trx.fn.now(),
        };

        let updatedReplies = 0;
        let updatedPosts = 0;

        if (input.mode === "selected") {
          const postIds = [...new Set(input.items.filter((i) => i.kind === "post").map((i) => i.id))];
          const replyIds = [...new Set(input.items.filter((i) => i.kind === "reply").map((i) => i.id))];

          if (replyIds.length) {
            updatedReplies = await trx
              .withSchema(SCHEMA)
              .from("post_comments")
              .whereIn("id", replyIds)
              .whereNull("deleted_at")
              .where("moderation_status", "<>", targetStatus)
              .whereIn("post_id", function () {
                this.select("id").from(`${SCHEMA}.posts`).whereNull("deleted_at");
              })
              .update(updates);
          }

          if (postIds.length) {
            updatedPosts = await trx
              .withSchema(SCHEMA)
              .from("posts")
              .whereIn("id", postIds)
              .whereNull("deleted_at")
              .where("moderation_status", "<>", targetStatus)
              .update(updates);
          }
        } else {
          const { type = "all", status = "all", movieId, search } = input;
          const pattern = search ? `%${search.replace(/[\\%_]/g, "\\$&")}%` : null;

          const applyCommonFilters = (qb) => {
            if (status !== "all") {
              qb.where("moderation_status", status);
            }
            if (pattern) {
              qb.where(function () {
                this.whereRaw("content ILIKE ? ESCAPE '\\'", [pattern]).orWhereIn(
                  "author_id",
                  function () {
                    this.select("id")
                      .from(`${SCHEMA}.users`)
                      .whereRaw("full_name ILIKE ? ESCAPE '\\'", [pattern])
                      .orWhereRaw("email ILIKE ? ESCAPE '\\'", [pattern]);
                  },
                );
              });
            }
          };

          if (type === "all" || type === "reply") {
            updatedReplies = await trx
              .withSchema(SCHEMA)
              .from("post_comments")
              .whereNull("deleted_at")
              .where("moderation_status", "<>", targetStatus)
              .whereIn("post_id", function () {
                this.select("id").from(`${SCHEMA}.posts`).whereNull("deleted_at");
                if (movieId) this.where("movie_id", movieId);
              })
              .modify(applyCommonFilters)
              .update(updates);
          }

          if (type === "all" || type === "post") {
            updatedPosts = await trx
              .withSchema(SCHEMA)
              .from("posts")
              .whereNull("deleted_at")
              .where("moderation_status", "<>", targetStatus)
              .modify((qb) => {
                if (movieId) qb.where("movie_id", movieId);
              })
              .modify(applyCommonFilters)
              .update(updates);
          }
        }

        const safePosts = Number(updatedPosts ?? 0);
        const safeReplies = Number(updatedReplies ?? 0);
        return {
          updatedPosts: safePosts,
          updatedReplies: safeReplies,
          totalUpdated: safePosts + safeReplies,
        };
      });
    },
  };
}
