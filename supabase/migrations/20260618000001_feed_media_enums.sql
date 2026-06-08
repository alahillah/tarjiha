-- ============================================================================
-- Feed Q&A — media + moderation enum types
-- ============================================================================
-- Brand-new CREATE TYPEs may be referenced within the same transaction, but we
-- keep all feed enums in their own migration to match 20260616000001_feed_enums.
-- `feed_content_type` is shared by attachments (owner_type) and reports
-- (content_type) — both address the same three feed surfaces.
-- ============================================================================

-- What a media attachment is
create type public.feed_attach_kind as enum ('image', 'video');

-- Which feed surface an attachment / report points at
create type public.feed_content_type as enum ('post', 'answer', 'comment');

-- Why a user reported content
create type public.feed_report_reason as enum (
  'spam', 'offensive', 'misinformation', 'off_topic', 'other'
);

-- Moderation lifecycle of a report
create type public.feed_report_status as enum ('open', 'resolved', 'dismissed');
