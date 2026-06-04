-- ============================================================================
-- Ask the Imam — Phase 0 hardening (publish consent + notification routing)
-- ============================================================================
-- Three small, focused changes that the fully-automatic publisher (Phase 1)
-- depends on:
--
--   1. CONSENT GATE — qa_publish now refuses to publish a thread the asker kept
--      private. Previously publishing checked the answerer's permission but never
--      the asker's choice, so a `private` question could still be pushed to the
--      public knowledge base. This is the safety gate auto-publish relies on.
--
--   2. FOLLOW-UP ROUTING — when an asker replies *before* a thread is assigned,
--      qa_post_message used to notify `assigned_to` (null) → nobody. It now falls
--      back to the mosque imam pool / the targeted sheikh, mirroring qa_ask.
--
--   3. HONEST NOTIFICATION PREVIEWS — the user-written question title was being
--      duplicated into all of {en,ar,ur}, pretending it was translated. We now
--      key the dynamic body under the thread's ACTUAL language (qa_notify_body)
--      so push-dispatcher's localize() falls back truthfully. The static title
--      labels ("New question", "You have a reply") stay fully localized. This
--      also gives Phase 1 a single place to add real translations later.
--
-- All functions are reproduced from their latest definition (qa_post_message from
-- 20260616000009, the rest from 20260616000003) so this migration is a faithful
-- create-or-replace and never clobbers a later change.
-- ============================================================================

-- ---- helper: notification body keyed by the content's real language ---------
-- Returns e.g. {"ar": "<title>"} for an Arabic thread. push-dispatcher.localize()
-- does map[recipientLocale] ?? map.en ?? first-value, so other-locale recipients
-- fall back to the original text instead of seeing it falsely tagged as theirs.
create or replace function public.qa_notify_body(p_lang public.app_locale, p_text text)
returns jsonb
language sql
immutable
as $$
  select jsonb_build_object(coalesce(p_lang, 'en')::text, coalesce(p_text, ''));
$$;
revoke all on function public.qa_notify_body(public.app_locale, text) from public;
grant execute on function public.qa_notify_body(public.app_locale, text) to authenticated;

-- ============================================================================
-- 1 + 3 — qa_ask: honest body on the "new question" notifications
-- ============================================================================
create or replace function public.qa_ask(
  p_scope      public.qa_scope,
  p_mosque     uuid,
  p_sheikh_id  uuid,
  p_category   uuid,
  p_language   public.app_locale,
  p_title      text,
  p_body       text,
  p_visibility public.qa_visibility,
  p_anonymous  boolean
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_thread uuid;
  v_recent int;
  v_quota  int := 10;   -- max questions per asker per 24h
  v_lang   public.app_locale := coalesce(p_language, 'en');
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  if coalesce(trim(p_title), '') = '' then raise exception 'title required'; end if;
  if coalesce(trim(p_body), '')  = '' then raise exception 'question body required'; end if;

  select count(*) into v_recent
  from public.qa_threads
  where asker_id = auth.uid() and created_at > now() - interval '24 hours';
  if v_recent >= v_quota then
    raise exception 'question quota reached: max % per day', v_quota;
  end if;

  if p_scope = 'mosque' then
    if p_mosque is null then raise exception 'mosque required'; end if;
    if not exists (
      select 1 from public.mosques m
      where m.id = p_mosque and m.plan_tier in ('pro', 'custom')
    ) then
      raise exception 'Ask the Imam is a Pro feature for this mosque';
    end if;
    insert into public.qa_threads
      (scope, mosque_id, asker_id, category_id, language, title, status, visibility, is_anonymous)
    values
      ('mosque', p_mosque, auth.uid(), p_category, v_lang,
       trim(p_title), 'submitted', coalesce(p_visibility, 'private'), coalesce(p_anonymous, false))
    returning id into v_thread;
  else
    -- independent: optional targeted sheikh, else open pool (sheikh_id null)
    if p_sheikh_id is not null and not public.qa_is_verified_sheikh(p_sheikh_id) then
      raise exception 'sheikh not verified';
    end if;
    insert into public.qa_threads
      (scope, sheikh_id, asker_id, category_id, language, title, status, visibility, is_anonymous)
    values
      ('independent', p_sheikh_id, auth.uid(), p_category, v_lang,
       trim(p_title), 'submitted', coalesce(p_visibility, 'private'), coalesce(p_anonymous, false))
    returning id into v_thread;
  end if;

  insert into public.qa_messages (thread_id, sender_id, body)
  values (v_thread, auth.uid(), trim(p_body));

  -- notify the answerer side
  if p_scope = 'mosque' then
    insert into public.notifications_queue
      (mosque_id, kind, audience, audience_role, title, body, data, created_by)
    values
      (p_mosque, 'qa_new_question', 'role', 'imam',
       jsonb_build_object('en','New question','ar','سؤال جديد','ur','نیا سوال'),
       public.qa_notify_body(v_lang, trim(p_title)),
       jsonb_build_object('thread_id', v_thread::text, 'scope', 'mosque'),
       auth.uid());
  elsif p_sheikh_id is not null then
    perform public.qa_notify_user(
      p_sheikh_id, null, 'qa_new_question',
      jsonb_build_object('en','New question','ar','سؤال جديد','ur','نیا سوال'),
      public.qa_notify_body(v_lang, trim(p_title)),
      jsonb_build_object('thread_id', v_thread::text, 'scope', 'independent'));
  end if;
  -- open-pool independent questions surface in the sheikh inbox (no broadcast push)

  return v_thread;
end;
$$;
revoke all on function public.qa_ask(public.qa_scope, uuid, uuid, uuid, public.app_locale, text, text, public.qa_visibility, boolean) from public;
grant execute on function public.qa_ask(public.qa_scope, uuid, uuid, uuid, public.app_locale, text, text, public.qa_visibility, boolean) to authenticated;

-- ============================================================================
-- 2 + 3 — qa_post_message: route follow-ups before assignment + honest body
-- ============================================================================
create or replace function public.qa_post_message(
  p_thread      uuid,
  p_body        text,
  p_attachments jsonb,
  p_is_answer   boolean
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.qa_threads;
  v_msg uuid;
  v_is_answerer boolean;
  v_reply_title jsonb := jsonb_build_object('en','Follow-up reply','ar','رد متابعة','ur','جوابی پیغام');
begin
  if coalesce(trim(p_body), '') = ''
     and coalesce(jsonb_array_length(coalesce(p_attachments, '[]'::jsonb)), 0) = 0 then
    raise exception 'message body or attachment required';
  end if;
  select * into t from public.qa_threads where id = p_thread;
  if not found then raise exception 'thread not found'; end if;

  if not public.qa_can_view_thread(p_thread, auth.uid()) then
    raise exception 'permission denied';
  end if;

  v_is_answerer := public.qa_can_answer_thread(p_thread, auth.uid());
  if coalesce(p_is_answer, false) and not v_is_answerer then
    raise exception 'permission denied: not an authorised answerer';
  end if;

  insert into public.qa_messages (thread_id, sender_id, body, attachments, is_answer)
  values (p_thread, auth.uid(), trim(coalesce(p_body, '')),
          coalesce(p_attachments, '[]'::jsonb), coalesce(p_is_answer, false))
  returning id into v_msg;

  update public.qa_threads
     set last_message_at = now(),
         status = case
           when coalesce(p_is_answer, false) then 'answered'::public.qa_status
           when auth.uid() = t.asker_id and t.status = 'answered' then 'follow_up'::public.qa_status
           when v_is_answerer and t.status in ('submitted','triaged','assigned') then 'in_progress'::public.qa_status
           else t.status
         end
   where id = p_thread;

  if auth.uid() = t.asker_id then
    -- The asker replied. Notify the answerer side. Before a thread is assigned
    -- there is no assignee, so fall back to the mosque imam pool / the targeted
    -- sheikh (mirrors the ask-time fan-out) instead of notifying nobody.
    if t.assigned_to is not null then
      perform public.qa_notify_user(
        t.assigned_to, t.mosque_id, 'qa_reply',
        v_reply_title, public.qa_notify_body(t.language, t.title),
        jsonb_build_object('thread_id', p_thread::text));
    elsif t.scope = 'mosque' and t.mosque_id is not null then
      insert into public.notifications_queue
        (mosque_id, kind, audience, audience_role, title, body, data, created_by)
      values
        (t.mosque_id, 'qa_reply', 'role', 'imam',
         v_reply_title, public.qa_notify_body(t.language, t.title),
         jsonb_build_object('thread_id', p_thread::text), auth.uid());
    elsif t.scope = 'independent' and t.sheikh_id is not null then
      perform public.qa_notify_user(
        t.sheikh_id, null, 'qa_reply',
        v_reply_title, public.qa_notify_body(t.language, t.title),
        jsonb_build_object('thread_id', p_thread::text));
    end if;
    -- open pool (independent, unclaimed): visible in the sheikh pool inbox; no push.
  else
    perform public.qa_notify_user(
      t.asker_id, t.mosque_id, 'qa_reply',
      jsonb_build_object('en','You have a reply','ar','لديك رد','ur','آپ کو جواب موصول ہوا'),
      public.qa_notify_body(t.language, t.title),
      jsonb_build_object('thread_id', p_thread::text));
  end if;

  return v_msg;
end;
$$;
revoke all on function public.qa_post_message(uuid, text, jsonb, boolean) from public;
grant execute on function public.qa_post_message(uuid, text, jsonb, boolean) to authenticated;

-- ============================================================================
-- 3 — qa_assign: honest body on the "assigned to you" notification
-- ============================================================================
create or replace function public.qa_assign(p_thread uuid, p_to uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare t public.qa_threads;
begin
  select * into t from public.qa_threads where id = p_thread;
  if not found then raise exception 'thread not found'; end if;
  if t.scope <> 'mosque' or t.mosque_id is null
     or not public.has_mosque_permission(t.mosque_id, auth.uid(), 'questions.triage') then
    raise exception 'permission denied: questions.triage';
  end if;
  update public.qa_threads
     set assigned_to = p_to, status = 'assigned', last_message_at = now()
   where id = p_thread;
  perform public.qa_notify_user(
    p_to, t.mosque_id, 'qa_new_question',
    jsonb_build_object('en','Question assigned to you','ar','تم تعيين سؤال لك','ur','سوال آپ کو تفویض کیا گیا'),
    public.qa_notify_body(t.language, t.title),
    jsonb_build_object('thread_id', p_thread::text));
end;
$$;
revoke all on function public.qa_assign(uuid, uuid) from public;
grant execute on function public.qa_assign(uuid, uuid) to authenticated;

-- ============================================================================
-- 3 — sheikh_claim_thread: honest body on the "a sheikh is reviewing" notice
-- ============================================================================
create or replace function public.sheikh_claim_thread(p_thread uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare t public.qa_threads;
begin
  select * into t from public.qa_threads where id = p_thread for update;
  if not found then raise exception 'thread not found'; end if;
  if t.scope <> 'independent' or t.sheikh_id is not null then
    raise exception 'thread is not an open-pool question';
  end if;
  if not public.qa_is_verified_sheikh(auth.uid()) then
    raise exception 'permission denied: verified sheikh only';
  end if;

  update public.qa_threads
     set sheikh_id = auth.uid(), assigned_to = auth.uid(),
         status = 'assigned', last_message_at = now()
   where id = p_thread;

  perform public.qa_notify_user(
    t.asker_id, null, 'qa_reply',
    jsonb_build_object('en','A sheikh is reviewing your question','ar','شيخ يراجع سؤالك','ur','ایک شیخ آپ کے سوال کا جائزہ لے رہے ہیں'),
    public.qa_notify_body(t.language, t.title),
    jsonb_build_object('thread_id', p_thread::text));
end;
$$;
revoke all on function public.sheikh_claim_thread(uuid) from public;
grant execute on function public.sheikh_claim_thread(uuid) to authenticated;

-- ============================================================================
-- 1 — qa_publish: enforce the asker's privacy choice (consent gate)
-- ============================================================================
create or replace function public.qa_publish(
  p_thread   uuid,
  p_question text,
  p_answer   text,
  p_category uuid,
  p_madhhab  text          -- OPTIONAL
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.qa_threads;
  v_id uuid;
  v_can boolean;
begin
  select * into t from public.qa_threads where id = p_thread;
  if not found then raise exception 'thread not found'; end if;

  v_can := public.qa_can_answer_thread(p_thread, auth.uid())
        or (t.mosque_id is not null
            and public.has_mosque_permission(t.mosque_id, auth.uid(), 'questions.publish'));
  if not v_can then raise exception 'permission denied: questions.publish'; end if;

  -- Consent gate: the asker can keep a thread private. A private thread is never
  -- eligible for the public knowledge base, regardless of who is publishing — and
  -- this is the gate the fully-automatic publisher checks before it acts.
  if t.visibility = 'private' then
    raise exception 'asker kept this question private; it cannot be published';
  end if;

  if coalesce(trim(p_question), '') = '' or coalesce(trim(p_answer), '') = '' then
    raise exception 'question and answer required';
  end if;

  insert into public.qa_knowledge
    (source, mosque_id, sheikh_id, source_thread_id, category_id, question, answer,
     madhhab, language, visibility, published_by)
  values
    (t.scope, t.mosque_id, t.sheikh_id, t.id, coalesce(p_category, t.category_id),
     trim(p_question), trim(p_answer), nullif(trim(p_madhhab), ''),
     t.language, 'published', auth.uid())
  returning id into v_id;

  insert into public.qa_question_links (question_id, canonical_id, kind)
  values (t.id, v_id, 'published')
  on conflict do nothing;

  update public.qa_threads set visibility = 'published' where id = p_thread;
  return v_id;
end;
$$;
revoke all on function public.qa_publish(uuid, text, text, uuid, text) from public;
grant execute on function public.qa_publish(uuid, text, text, uuid, text) to authenticated;
