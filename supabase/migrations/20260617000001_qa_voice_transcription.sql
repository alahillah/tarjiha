-- ============================================================================
-- Ask the Imam — voice message transcription
-- ============================================================================
-- Voice notes (audio attachments) are great for the asker↔answerer conversation
-- but can't be (a) read, (b) searched, or (c) published into the knowledge base.
-- And we never broadcast a person's raw voice publicly — especially an asker's.
-- So every audio message is auto-transcribed to TEXT:
--
--   insert qa_messages (audio attachment)
--     → BEFORE trigger marks transcript_status = 'pending'
--     → AFTER trigger fires the `qa-transcribe` Edge Function (pg_net, async)
--     → the function (service role) writes back transcript + status
--     → Realtime UPDATE on qa_messages refreshes the open thread
--
-- The transcript is shown under the audio bubble (so the counterpart can READ a
-- voice note) and pre-fills the Publish sheet, so a voice answer is publishable
-- as Sheikh-reviewed text. Raw audio is never written to qa_knowledge.
--
-- Reuses the same vault secrets + cron/pg_net machinery as push-dispatcher
-- (see 20260531000002_push_dispatcher_cron.sql).
-- ============================================================================

-- ---- columns ----------------------------------------------------------------
alter table public.qa_messages
  add column if not exists transcript        text,
  add column if not exists transcript_status text;

alter table public.qa_messages
  drop constraint if exists qa_messages_transcript_status_chk;
alter table public.qa_messages
  add constraint qa_messages_transcript_status_chk
  check (transcript_status is null or transcript_status in ('pending', 'done', 'failed'));

-- ---- helper: does a jsonb attachments array contain an audio item? -----------
create or replace function public.qa_attachments_have_audio(p_att jsonb)
returns boolean
language sql
immutable
as $$
  select exists (
    select 1
    from jsonb_array_elements(coalesce(p_att, '[]'::jsonb)) e
    where e->>'type' = 'audio'
  );
$$;

-- ---- BEFORE INSERT: flag audio messages as awaiting transcription ------------
create or replace function public.qa_flag_pending_transcript()
returns trigger
language plpgsql
as $$
begin
  if new.transcript is null
     and public.qa_attachments_have_audio(new.attachments) then
    new.transcript_status := 'pending';
  end if;
  return new;
end;
$$;

drop trigger if exists qa_messages_flag_pending_transcript on public.qa_messages;
create trigger qa_messages_flag_pending_transcript
  before insert on public.qa_messages
  for each row execute function public.qa_flag_pending_transcript();

-- ---- AFTER INSERT: dispatch the transcription job (fire-and-forget) ----------
-- SECURITY DEFINER so it can read vault. Wrapped so a dispatch failure can never
-- abort message posting — a stuck 'pending' is recoverable; a lost message isn't.
create or replace function public.qa_dispatch_transcription()
returns trigger
language plpgsql
security definer
set search_path = public, extensions, vault
as $$
declare
  project_url text;
  service_key text;
begin
  if new.transcript_status is distinct from 'pending' then
    return new;
  end if;

  begin
    select decrypted_secret into project_url
      from vault.decrypted_secrets where name = 'tarjiha_project_url' limit 1;
    select decrypted_secret into service_key
      from vault.decrypted_secrets where name = 'tarjiha_service_role' limit 1;

    if project_url is null or service_key is null then
      raise notice 'qa_dispatch_transcription: vault secrets missing; message % left pending', new.id;
      return new;
    end if;

    perform net.http_post(
      url     := project_url || '/functions/v1/qa-transcribe',
      headers := jsonb_build_object(
        'Content-Type',  'application/json',
        'Authorization', 'Bearer ' || service_key
      ),
      body    := jsonb_build_object('message_id', new.id::text)
    );
  exception when others then
    raise notice 'qa_dispatch_transcription failed for %: %', new.id, sqlerrm;
  end;

  return new;
end;
$$;

drop trigger if exists qa_messages_dispatch_transcription on public.qa_messages;
create trigger qa_messages_dispatch_transcription
  after insert on public.qa_messages
  for each row execute function public.qa_dispatch_transcription();

-- ---- expose transcript on the thread messages read RPC ----------------------
-- (drop first: adding return columns changes the signature)
drop function if exists public.qa_thread_messages(uuid);
create or replace function public.qa_thread_messages(p_thread uuid)
returns table (
  id uuid, sender_id uuid, sender_name text, body text, attachments jsonb,
  is_answer boolean, is_system boolean, created_at timestamptz, is_mine boolean,
  transcript text, transcript_status text
)
language sql
stable
security definer
set search_path = public
as $$
  select m.id, m.sender_id, p.display_name, m.body, m.attachments, m.is_answer,
         m.is_system, m.created_at, (m.sender_id = auth.uid()),
         m.transcript, m.transcript_status
  from public.qa_messages m
  left join public.profiles p on p.id = m.sender_id
  where m.thread_id = p_thread
    and public.qa_can_view_thread(p_thread, auth.uid())
  order by m.created_at;
$$;
revoke all on function public.qa_thread_messages(uuid) from public;
grant execute on function public.qa_thread_messages(uuid) to authenticated;

-- ---- realtime ---------------------------------------------------------------
-- The client subscribes to qa_messages changes; ensure the table is published so
-- the transcript write (an UPDATE) reaches an open thread live. Guarded: adding a
-- table that is already a member raises, so only add when missing.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'qa_messages'
  ) then
    alter publication supabase_realtime add table public.qa_messages;
  end if;
exception when others then
  raise notice 'could not add qa_messages to supabase_realtime: %', sqlerrm;
end$$;
