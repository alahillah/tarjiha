-- ============================================================================
-- Feed Q&A — soft-delete for answers + comments (preserve the tree)
-- ============================================================================
-- Hard-deleting a comment cascades and destroys its whole sub-thread. To keep
-- the conversation tree intact (a removed parent still shows its children, like
-- Reddit), removal becomes a soft-delete. The read RPCs return removed nodes as
-- tombstones (no body/author) while still walking their children.
-- ============================================================================

alter table public.feed_comments
  add column if not exists deleted_at     timestamptz,
  add column if not exists deleted_by     uuid references auth.users(id) on delete set null,
  add column if not exists removed_reason text;

alter table public.feed_answers
  add column if not exists deleted_at     timestamptz,
  add column if not exists deleted_by     uuid references auth.users(id) on delete set null,
  add column if not exists removed_reason text;

create index if not exists feed_comments_active_idx
  on public.feed_comments (post_id, created_at)
  where deleted_at is null;
