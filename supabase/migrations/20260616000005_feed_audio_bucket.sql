-- ============================================================================
-- Feed Q&A — storage bucket for sheikh audio answers
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('feed-audio', 'feed-audio', false)
on conflict (id) do nothing;

-- Sheikhs upload to their own folder: feed-audio/<uid>/<post_id>/<filename>
create policy "feed_audio_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'feed-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Authenticated users can read (for playing audio answers)
create policy "feed_audio_select_authenticated"
  on storage.objects for select to authenticated
  using (bucket_id = 'feed-audio');

-- Uploaders can delete their own files
create policy "feed_audio_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'feed-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
