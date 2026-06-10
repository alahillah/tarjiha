-- ============================================================================
-- Feed Q&A — also notify the question author about top-level comments
-- ============================================================================
-- create_feed_comment notified the answering sheikh (top-level) and the parent
-- comment's author (replies) — but never the person who asked. If a community
-- member commented on your question, you heard nothing. Body-only change to
-- the (uuid, text, uuid, jsonb) signature from 20260619000003: the top-level
-- branch now also notifies the post author, unless they are the actor or the
-- assigned sheikh (who already got the first notification).
-- ============================================================================

create or replace function public.create_feed_comment(
  p_post_id           uuid,
  p_body              text,
  p_parent_comment_id uuid default null,
  p_attachments       jsonb default '[]'::jsonb
) returns public.feed_comments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_post          public.feed_posts;
  v_comment       public.feed_comments;
  v_actor         uuid := auth.uid();
  v_parent_author uuid;
  v_has_media boolean := p_attachments is not null
    and jsonb_typeof(p_attachments) = 'array'
    and jsonb_array_length(p_attachments) > 0;
begin
  if v_actor is null then raise exception 'auth required'; end if;
  if coalesce(trim(p_body), '') = '' and not v_has_media then
    raise exception 'body or attachments required';
  end if;

  select * into v_post from public.feed_posts where id = p_post_id;
  if not found then raise exception 'post not found'; end if;
  if v_post.status <> 'published' or not v_post.is_public or v_post.removed_at is not null then
    raise exception 'can only comment on published public posts';
  end if;

  if p_parent_comment_id is not null then
    select user_id into v_parent_author
      from public.feed_comments
     where id = p_parent_comment_id and post_id = p_post_id and deleted_at is null;
    if not found then
      raise exception 'parent comment not found in this post';
    end if;
  end if;

  insert into public.feed_comments (post_id, user_id, body, parent_comment_id)
  values (p_post_id, v_actor, nullif(trim(p_body), ''), p_parent_comment_id)
  returning * into v_comment;

  perform public._feed_insert_attachments('comment', v_comment.id, p_attachments);

  -- Route the conversation to the right people, deep-linking to the new node.
  if p_parent_comment_id is null then
    -- New top-level comment → tell the sheikh who answered (a doubt to address).
    if v_post.assigned_sheikh_id is not null and v_post.assigned_sheikh_id <> v_actor then
      perform public._feed_notify_user(
        v_post.assigned_sheikh_id, 'feed_comment',
        jsonb_build_object(
          'en', 'New comment on a question you answered',
          'ar', 'تعليق جديد على سؤال أجبت عنه',
          'ur', 'آپ کے جواب دیے گئے سوال پر نیا تبصرہ'),
        v_post.title,
        jsonb_build_object('postId', v_post.id::text, 'anchor', v_comment.id::text));
    end if;
    -- …and the question author (unless they are the actor or the sheikh above).
    if v_post.user_id <> v_actor and v_post.user_id is distinct from v_post.assigned_sheikh_id then
      perform public._feed_notify_user(
        v_post.user_id, 'feed_comment',
        jsonb_build_object(
          'en', 'New comment on your question',
          'ar', 'تعليق جديد على سؤالك',
          'ur', 'آپ کے سوال پر نیا تبصرہ'),
        v_post.title,
        jsonb_build_object('postId', v_post.id::text, 'anchor', v_comment.id::text));
    end if;
  else
    -- Reply → tell the parent comment's author (unless replying to themselves).
    if v_parent_author is not null and v_parent_author <> v_actor then
      perform public._feed_notify_user(
        v_parent_author, 'feed_reply',
        jsonb_build_object(
          'en', 'Someone replied to your comment',
          'ar', 'رد أحدهم على تعليقك',
          'ur', 'کسی نے آپ کے تبصرے کا جواب دیا'),
        v_post.title,
        jsonb_build_object('postId', v_post.id::text, 'anchor', v_comment.id::text));
    end if;
  end if;

  return v_comment;
end;
$$;

revoke all on function public.create_feed_comment(uuid, text, uuid, jsonb) from public;
grant execute on function public.create_feed_comment(uuid, text, uuid, jsonb) to authenticated;
