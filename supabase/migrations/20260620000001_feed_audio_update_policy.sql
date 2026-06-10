-- ============================================================================
-- Feed Q&A — allow re-uploading a voice answer (upsert needs UPDATE)
-- ============================================================================
-- uploadFeedAudio writes to a deterministic path (feed-audio/<uid>/<post>/
-- answer.<ext>) with upsert: true. Storage upsert over an existing object
-- requires UPDATE permission, but 20260616000005_feed_audio_bucket only
-- granted INSERT + DELETE — so a retry after a failed submit (or a re-answer
-- after moderation removed the original) was denied by RLS.
-- ============================================================================

create policy "feed_audio_update_own"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'feed-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'feed-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
