-- ============================================================================
-- Ask the Imam — RPCs (the write path; all SECURITY DEFINER)
-- ============================================================================
-- Mirrors the events/announcements RPC conventions: validate permission, mutate,
-- audit, enqueue notifications. Lexical similar-question search (pg_trgm + FTS)
-- ships here; semantic/embedding re-rank is layered in a later migration.
-- ============================================================================

-- ---- internal: enqueue a user-targeted QA push -----------------------------
create or replace function public.qa_notify_user(
  p_user   uuid,
  p_mosque uuid,
  p_kind   public.notif_kind,
  p_title  jsonb,
  p_body   jsonb,
  p_data   jsonb
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user is null then return; end if;
  insert into public.notifications_queue
    (mosque_id, kind, audience, target_user_id, title, body, data, created_by)
  values
    (p_mosque, p_kind, 'user', p_user, p_title, p_body, coalesce(p_data, '{}'::jsonb), auth.uid());
end;
$$;
revoke all on function public.qa_notify_user(uuid, uuid, public.notif_kind, jsonb, jsonb, jsonb) from public;

-- ============================================================================
-- Independent sheikh: apply / verify / directory
-- ============================================================================
create or replace function public.sheikh_apply(
  p_display_name text,
  p_bio          text,
  p_qualifications text,
  p_ijazah_url   text,
  p_madhhab      text,            -- OPTIONAL (nullable)
  p_approach     text,            -- OPTIONAL
  p_affiliation  text,            -- OPTIONAL
  p_languages    public.app_locale[],
  p_regions      text[],
  p_topics       text[]
) returns public.sheikh_profiles
language plpgsql
security definer
set search_path = public
as $$
declare v_row public.sheikh_profiles;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  if coalesce(trim(p_display_name), '') = '' then raise exception 'display_name required'; end if;

  insert into public.sheikh_profiles
    (user_id, display_name, bio, qualifications, ijazah_url, madhhab, approach,
     affiliation, languages, regions, topics, verification_status)
  values
    (auth.uid(), trim(p_display_name), nullif(trim(p_bio), ''),
     nullif(trim(p_qualifications), ''), nullif(trim(p_ijazah_url), ''),
     nullif(trim(p_madhhab), ''), nullif(trim(p_approach), ''),
     nullif(trim(p_affiliation), ''),
     coalesce(p_languages, array['en']::public.app_locale[]),
     coalesce(p_regions, '{}'), coalesce(p_topics, '{}'),
     'pending')
  on conflict (user_id) do update set
     display_name   = excluded.display_name,
     bio            = excluded.bio,
     qualifications = excluded.qualifications,
     ijazah_url     = excluded.ijazah_url,
     madhhab        = excluded.madhhab,
     approach       = excluded.approach,
     affiliation    = excluded.affiliation,
     languages      = excluded.languages,
     regions        = excluded.regions,
     topics         = excluded.topics,
     -- re-applying resets a rejected/suspended profile back to pending review
     verification_status = case
       when public.sheikh_profiles.verification_status = 'verified' then 'verified'
       else 'pending' end::public.sheikh_status,
     updated_at     = now()
  returning * into v_row;
  return v_row;
end;
$$;
revoke all on function public.sheikh_apply(text, text, text, text, text, text, text, public.app_locale[], text[], text[]) from public;
grant execute on function public.sheikh_apply(text, text, text, text, text, text, text, public.app_locale[], text[], text[]) to authenticated;

-- Platform staff verify/reject/suspend a sheikh.
create or replace function public.staff_review_sheikh(
  p_user     uuid,
  p_decision public.sheikh_status,
  p_notes    text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_staff(auth.uid()) then
    raise exception 'permission denied: staff only';
  end if;
  if p_decision not in ('verified', 'rejected', 'suspended', 'pending') then
    raise exception 'invalid decision';
  end if;
  update public.sheikh_profiles
     set verification_status = p_decision,
         review_notes = nullif(trim(p_notes), ''),
         verified_by  = case when p_decision = 'verified' then auth.uid() else verified_by end,
         verified_at  = case when p_decision = 'verified' then now() else verified_at end,
         updated_at   = now()
   where user_id = p_user;
  if not found then raise exception 'sheikh profile not found'; end if;
end;
$$;
revoke all on function public.staff_review_sheikh(uuid, public.sheikh_status, text) from public;
grant execute on function public.staff_review_sheikh(uuid, public.sheikh_status, text) to authenticated;

-- Directory of verified sheikhs. madhhab is an OPTIONAL filter: when null, ALL
-- verified sheikhs (including those with no madhhab) are returned.
create or replace function public.list_verified_sheikhs(
  p_language public.app_locale,
  p_topic    text,
  p_region   text,
  p_madhhab  text
) returns table (
  user_id      uuid,
  display_name text,
  bio          text,
  qualifications text,
  madhhab      text,
  approach     text,
  affiliation  text,
  languages    public.app_locale[],
  regions      text[],
  topics       text[],
  accepting_questions boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select s.user_id, s.display_name, s.bio, s.qualifications, s.madhhab, s.approach,
         s.affiliation, s.languages, s.regions, s.topics, s.accepting_questions
  from public.sheikh_profiles s
  where s.verification_status = 'verified'
    and (p_language is null or p_language = any (s.languages))
    and (p_topic   is null or p_topic  = any (s.topics))
    and (p_region  is null or p_region = any (s.regions))
    and (p_madhhab is null or s.madhhab = p_madhhab)
  order by s.accepting_questions desc, s.display_name;
$$;
revoke all on function public.list_verified_sheikhs(public.app_locale, text, text, text) from public;
grant execute on function public.list_verified_sheikhs(public.app_locale, text, text, text) to authenticated;

-- ============================================================================
-- Ask a question (creates the thread + first message)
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
      ('mosque', p_mosque, auth.uid(), p_category, coalesce(p_language, 'en'),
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
      ('independent', p_sheikh_id, auth.uid(), p_category, coalesce(p_language, 'en'),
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
       jsonb_build_object('en', trim(p_title), 'ar', trim(p_title), 'ur', trim(p_title)),
       jsonb_build_object('thread_id', v_thread::text, 'scope', 'mosque'),
       auth.uid());
  elsif p_sheikh_id is not null then
    perform public.qa_notify_user(
      p_sheikh_id, null, 'qa_new_question',
      jsonb_build_object('en','New question','ar','سؤال جديد','ur','نیا سوال'),
      jsonb_build_object('en', trim(p_title), 'ar', trim(p_title), 'ur', trim(p_title)),
      jsonb_build_object('thread_id', v_thread::text, 'scope', 'independent'));
  end if;
  -- open-pool independent questions surface in the sheikh inbox (no broadcast push)

  return v_thread;
end;
$$;
revoke all on function public.qa_ask(public.qa_scope, uuid, uuid, uuid, public.app_locale, text, text, public.qa_visibility, boolean) from public;
grant execute on function public.qa_ask(public.qa_scope, uuid, uuid, uuid, public.app_locale, text, text, public.qa_visibility, boolean) to authenticated;

-- ============================================================================
-- Post a message (follow-up or authoritative answer)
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
begin
  if coalesce(trim(p_body), '') = '' then raise exception 'message body required'; end if;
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
  values (p_thread, auth.uid(), trim(p_body), coalesce(p_attachments, '[]'::jsonb),
          coalesce(p_is_answer, false))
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

  -- notify the counterpart
  if auth.uid() = t.asker_id then
    perform public.qa_notify_user(
      t.assigned_to, t.mosque_id, 'qa_reply',
      jsonb_build_object('en','Follow-up reply','ar','رد متابعة','ur','جوابی پیغام'),
      jsonb_build_object('en', t.title, 'ar', t.title, 'ur', t.title),
      jsonb_build_object('thread_id', p_thread::text));
  else
    perform public.qa_notify_user(
      t.asker_id, t.mosque_id, 'qa_reply',
      jsonb_build_object('en','You have a reply','ar','لديك رد','ur','آپ کو جواب موصول ہوا'),
      jsonb_build_object('en', t.title, 'ar', t.title, 'ur', t.title),
      jsonb_build_object('thread_id', p_thread::text));
  end if;

  return v_msg;
end;
$$;
revoke all on function public.qa_post_message(uuid, text, jsonb, boolean) from public;
grant execute on function public.qa_post_message(uuid, text, jsonb, boolean) to authenticated;

-- ============================================================================
-- Claim an open-pool independent question (verified sheikh)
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
    jsonb_build_object('en', t.title, 'ar', t.title, 'ur', t.title),
    jsonb_build_object('thread_id', p_thread::text));
end;
$$;
revoke all on function public.sheikh_claim_thread(uuid) from public;
grant execute on function public.sheikh_claim_thread(uuid) to authenticated;

-- ============================================================================
-- Triage: assign + set status (mosque staff with questions.triage)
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
    jsonb_build_object('en', t.title, 'ar', t.title, 'ur', t.title),
    jsonb_build_object('thread_id', p_thread::text));
end;
$$;
revoke all on function public.qa_assign(uuid, uuid) from public;
grant execute on function public.qa_assign(uuid, uuid) to authenticated;

create or replace function public.qa_set_status(p_thread uuid, p_status public.qa_status)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare t public.qa_threads;
begin
  select * into t from public.qa_threads where id = p_thread;
  if not found then raise exception 'thread not found'; end if;
  -- answerer or mosque triage staff may change status
  if not (public.qa_can_answer_thread(p_thread, auth.uid())
          or (t.mosque_id is not null
              and public.has_mosque_permission(t.mosque_id, auth.uid(), 'questions.triage'))) then
    raise exception 'permission denied';
  end if;
  update public.qa_threads
     set status = p_status,
         closed_at = case when p_status in ('closed','declined','resolved_by_kb')
                          then now() else closed_at end
   where id = p_thread;
end;
$$;
revoke all on function public.qa_set_status(uuid, public.qa_status) from public;
grant execute on function public.qa_set_status(uuid, public.qa_status) to authenticated;

-- ============================================================================
-- Publish an anonymized answer into the knowledge base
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

-- ============================================================================
-- Similar-question search (lexical: FTS + pg_trgm). Semantic re-rank later.
-- ============================================================================
create or replace function public.search_qa_knowledge(
  p_q       text,
  p_mosque  uuid,
  p_language public.app_locale,
  p_limit   int
) returns table (
  id        uuid,
  question  text,
  answer    text,
  madhhab   text,
  language  public.app_locale,
  mosque_id uuid,
  sheikh_id uuid,
  helpful_count int,
  score     real
)
language sql
stable
security definer
set search_path = public
as $$
  select k.id, k.question, k.answer, k.madhhab, k.language, k.mosque_id, k.sheikh_id,
         k.helpful_count,
         (0.6 * ts_rank_cd(k.search_vector, websearch_to_tsquery('simple', coalesce(p_q, '')))
          + 0.4 * extensions.similarity(k.question, coalesce(p_q, '')))::real as score
  from public.qa_knowledge k
  where k.visibility = 'published'
    and (p_mosque is null or k.mosque_id is null or k.mosque_id = p_mosque)
    and (p_language is null or k.language = p_language
         or k.search_vector @@ websearch_to_tsquery('simple', coalesce(p_q, ''))
         or extensions.similarity(k.question, coalesce(p_q, '')) > 0.1)
  order by score desc
  limit greatest(1, least(coalesce(p_limit, 5), 20));
$$;
revoke all on function public.search_qa_knowledge(text, uuid, public.app_locale, int) from public;
grant execute on function public.search_qa_knowledge(text, uuid, public.app_locale, int) to authenticated;

-- Browse the KB (no query): newest published for a mosque + global.
create or replace function public.qa_list_knowledge(
  p_mosque   uuid,
  p_category uuid,
  p_limit    int
) returns setof public.qa_knowledge
language sql
stable
security definer
set search_path = public
as $$
  select *
  from public.qa_knowledge k
  where k.visibility = 'published'
    and (p_mosque is null or k.mosque_id is null or k.mosque_id = p_mosque)
    and (p_category is null or k.category_id = p_category)
  order by k.published_at desc
  limit greatest(1, least(coalesce(p_limit, 20), 100));
$$;
revoke all on function public.qa_list_knowledge(uuid, uuid, int) from public;
grant execute on function public.qa_list_knowledge(uuid, uuid, int) to authenticated;

-- ============================================================================
-- Feedback + reports
-- ============================================================================
create or replace function public.qa_feedback_vote(p_knowledge uuid, p_helpful boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.qa_feedback (knowledge_id, user_id, helpful)
  values (p_knowledge, auth.uid(), p_helpful)
  on conflict (knowledge_id, user_id) do update set helpful = excluded.helpful, created_at = now();

  update public.qa_knowledge k set
    helpful_count     = (select count(*) from public.qa_feedback f where f.knowledge_id = k.id and f.helpful),
    not_helpful_count = (select count(*) from public.qa_feedback f where f.knowledge_id = k.id and not f.helpful)
  where k.id = p_knowledge;
end;
$$;
revoke all on function public.qa_feedback_vote(uuid, boolean) from public;
grant execute on function public.qa_feedback_vote(uuid, boolean) to authenticated;

create or replace function public.qa_report(
  p_target_type public.qa_report_target,
  p_target_id   uuid,
  p_reason      text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(trim(p_reason), '') = '' then raise exception 'reason required'; end if;
  insert into public.qa_reports (target_type, target_id, reporter_id, reason)
  values (p_target_type, p_target_id, auth.uid(), trim(p_reason));
end;
$$;
revoke all on function public.qa_report(public.qa_report_target, uuid, text) from public;
grant execute on function public.qa_report(public.qa_report_target, uuid, text) to authenticated;

-- ============================================================================
-- Read RPCs (lists for the app)
-- ============================================================================
-- Asker's own threads.
create or replace function public.qa_my_threads()
returns table (
  id uuid, scope public.qa_scope, mosque_id uuid, sheikh_id uuid,
  title text, status public.qa_status, visibility public.qa_visibility,
  language public.app_locale, last_message_at timestamptz, created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select id, scope, mosque_id, sheikh_id, title, status, visibility, language,
         last_message_at, created_at
  from public.qa_threads
  where asker_id = auth.uid()
  order by last_message_at desc;
$$;
revoke all on function public.qa_my_threads() from public;
grant execute on function public.qa_my_threads() to authenticated;

-- A single thread's header (only if viewer is a participant).
create or replace function public.qa_get_thread(p_thread uuid)
returns table (
  id uuid, scope public.qa_scope, mosque_id uuid, sheikh_id uuid, asker_id uuid,
  assigned_to uuid, title text, status public.qa_status, visibility public.qa_visibility,
  is_anonymous boolean, language public.app_locale, last_message_at timestamptz,
  created_at timestamptz, can_answer boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select t.id, t.scope, t.mosque_id, t.sheikh_id, t.asker_id, t.assigned_to, t.title,
         t.status, t.visibility, t.is_anonymous, t.language, t.last_message_at, t.created_at,
         public.qa_can_answer_thread(t.id, auth.uid())
  from public.qa_threads t
  where t.id = p_thread and public.qa_can_view_thread(t.id, auth.uid());
$$;
revoke all on function public.qa_get_thread(uuid) from public;
grant execute on function public.qa_get_thread(uuid) to authenticated;

-- Messages of a thread (participant only).
create or replace function public.qa_thread_messages(p_thread uuid)
returns table (
  id uuid, sender_id uuid, sender_name text, body text, attachments jsonb,
  is_answer boolean, is_system boolean, created_at timestamptz, is_mine boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select m.id, m.sender_id, p.display_name, m.body, m.attachments, m.is_answer,
         m.is_system, m.created_at, (m.sender_id = auth.uid())
  from public.qa_messages m
  left join public.profiles p on p.id = m.sender_id
  where m.thread_id = p_thread
    and public.qa_can_view_thread(p_thread, auth.uid())
  order by m.created_at;
$$;
revoke all on function public.qa_thread_messages(uuid) from public;
grant execute on function public.qa_thread_messages(uuid) to authenticated;

-- Mosque imam/triage inbox.
create or replace function public.qa_mosque_inbox(p_mosque uuid)
returns table (
  id uuid, asker_name text, assigned_to uuid, title text, status public.qa_status,
  language public.app_locale, last_message_at timestamptz, created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select t.id,
         case when t.is_anonymous then null else p.display_name end,
         t.assigned_to, t.title, t.status, t.language, t.last_message_at, t.created_at
  from public.qa_threads t
  left join public.profiles p on p.id = t.asker_id
  where t.scope = 'mosque' and t.mosque_id = p_mosque
    and public.has_mosque_permission(p_mosque, auth.uid(), 'questions.triage')
  order by
    case t.status when 'submitted' then 0 when 'assigned' then 1 when 'in_progress' then 2
                  when 'follow_up' then 3 else 4 end,
    t.last_message_at desc;
$$;
revoke all on function public.qa_mosque_inbox(uuid) from public;
grant execute on function public.qa_mosque_inbox(uuid) to authenticated;

-- Independent sheikh inbox: assigned to me + open-pool claimable.
create or replace function public.qa_sheikh_inbox()
returns table (
  id uuid, asker_name text, title text, status public.qa_status,
  language public.app_locale, is_open_pool boolean,
  last_message_at timestamptz, created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select t.id,
         case when t.is_anonymous then null else p.display_name end,
         t.title, t.status, t.language,
         (t.sheikh_id is null) as is_open_pool,
         t.last_message_at, t.created_at
  from public.qa_threads t
  left join public.profiles p on p.id = t.asker_id
  where t.scope = 'independent'
    and public.qa_is_verified_sheikh(auth.uid())
    and (t.sheikh_id = auth.uid() or t.sheikh_id is null)
  order by (t.sheikh_id is null), t.last_message_at desc;
$$;
revoke all on function public.qa_sheikh_inbox() from public;
grant execute on function public.qa_sheikh_inbox() to authenticated;

-- My sheikh profile (for the apply/edit screen).
create or replace function public.my_sheikh_profile()
returns setof public.sheikh_profiles
language sql
stable
security definer
set search_path = public
as $$
  select * from public.sheikh_profiles where user_id = auth.uid();
$$;
revoke all on function public.my_sheikh_profile() from public;
grant execute on function public.my_sheikh_profile() to authenticated;

-- Platform staff: list sheikh applications for review.
create or replace function public.staff_list_sheikh_applications(p_limit int)
returns table (
  user_id       uuid,
  display_name  text,
  bio           text,
  qualifications text,
  ijazah_url    text,
  madhhab       text,
  approach      text,
  affiliation   text,
  languages     public.app_locale[],
  regions       text[],
  topics        text[],
  verification_status public.sheikh_status,
  created_at    timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select s.user_id, s.display_name, s.bio, s.qualifications, s.ijazah_url, s.madhhab,
         s.approach, s.affiliation, s.languages, s.regions, s.topics,
         s.verification_status, s.created_at
  from public.sheikh_profiles s
  where public.is_staff(auth.uid())
    and s.verification_status in ('pending', 'suspended')
  order by s.created_at
  limit greatest(1, least(coalesce(p_limit, 50), 200));
$$;
revoke all on function public.staff_list_sheikh_applications(int) from public;
grant execute on function public.staff_list_sheikh_applications(int) to authenticated;
