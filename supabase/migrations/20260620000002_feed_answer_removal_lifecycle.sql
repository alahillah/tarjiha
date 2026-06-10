-- ============================================================================
-- Feed Q&A — removing an answer reopens the question
-- ============================================================================
-- When staff removed an answer, the post kept status published/answered_private
-- with a soft-deleted answer underneath: it stayed in the public feed wearing
-- the sheikh's name, and nobody could re-answer because submit_feed_answer
-- requires status = 'pending_sheikh' — and even then the tombstone row would
-- collide with feed_answers_one_per_post. The question was stuck answerless.
--
-- New lifecycle:
--   • remove answer  → post reverts to pending_sheikh (back in the queue;
--                      assigned counter re-incremented)
--   • restore answer → post re-publishes per its is_public flag (counter back)
--   • re-answer      → submit_feed_answer purges the tombstone first, so the
--                      fresh INSERT satisfies the unique constraint and the
--                      AFTER INSERT transcribe trigger fires normally
-- Ends with a one-time repair for already-stuck posts + counter recompute.
-- ============================================================================

-- ============================================================================
-- staff_moderate_feed_content — answer remove/restore drives the post status
-- (post + comment branches identical to 20260619000003_feed_post_removal)
-- ============================================================================
create or replace function public.staff_moderate_feed_content(
  p_content_type public.feed_content_type,
  p_content_id   uuid,
  p_action       text,            -- 'remove' | 'restore' | 'dismiss'
  p_notes        text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_remove   boolean := p_action = 'remove';
  v_restore  boolean := p_action = 'restore';
  v_post_id  uuid;
  v_assigned uuid;
begin
  perform public._require_staff();
  if p_action not in ('remove', 'restore', 'dismiss') then
    raise exception 'invalid action' using errcode = '22023';
  end if;

  if p_content_type = 'comment' then
    if v_remove then
      update public.feed_comments
         set deleted_at = now(), deleted_by = auth.uid(), removed_reason = 'moderator'
       where id = p_content_id;
      update public.feed_attachments set deleted_at = now()
       where owner_type = 'comment' and owner_id = p_content_id and deleted_at is null;
    elsif v_restore then
      update public.feed_comments
         set deleted_at = null, deleted_by = null, removed_reason = null
       where id = p_content_id;
      update public.feed_attachments set deleted_at = null
       where owner_type = 'comment' and owner_id = p_content_id;
    end if;

  elsif p_content_type = 'answer' then
    select post_id into v_post_id from public.feed_answers where id = p_content_id;

    if v_remove then
      update public.feed_answers
         set deleted_at = now(), deleted_by = auth.uid(), removed_reason = 'moderator'
       where id = p_content_id;
      update public.feed_attachments set deleted_at = now()
       where owner_type = 'answer' and owner_id = p_content_id and deleted_at is null;

      -- Reopen the question so it can be answered again.
      update public.feed_posts
         set status = 'pending_sheikh'::public.feed_post_status,
             answered_at = null
       where id = v_post_id
         and status <> 'pending_sheikh'::public.feed_post_status
      returning assigned_sheikh_id into v_assigned;
      if found and v_assigned is not null then
        update public.sheikh_profiles
           set pending_questions_count = pending_questions_count + 1
         where user_id = v_assigned;
      end if;

    elsif v_restore then
      update public.feed_answers
         set deleted_at = null, deleted_by = null, removed_reason = null
       where id = p_content_id;
      update public.feed_attachments set deleted_at = null
       where owner_type = 'answer' and owner_id = p_content_id;

      -- Close the question again (no-op if it was already re-answered, since
      -- re-answering purges the tombstone and re-publishes the post).
      update public.feed_posts
         set status = case when is_public
               then 'published'::public.feed_post_status
               else 'answered_private'::public.feed_post_status end,
             answered_at = coalesce(answered_at, now())
       where id = v_post_id
         and status = 'pending_sheikh'::public.feed_post_status
      returning assigned_sheikh_id into v_assigned;
      if found and v_assigned is not null then
        update public.sheikh_profiles
           set pending_questions_count = greatest(0, pending_questions_count - 1)
         where user_id = v_assigned;
      end if;
    end if;

  elsif p_content_type = 'post' then
    if v_remove then
      update public.feed_posts
         set removed_at = now(), removed_by = auth.uid()
       where id = p_content_id;
    elsif v_restore then
      update public.feed_posts
         set removed_at = null, removed_by = null
       where id = p_content_id;
    end if;
  end if;

  update public.feed_reports
     set status = case when p_action = 'dismiss'
           then 'dismissed'::public.feed_report_status
           else 'resolved'::public.feed_report_status end,
         resolver_id = auth.uid(),
         resolver_notes = nullif(trim(coalesce(p_notes, '')), ''),
         resolved_at = now()
   where content_type = p_content_type and content_id = p_content_id and status = 'open';

  perform public.audit('feed_content.moderated', null, p_content_id,
    jsonb_build_object('type', p_content_type, 'action', p_action));
end;
$$;

revoke all on function public.staff_moderate_feed_content(public.feed_content_type, uuid, text, text) from public;
grant execute on function public.staff_moderate_feed_content(public.feed_content_type, uuid, text, text) to authenticated;

-- ============================================================================
-- submit_feed_answer — purge a moderation tombstone before re-answering
-- (otherwise identical to 20260619000002_feed_pool_counter_fix)
-- ============================================================================
create or replace function public.submit_feed_answer(
  p_post_id     uuid,
  p_body        text,
  p_audio_path  text,
  p_attachments jsonb default '[]'::jsonb
) returns public.feed_answers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_post     public.feed_posts;
  v_answer   public.feed_answers;
  v_caller   uuid := auth.uid();
  v_has_media boolean := p_attachments is not null
    and jsonb_typeof(p_attachments) = 'array'
    and jsonb_array_length(p_attachments) > 0;
begin
  if v_caller is null then raise exception 'auth required'; end if;
  if coalesce(trim(p_body), '') = '' and coalesce(trim(p_audio_path), '') = '' and not v_has_media then
    raise exception 'body, audio_path or attachments required';
  end if;

  select * into v_post from public.feed_posts where id = p_post_id for update;
  if not found then raise exception 'post not found'; end if;
  if v_post.status <> 'pending_sheikh' then raise exception 'post already answered'; end if;

  if v_post.assigned_sheikh_id is not null then
    if v_post.assigned_sheikh_id <> v_caller and not public.is_staff(v_caller) then
      raise exception 'not assigned to this post';
    end if;
  else
    if not exists (
      select 1 from public.sheikh_profiles sp
      where sp.user_id = v_caller and sp.verification_status = 'verified'
    ) and not public.is_staff(v_caller) then
      raise exception 'not a verified sheikh';
    end if;
    update public.feed_posts set assigned_sheikh_id = v_caller where id = p_post_id;
  end if;

  -- A moderation-removed answer leaves a soft-deleted tombstone that would
  -- collide with feed_answers_one_per_post. Purge it: the audit log keeps the
  -- moderation history, and a fresh INSERT lets the transcribe trigger fire.
  delete from public.feed_answers
   where post_id = p_post_id and deleted_at is not null;

  insert into public.feed_answers
    (post_id, sheikh_id, body, audio_path, transcript_status)
  values
    (p_post_id, v_caller, nullif(trim(p_body), ''), nullif(trim(p_audio_path), ''),
     case when nullif(trim(p_audio_path), '') is not null
       then 'pending'::public.transcript_status else null end)
  returning * into v_answer;

  perform public._feed_insert_attachments('answer', v_answer.id, p_attachments);

  update public.feed_posts
     set status = case when is_public then 'published'::public.feed_post_status
                       else 'answered_private'::public.feed_post_status end,
         answered_at = now(),
         assigned_sheikh_id = coalesce(assigned_sheikh_id, v_caller)
   where id = p_post_id;

  -- The counter only ever counted direct assignments, so only an answer to a
  -- directly-assigned question may decrement it. Pool answers never touched it.
  if v_post.assigned_sheikh_id is not null then
    update public.sheikh_profiles
       set pending_questions_count = greatest(0, pending_questions_count - 1)
     where user_id = v_post.assigned_sheikh_id;
  end if;

  perform public._feed_notify_user(
    v_post.user_id, 'feed_answer',
    jsonb_build_object('en', 'Your question was answered', 'ar', 'تم الرد على سؤالك', 'ur', 'آپ کے سوال کا جواب آ گیا'),
    v_post.title, jsonb_build_object('postId', v_post.id::text));

  perform public.audit('feed_answer.created', null, v_answer.id, '{}'::jsonb);
  return v_answer;
end;
$$;

revoke all on function public.submit_feed_answer(uuid, text, text, jsonb) from public;
grant execute on function public.submit_feed_answer(uuid, text, text, jsonb) to authenticated;

-- ---- one-time repair: reopen questions stuck answered-but-removed -----------
update public.feed_posts fp
   set status = 'pending_sheikh'::public.feed_post_status,
       answered_at = null
  from public.feed_answers fa
 where fa.post_id = fp.id
   and fa.deleted_at is not null
   and fp.status <> 'pending_sheikh'::public.feed_post_status;

-- …and recompute the counters those posts now affect.
update public.sheikh_profiles sp
   set pending_questions_count = (
     select count(*)::int
       from public.feed_posts fp
      where fp.assigned_sheikh_id = sp.user_id
        and fp.status = 'pending_sheikh'
   );
