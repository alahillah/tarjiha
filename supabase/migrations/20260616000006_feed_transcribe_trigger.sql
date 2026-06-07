-- ============================================================================
-- Feed Q&A — trigger to auto-transcribe audio answers via edge function
-- ============================================================================
-- Fires after insert on feed_answers when audio_path is set. Uses pg_net to
-- invoke the feed-transcribe edge function asynchronously. Vault secrets
-- must be pre-configured (same ones used by prayer-scheduler and push-dispatcher).
-- ============================================================================

create or replace function public._trigger_feed_transcribe()
returns trigger
language plpgsql
security definer
set search_path = public, extensions, vault
as $$
declare
  project_url text;
  service_key text;
begin
  if new.audio_path is null or new.transcript is not null then
    return new;
  end if;

  select decrypted_secret into project_url
    from vault.decrypted_secrets where name = 'tarjiha_project_url' limit 1;
  select decrypted_secret into service_key
    from vault.decrypted_secrets where name = 'tarjiha_service_role' limit 1;

  if project_url is null or service_key is null then
    raise notice 'vault secrets missing; skipping transcription trigger';
    return new;
  end if;

  perform net.http_post(
    url     := project_url || '/functions/v1/feed-transcribe',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || service_key
    ),
    body    := jsonb_build_object('answer_id', new.id)
  );

  return new;
end;
$$;

create trigger feed_answers_transcribe
  after insert on public.feed_answers
  for each row execute function public._trigger_feed_transcribe();
