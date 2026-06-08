-- ============================================================================
-- Feed Q&A — notification kinds for community comments + replies
-- ============================================================================
-- The discussion under a published answer is where "I have the same doubt"
-- follow-ups live. To make that loop actually reach people we add two kinds:
--   • feed_comment — a new top-level comment on a question a sheikh answered
--   • feed_reply   — a reply to someone's comment
-- New enum values must be committed before they're used, so the function that
-- emits them lives in the next migration (20260618000010_feed_comment_notify).
-- ============================================================================

alter type public.notif_kind add value if not exists 'feed_comment';
alter type public.notif_kind add value if not exists 'feed_reply';
