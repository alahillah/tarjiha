-- ============================================================================
-- Feed Q&A — enable Realtime on feed_comments (live reply tree)
-- ============================================================================
-- The client already subscribes to feed_comments (subscribeToPostComments), but
-- the table was never added to the supabase_realtime publication, so the live
-- tree never updated. Removal is now a soft-delete (UPDATE), so the row's
-- post_id is always present for the client's `post_id=eq.<id>` filter — no
-- replica-identity change needed.
-- ============================================================================

alter publication supabase_realtime add table public.feed_comments;
