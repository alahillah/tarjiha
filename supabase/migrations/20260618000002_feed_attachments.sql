-- ============================================================================
-- Feed Q&A — polymorphic media attachments (images + videos)
-- ============================================================================
-- One row per image/video attached to a question (post), a sheikh answer, or a
-- reply (comment). Polymorphic by (owner_type, owner_id) — no FK, since it spans
-- three tables. Attachments reach the client only through the access-checked
-- SECURITY DEFINER read RPCs (embedded via jsonb_agg); direct table SELECT is
-- staff-only. Writes go exclusively through the feed write RPCs.
--
-- Files live in the public `feed-media` bucket (see *_feed_media_bucket.sql), so
-- `storage_path` is resolved to a public URL on the client — no signing needed.
-- ============================================================================

create table public.feed_attachments (
  id            uuid primary key default gen_random_uuid(),
  owner_type    public.feed_content_type not null,
  owner_id      uuid not null,
  kind          public.feed_attach_kind not null,
  storage_path  text not null,
  mime          text,
  width         int,
  height        int,
  duration_ms   int,          -- videos only
  poster_path   text,         -- videos only: generated thumbnail in feed-media
  size_bytes    int,
  sort_order    int not null default 0,
  deleted_at    timestamptz,  -- soft-hidden when the owning content is removed
  created_at    timestamptz not null default now()
);

create index feed_attachments_owner_idx
  on public.feed_attachments (owner_type, owner_id, sort_order)
  where deleted_at is null;

alter table public.feed_attachments enable row level security;

-- Clients never read this table directly — the read RPCs embed attachments via
-- jsonb_agg after their own access checks. Staff keep direct read for tooling.
create policy "feed_attachments_select_staff"
  on public.feed_attachments for select to authenticated
  using (public.is_staff(auth.uid()));

revoke insert, update, delete on public.feed_attachments from authenticated;
