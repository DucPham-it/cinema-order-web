BEGIN;

ALTER TABLE cinema_core.posts
  ADD COLUMN moderation_status text NOT NULL DEFAULT 'approved'
    CHECK (moderation_status IN ('approved', 'hidden')),
  ADD COLUMN moderation_reason text
    CHECK (moderation_reason IS NULL OR char_length(btrim(moderation_reason)) BETWEEN 1 AND 500),
  ADD COLUMN moderated_by uuid REFERENCES cinema_core.users(id),
  ADD COLUMN moderated_at timestamptz;

ALTER TABLE cinema_core.post_comments
  ADD COLUMN moderation_status text NOT NULL DEFAULT 'approved'
    CHECK (moderation_status IN ('approved', 'hidden')),
  ADD COLUMN moderation_reason text
    CHECK (moderation_reason IS NULL OR char_length(btrim(moderation_reason)) BETWEEN 1 AND 500),
  ADD COLUMN moderated_by uuid REFERENCES cinema_core.users(id),
  ADD COLUMN moderated_at timestamptz;

CREATE INDEX posts_visible_created_idx
  ON cinema_core.posts (created_at DESC, id DESC)
  WHERE deleted_at IS NULL AND moderation_status = 'approved';

CREATE INDEX posts_moderation_status_idx
  ON cinema_core.posts (moderation_status, created_at DESC, id DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX post_comments_visible_post_idx
  ON cinema_core.post_comments (post_id, created_at ASC, id ASC)
  WHERE deleted_at IS NULL AND moderation_status = 'approved';

CREATE INDEX post_comments_moderation_status_idx
  ON cinema_core.post_comments (moderation_status, created_at DESC, id DESC)
  WHERE deleted_at IS NULL;

COMMIT;
