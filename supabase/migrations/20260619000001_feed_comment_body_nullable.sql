-- ============================================================================
-- Feed Q&A — allow media-only comments
-- ============================================================================
-- create_feed_comment (since 20260618000005_feed_rpcs_v2) accepts attachment-
-- only replies and inserts nullif(trim(p_body), ''), but feed_comments.body
-- kept its original NOT NULL from 20260616000002_feed_schema — so every
-- media-only comment died with a not-null violation. The RPC already enforces
-- "body or attachments required"; the column constraint is simply stale.
-- ============================================================================

alter table public.feed_comments alter column body drop not null;
