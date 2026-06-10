-- ============================================================================
-- Feed Q&A — fix pending_questions_count corruption on pool answers
-- ============================================================================
-- pending_questions_count tracks a sheikh's *directly assigned* pending
-- questions: create_feed_post increments it only when p_assigned_sheikh_id is
-- set. But submit_feed_answer decremented `coalesce(v_post.assigned_sheikh_id,
-- v_caller)` — so answering an *unassigned pool* question (where nothing was
-- ever incremented) wrongly decremented the answering sheikh's counter for
-- their still-pending assigned questions. That under-counted the feed banner,
-- the workload shown in the ask-screen sheikh picker, and the ordering of
-- list_available_sheikhs.
--
-- Body-only change to submit_feed_answer (same signature as
-- 20260618000005_feed_rpcs_v2): decrement only when the post was assigned.
-- Ends with a one-time repair recomputing every counter from feed_posts.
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

-- ---- one-time repair: recompute every counter from the source of truth ------
update public.sheikh_profiles sp
   set pending_questions_count = (
     select count(*)::int
       from public.feed_posts fp
      where fp.assigned_sheikh_id = sp.user_id
        and fp.status = 'pending_sheikh'
   );
