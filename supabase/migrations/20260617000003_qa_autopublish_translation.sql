-- ============================================================================
-- Ask the Imam — Phase 1: automatic publishing + multilingual knowledge base
-- ============================================================================
-- When a sheikh/imam marks a reply as THE answer, the Q&A is published to the
-- public knowledge base automatically — no manual step — provided the asker left
-- it public (consent gate from 20260617000002). The publish carries:
--
--   * an AI-generated canonical QUESTION HEADING (Groq), written from the whole
--     resolved thread and anonymised. The ANSWER stays the sheikh's own words
--     (typed body, or the voice-note transcript) — AI never rewrites a ruling.
--   * machine TRANSLATIONS of the heading + answer into the other app locales,
--     so a reader in any of en/ar/ur sees the card natively (with a "view
--     original" + machine-translation note in the UI).
--
-- Pipeline (mirrors the qa-transcribe dispatch pattern):
--   answer marked / voice transcript ready
--     → qa_maybe_autopublish trigger (consent + opt-out + not-yet-published gates)
--     → fires the `qa-autopublish` Edge Function (pg_net, async, fire-and-forget)
--     → the function (service role) calls qa_autopublish_apply with the generated
--       heading + translations, which writes qa_knowledge + qa_knowledge_translations
--       atomically and flips the thread to 'published'.
--
-- Raw audio is never published; only transcribed/translated TEXT reaches the KB.
-- ============================================================================

-- ---- per-sheikh opt-out ------------------------------------------------------
-- Auto-publish is ON by default (the product default), but an independent scholar
-- can switch their own answers back to manual — their name rides on a ruling that
-- goes public automatically, so the editorial choice is theirs.
alter table public.sheikh_profiles
  add column if not exists auto_publish boolean not null default true;

-- ---- translations of a published Q&A ----------------------------------------
-- One row per (knowledge, locale). The ORIGINAL language is stored here too with
-- is_machine = false, so the localized read RPCs have a single uniform place to
-- look. Machine translations into the other locales are is_machine = true.
create table if not exists public.qa_knowledge_translations (
  knowledge_id uuid not null references public.qa_knowledge(id) on delete cascade,
  locale       public.app_locale not null,
  question     text not null,
  answer       text not null,
  is_machine   boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (knowledge_id, locale)
);

alter table public.qa_knowledge_translations enable row level security;
revoke insert, update, delete on public.qa_knowledge_translations from authenticated;

-- Readable exactly when the parent knowledge row is (published to all; drafts to
-- staff / mosque publishers / owning sheikh) — mirrors qa_knowledge_select.
create policy "qa_knowledge_translations_select"
  on public.qa_knowledge_translations for select to authenticated
  using (
    exists (
      select 1 from public.qa_knowledge k
      where k.id = knowledge_id
        and (
          k.visibility = 'published'
          or public.is_staff(auth.uid())
          or (k.mosque_id is not null
              and public.has_mosque_permission(k.mosque_id, auth.uid(), 'questions.publish'))
          or k.sheikh_id = auth.uid()
        )
    )
  );

-- ============================================================================
-- qa_autopublish_apply — atomic write of the generated card + translations
-- ============================================================================
-- Service-role only (the Edge Function). Re-checks consent + idempotency so a
-- duplicate dispatch can never double-publish. p_translations is a JSON array of
-- { locale, question, answer } objects; the original locale is taken from
-- p_question/p_answer (stored is_machine=false), other locales are machine.
create or replace function public.qa_autopublish_apply(
  p_thread       uuid,
  p_question     text,        -- AI canonical heading, in the thread's language
  p_answer       text,        -- the sheikh's answer text, verbatim (typed or transcript)
  p_translations jsonb        -- [{ "locale","question","answer" }, ...]
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.qa_threads;
  v_id uuid;
  v_tr jsonb;
  v_loc public.app_locale;
begin
  select * into t from public.qa_threads where id = p_thread for update;
  if not found then return null; end if;

  -- consent + idempotency gates (defence in depth; the trigger checks too)
  if t.visibility = 'private'   then return null; end if;   -- asker opted out
  if t.visibility = 'published' then return null; end if;   -- already published
  if coalesce(trim(p_question), '') = '' or coalesce(trim(p_answer), '') = '' then
    return null;
  end if;

  insert into public.qa_knowledge
    (source, mosque_id, sheikh_id, source_thread_id, category_id, question, answer,
     madhhab, language, visibility, published_by)
  values
    (t.scope, t.mosque_id, t.sheikh_id, t.id, t.category_id,
     trim(p_question), trim(p_answer), null, t.language, 'published', null)
  returning id into v_id;

  -- the original language, stored as an authoritative (non-machine) row
  insert into public.qa_knowledge_translations (knowledge_id, locale, question, answer, is_machine)
  values (v_id, t.language, trim(p_question), trim(p_answer), false)
  on conflict (knowledge_id, locale) do nothing;

  -- machine translations into the other locales
  if p_translations is not null and jsonb_typeof(p_translations) = 'array' then
    for v_tr in select * from jsonb_array_elements(p_translations) loop
      begin
        v_loc := (v_tr->>'locale')::public.app_locale;
      exception when others then
        continue;  -- skip rows with an unknown locale
      end;
      if v_loc is distinct from t.language
         and coalesce(trim(v_tr->>'question'), '') <> ''
         and coalesce(trim(v_tr->>'answer'), '') <> '' then
        insert into public.qa_knowledge_translations
          (knowledge_id, locale, question, answer, is_machine)
        values
          (v_id, v_loc, trim(v_tr->>'question'), trim(v_tr->>'answer'), true)
        on conflict (knowledge_id, locale) do update
          set question = excluded.question, answer = excluded.answer,
              is_machine = excluded.is_machine, updated_at = now();
      end if;
    end loop;
  end if;

  insert into public.qa_question_links (question_id, canonical_id, kind)
  values (t.id, v_id, 'auto_published')
  on conflict do nothing;

  update public.qa_threads set visibility = 'published' where id = p_thread;
  return v_id;
end;
$$;
revoke all on function public.qa_autopublish_apply(uuid, text, text, jsonb) from public;
grant execute on function public.qa_autopublish_apply(uuid, text, text, jsonb) to service_role;

-- ============================================================================
-- Localized reads — return the card in the viewer's locale (+ the original)
-- ============================================================================
-- coalesce(translation, original) so a missing/failed translation falls back to
-- the original text WITHOUT claiming to be translated. is_translated/is_machine
-- drive the "Translated from … · View original" affordance and the MT note.
create or replace function public.qa_list_knowledge_localized(
  p_mosque   uuid,
  p_category uuid,
  p_locale   public.app_locale,
  p_limit    int
) returns table (
  id           uuid,
  source       public.qa_scope,
  mosque_id    uuid,
  sheikh_id    uuid,
  category_id  uuid,
  madhhab      text,
  language     public.app_locale,     -- original language
  question     text,                  -- in p_locale (falls back to original)
  answer       text,
  question_original text,
  answer_original   text,
  is_translated boolean,
  is_machine    boolean,
  helpful_count int,
  view_count    int,
  published_at  timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select k.id, k.source, k.mosque_id, k.sheikh_id, k.category_id, k.madhhab,
         k.language,
         coalesce(tr.question, k.question) as question,
         coalesce(tr.answer,   k.answer)   as answer,
         k.question as question_original,
         k.answer   as answer_original,
         (tr.locale is not null and tr.locale is distinct from k.language) as is_translated,
         (tr.locale is not null and tr.locale is distinct from k.language
          and coalesce(tr.is_machine, false)) as is_machine,
         k.helpful_count, k.view_count, k.published_at
  from public.qa_knowledge k
  left join public.qa_knowledge_translations tr
    on tr.knowledge_id = k.id and tr.locale = p_locale
  where k.visibility = 'published'
    and (p_mosque is null or k.mosque_id is null or k.mosque_id = p_mosque)
    and (p_category is null or k.category_id = p_category)
  order by k.published_at desc
  limit greatest(1, least(coalesce(p_limit, 20), 100));
$$;
revoke all on function public.qa_list_knowledge_localized(uuid, uuid, public.app_locale, int) from public;
grant execute on function public.qa_list_knowledge_localized(uuid, uuid, public.app_locale, int) to authenticated;

-- Localized search: matches the original FTS/trigram AND the viewer-locale
-- translation, so an English query finds the English translation of an Arabic
-- answer. (Translation text is matched inline; can be promoted to an indexed
-- tsvector later if the KB grows large.)
create or replace function public.search_qa_knowledge_localized(
  p_q      text,
  p_mosque uuid,
  p_locale public.app_locale,
  p_limit  int
) returns table (
  id           uuid,
  source       public.qa_scope,
  mosque_id    uuid,
  sheikh_id    uuid,
  category_id  uuid,
  madhhab      text,
  language     public.app_locale,
  question     text,
  answer       text,
  question_original text,
  answer_original   text,
  is_translated boolean,
  is_machine    boolean,
  helpful_count int,
  view_count    int,
  published_at  timestamptz,
  score        real
)
language sql
stable
security definer
set search_path = public
as $$
  select k.id, k.source, k.mosque_id, k.sheikh_id, k.category_id, k.madhhab,
         k.language,
         coalesce(tr.question, k.question) as question,
         coalesce(tr.answer,   k.answer)   as answer,
         k.question as question_original,
         k.answer   as answer_original,
         (tr.locale is not null and tr.locale is distinct from k.language) as is_translated,
         (tr.locale is not null and tr.locale is distinct from k.language
          and coalesce(tr.is_machine, false)) as is_machine,
         k.helpful_count, k.view_count, k.published_at,
         greatest(
           0.6 * ts_rank_cd(k.search_vector, websearch_to_tsquery('simple', coalesce(p_q, '')))
             + 0.4 * extensions.similarity(k.question, coalesce(p_q, '')),
           case when tr.question is null then 0.0
                else 0.6 * ts_rank_cd(
                       to_tsvector('simple', coalesce(tr.question, '') || ' ' || coalesce(tr.answer, '')),
                       websearch_to_tsquery('simple', coalesce(p_q, '')))
                   + 0.4 * extensions.similarity(tr.question, coalesce(p_q, ''))
           end
         )::real as score
  from public.qa_knowledge k
  left join public.qa_knowledge_translations tr
    on tr.knowledge_id = k.id and tr.locale = p_locale
  where k.visibility = 'published'
    and (p_mosque is null or k.mosque_id is null or k.mosque_id = p_mosque)
    and (
      k.search_vector @@ websearch_to_tsquery('simple', coalesce(p_q, ''))
      or extensions.similarity(k.question, coalesce(p_q, '')) > 0.1
      or (tr.question is not null and (
            to_tsvector('simple', coalesce(tr.question, '') || ' ' || coalesce(tr.answer, ''))
              @@ websearch_to_tsquery('simple', coalesce(p_q, ''))
            or extensions.similarity(tr.question, coalesce(p_q, '')) > 0.1))
    )
  order by score desc
  limit greatest(1, least(coalesce(p_limit, 10), 30));
$$;
revoke all on function public.search_qa_knowledge_localized(text, uuid, public.app_locale, int) from public;
grant execute on function public.search_qa_knowledge_localized(text, uuid, public.app_locale, int) to authenticated;

-- ============================================================================
-- Dispatch trigger — fire qa-autopublish when an answer is ready
-- ============================================================================
-- Fires for a typed answer at insert time, and for a voice answer once its
-- transcript lands. All gates (consent / opt-out / already-published / no text)
-- are checked here so we never make a wasted Edge call.
create or replace function public.qa_maybe_autopublish()
returns trigger
language plpgsql
security definer
set search_path = public, extensions, vault
as $$
declare
  t public.qa_threads;
  v_text text;
  project_url text;
  service_key text;
begin
  if not coalesce(new.is_answer, false) then
    return new;
  end if;

  -- the text we'd publish: the typed body, else a finished transcript
  v_text := nullif(trim(coalesce(new.body, '')), '');
  if v_text is null then
    if new.transcript_status = 'done' and coalesce(trim(new.transcript), '') <> '' then
      v_text := trim(new.transcript);
    else
      return new;  -- voice answer not transcribed yet; the transcript UPDATE re-fires
    end if;
  end if;

  select * into t from public.qa_threads where id = new.thread_id;
  if not found then return new; end if;
  if t.visibility <> 'public_candidate' then
    return new;  -- asker kept it private, or it's already published
  end if;

  -- per-sheikh opt-out (independent scope)
  if t.scope = 'independent' and t.sheikh_id is not null
     and not coalesce(
       (select auto_publish from public.sheikh_profiles where user_id = t.sheikh_id), true) then
    return new;
  end if;

  begin
    select decrypted_secret into project_url
      from vault.decrypted_secrets where name = 'tarjiha_project_url' limit 1;
    select decrypted_secret into service_key
      from vault.decrypted_secrets where name = 'tarjiha_service_role' limit 1;
    if project_url is null or service_key is null then
      raise notice 'qa_maybe_autopublish: vault secrets missing; thread % not auto-published', t.id;
      return new;
    end if;

    perform net.http_post(
      url     := project_url || '/functions/v1/qa-autopublish',
      headers := jsonb_build_object(
        'Content-Type',  'application/json',
        'Authorization', 'Bearer ' || service_key
      ),
      body    := jsonb_build_object('thread_id', t.id::text, 'message_id', new.id::text)
    );
  exception when others then
    raise notice 'qa_maybe_autopublish dispatch failed for thread %: %', t.id, sqlerrm;
  end;

  return new;
end;
$$;

drop trigger if exists qa_messages_autopublish_ins on public.qa_messages;
create trigger qa_messages_autopublish_ins
  after insert on public.qa_messages
  for each row
  when (new.is_answer)
  execute function public.qa_maybe_autopublish();

drop trigger if exists qa_messages_autopublish_upd on public.qa_messages;
create trigger qa_messages_autopublish_upd
  after update of transcript, transcript_status on public.qa_messages
  for each row
  when (new.is_answer
        and new.transcript_status = 'done'
        and old.transcript_status is distinct from 'done')
  execute function public.qa_maybe_autopublish();
