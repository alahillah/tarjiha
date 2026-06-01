-- ============================================================================
-- Ask the Imam — moderation actions (retract / correct / resolve reports)
-- ============================================================================
-- Closes the loop on published-answer quality: a published KB entry can be
-- corrected or retracted, and reports can be triaged by the publisher, a mosque
-- moderator (questions.moderate), or platform staff. Retraction = set visibility
-- to 'private' (hidden from every published query/list/search); no enum change.
-- ============================================================================

-- ---- who may moderate a given KB entry --------------------------------------
create or replace function public.qa_knowledge_can_moderate(p_knowledge uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.qa_knowledge k
    where k.id = p_knowledge
      and (
        k.published_by = p_user
        or k.sheikh_id = p_user
        or (k.mosque_id is not null
            and public.has_mosque_permission(k.mosque_id, p_user, 'questions.moderate'))
        or public.is_staff(p_user)
      )
  );
$$;
revoke all on function public.qa_knowledge_can_moderate(uuid, uuid) from public;
grant execute on function public.qa_knowledge_can_moderate(uuid, uuid) to authenticated;

-- ---- retract / republish a KB entry -----------------------------------------
create or replace function public.qa_knowledge_set_visibility(
  p_knowledge  uuid,
  p_visibility public.qa_visibility
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.qa_knowledge_can_moderate(p_knowledge, auth.uid()) then
    raise exception 'permission denied: cannot moderate this answer';
  end if;
  update public.qa_knowledge
     set visibility = p_visibility, updated_at = now()
   where id = p_knowledge;
end;
$$;
revoke all on function public.qa_knowledge_set_visibility(uuid, public.qa_visibility) from public;
grant execute on function public.qa_knowledge_set_visibility(uuid, public.qa_visibility) to authenticated;

-- ---- correct a published answer (search_vector auto-updates via trigger) -----
create or replace function public.qa_knowledge_edit(
  p_knowledge uuid,
  p_question  text,
  p_answer    text,
  p_madhhab   text          -- OPTIONAL
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.qa_knowledge_can_moderate(p_knowledge, auth.uid()) then
    raise exception 'permission denied: cannot moderate this answer';
  end if;
  if coalesce(trim(p_question), '') = '' or coalesce(trim(p_answer), '') = '' then
    raise exception 'question and answer required';
  end if;
  update public.qa_knowledge
     set question = trim(p_question),
         answer   = trim(p_answer),
         madhhab  = nullif(trim(p_madhhab), ''),
         updated_at = now()
   where id = p_knowledge;
end;
$$;
revoke all on function public.qa_knowledge_edit(uuid, text, text, text) from public;
grant execute on function public.qa_knowledge_edit(uuid, text, text, text) to authenticated;

-- ---- resolve a report (dismiss, or unpublish the offending content) ----------
create or replace function public.qa_resolve_report(
  p_report uuid,
  p_action text                       -- 'dismiss' | 'unpublish'
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.qa_reports;
  v_mosque uuid;
  v_thread uuid;
  v_allowed boolean := false;
begin
  select * into r from public.qa_reports where id = p_report;
  if not found then raise exception 'report not found'; end if;
  if coalesce(p_action, '') not in ('dismiss', 'unpublish') then
    raise exception 'invalid action';
  end if;

  -- authorise: staff always; otherwise must be able to moderate the target
  if public.is_staff(auth.uid()) then
    v_allowed := true;
  elsif r.target_type = 'knowledge' then
    v_allowed := public.qa_knowledge_can_moderate(r.target_id, auth.uid());
  elsif r.target_type = 'thread' then
    select mosque_id into v_mosque from public.qa_threads where id = r.target_id;
    v_allowed := v_mosque is not null
             and public.has_mosque_permission(v_mosque, auth.uid(), 'questions.moderate');
  elsif r.target_type = 'message' then
    select t.id, t.mosque_id into v_thread, v_mosque
      from public.qa_messages m join public.qa_threads t on t.id = m.thread_id
     where m.id = r.target_id;
    v_allowed := v_mosque is not null
             and public.has_mosque_permission(v_mosque, auth.uid(), 'questions.moderate');
  end if;
  if not v_allowed then raise exception 'permission denied: cannot moderate this report'; end if;

  if p_action = 'unpublish' then
    if r.target_type = 'knowledge' then
      update public.qa_knowledge set visibility = 'private', updated_at = now()
       where id = r.target_id;
    elsif r.target_type = 'thread' then
      update public.qa_threads set visibility = 'private' where id = r.target_id;
    elsif r.target_type = 'message' and v_thread is not null then
      update public.qa_threads set visibility = 'private' where id = v_thread;
    end if;
    update public.qa_reports set status = 'resolved' where id = p_report;
  else
    update public.qa_reports set status = 'dismissed' where id = p_report;
  end if;
end;
$$;
revoke all on function public.qa_resolve_report(uuid, text) from public;
grant execute on function public.qa_resolve_report(uuid, text) to authenticated;

-- ---- open reports the caller may act on (staff: all; else: knowledge they
-- ---- can moderate). Includes a short target preview for the queue UI. --------
create or replace function public.qa_list_reports(p_limit int)
returns table (
  id          uuid,
  target_type public.qa_report_target,
  target_id   uuid,
  reason      text,
  status      text,
  created_at  timestamptz,
  preview     text
)
language sql
stable
security definer
set search_path = public
as $$
  select r.id, r.target_type, r.target_id, r.reason, r.status, r.created_at,
         case
           when r.target_type = 'knowledge'
             then (select left(k.question, 140) from public.qa_knowledge k where k.id = r.target_id)
           when r.target_type = 'thread'
             then (select left(t.title, 140) from public.qa_threads t where t.id = r.target_id)
           when r.target_type = 'message'
             then (select left(m.body, 140) from public.qa_messages m where m.id = r.target_id)
         end
  from public.qa_reports r
  where r.status = 'open'
    and (
      public.is_staff(auth.uid())
      or (r.target_type = 'knowledge'
          and public.qa_knowledge_can_moderate(r.target_id, auth.uid()))
    )
  order by r.created_at desc
  limit greatest(1, least(coalesce(p_limit, 50), 200));
$$;
revoke all on function public.qa_list_reports(int) from public;
grant execute on function public.qa_list_reports(int) to authenticated;
