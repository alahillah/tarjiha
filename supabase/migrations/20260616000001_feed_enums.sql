-- ============================================================================
-- Feed Q&A — enum additions (must commit before being referenced)
-- ============================================================================
-- New enum VALUES on pre-existing enums must be added in their own migration
-- (transaction) before any later migration references them, otherwise Postgres
-- raises "unsafe use of new value of enum type".
-- ============================================================================

-- Post lifecycle
create type public.feed_post_status as enum (
  'pending_sheikh',
  'answered_private',
  'published'
);

-- Sheikh verification by staff
create type public.sheikh_verification_status as enum (
  'pending', 'verified', 'rejected'
);

-- Audio answer transcription state
create type public.transcript_status as enum (
  'pending', 'done', 'failed'
);

-- Notification kinds for the feed
alter type public.notif_kind add value if not exists 'feed_answer';
alter type public.notif_kind add value if not exists 'feed_question';
