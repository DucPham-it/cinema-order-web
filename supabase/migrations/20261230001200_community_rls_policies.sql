BEGIN;

ALTER TABLE cinema_core.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE cinema_core.post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE cinema_core.post_reactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS community_posts_core_access ON cinema_core.posts;
CREATE POLICY community_posts_core_access
  ON cinema_core.posts
  FOR ALL
  TO cinema_core_app
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS community_comments_core_access ON cinema_core.post_comments;
CREATE POLICY community_comments_core_access
  ON cinema_core.post_comments
  FOR ALL
  TO cinema_core_app
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS community_reactions_core_access ON cinema_core.post_reactions;
CREATE POLICY community_reactions_core_access
  ON cinema_core.post_reactions
  FOR ALL
  TO cinema_core_app
  USING (true)
  WITH CHECK (true);

COMMIT;
