BEGIN;

CREATE TABLE cinema_core.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES cinema_core.users(id),
  movie_id uuid REFERENCES cinema_core.movies(id),
  content text NOT NULL
    CHECK (char_length(btrim(content)) BETWEEN 1 AND 5000),
  image_url text
    CHECK (image_url IS NULL OR image_url ~ '^https?://'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

CREATE INDEX posts_active_created_idx
  ON cinema_core.posts (created_at DESC, id DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX posts_active_movie_idx
  ON cinema_core.posts (movie_id, created_at DESC)
  WHERE deleted_at IS NULL AND movie_id IS NOT NULL;

CREATE INDEX posts_active_author_idx
  ON cinema_core.posts (author_id, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE TABLE cinema_core.post_reactions (
  post_id uuid NOT NULL REFERENCES cinema_core.posts(id),
  user_id uuid NOT NULL REFERENCES cinema_core.users(id),
  type text NOT NULL
    CHECK (type IN ('like', 'love', 'haha', 'wow', 'sad', 'angry', 'dizzy')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE INDEX post_reactions_post_type_idx
  ON cinema_core.post_reactions (post_id, type);

CREATE TABLE cinema_core.post_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES cinema_core.posts(id),
  author_id uuid NOT NULL REFERENCES cinema_core.users(id),
  parent_comment_id uuid REFERENCES cinema_core.post_comments(id),
  content text NOT NULL
    CHECK (char_length(btrim(content)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz,
  deleted_at timestamptz,
  CHECK (parent_comment_id IS NULL OR parent_comment_id <> id)
);

CREATE INDEX post_comments_active_post_idx
  ON cinema_core.post_comments (post_id, created_at ASC, id ASC)
  WHERE deleted_at IS NULL;

CREATE INDEX post_comments_active_parent_idx
  ON cinema_core.post_comments (parent_comment_id, created_at ASC)
  WHERE deleted_at IS NULL AND parent_comment_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON cinema_core.posts, cinema_core.post_reactions, cinema_core.post_comments
  TO cinema_core_app;

COMMIT;
