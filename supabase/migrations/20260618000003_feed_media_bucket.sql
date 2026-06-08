-- ============================================================================
-- Feed Q&A — public storage bucket for question/answer/reply media
-- ============================================================================
-- Public (CDN-served) like `mosque-banners`: no per-image signing on scroll.
-- Paths are unguessable (feed-media/<uid>/<random>.<ext>). Moderation hides the
-- DB attachment row immediately; orphaned objects are swept by a later job.
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('feed-media', 'feed-media', true)
on conflict (id) do nothing;

-- Users upload into their own folder: feed-media/<uid>/<filename>
create policy "feed_media_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'feed-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Uploaders can delete their own files (e.g. removing a pending attachment)
create policy "feed_media_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'feed-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Reads are free via the public URL (bucket is public) — no select policy needed.
