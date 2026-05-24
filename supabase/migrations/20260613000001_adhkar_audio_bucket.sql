-- Adhkar audio: public read-only bucket for recitation MP3s.
-- Audio files are uploaded once via scripts/seed-adhkar-audio.mjs by an
-- operator with the service-role key; the mobile app only reads.

insert into storage.buckets (id, name, public)
values ('adhkar-audio', 'adhkar-audio', true)
on conflict (id) do nothing;

-- Anyone (incl. anon) may read. Writes require the service-role key,
-- which is the default for buckets without an INSERT policy.
create policy "adhkar_audio_public_read"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'adhkar-audio');
