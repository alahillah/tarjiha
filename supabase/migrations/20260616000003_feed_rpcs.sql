-- ============================================================================
-- Feed Q&A — RPCs (the write path; all SECURITY DEFINER)
-- ============================================================================
-- Mirrors the events/announcements RPC conventions: validate permission,
-- mutate, audit, enqueue notifications.
-- ============================================================================

-- ============================================================================
-- Sheikh management
-- ============================================================================

-- ---- apply_sheikh -----------------------------------------------------------
create or replace function public.apply_sheikh(
  p_display_name   text,
  p_specialization jsonb
) returns public.sheikh_profiles
language plpgsql
security definer
set search_path = public
as $$
declare v_row public.sheikh_profiles;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  if coalesce(trim(p_display_name), '') = '' then
    raise exception 'display_name required';
  end if;

  insert into public.sheikh_profiles
    (user_id, display_name, specialization, verification_status)
  values
    (auth.uid(), trim(p_display_name),
     coalesce(p_specialization, '{}'::jsonb), 'pending')
  on conflict (user_id) do update set
    display_name   = excluded.display_name,
    specialization = excluded.specialization,
    -- re-applying resets a rejected profile back to pending
    verification_status = case
      when public.sheikh_profiles.verification_status = 'verified' then 'verified'
      else 'pending'
    end::public.sheikh_verification_status
  returning * into v_row;

  perform public.audit('sheikh.applied', null, v_row.user_id, '{}'::jsonb);
  return v_row;
end;
$$;

revoke all on function public.apply_sheikh(text, jsonb) from public;
grant execute on function public.apply_sheikh(text, jsonb) to authenticated;

-- ---- staff_verify_sheikh ----------------------------------------------------
create or replace function public.staff_verify_sheikh(
  p_user_id uuid,
  p_approve boolean,
  p_notes   text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_row public.sheikh_profiles;
begin
  perform public._require_staff();

  select * into v_row from public.sheikh_profiles where user_id = p_user_id for update;
  if not found then raise exception 'sheikh not found'; end if;

  update public.sheikh_profiles
     set verification_status = case when p_approve
           then 'verified'::public.sheikh_verification_status
           else 'rejected'::public.sheikh_verification_status end,
         verified_by = auth.uid(),
         verified_at = now()
   where user_id = p_user_id;

  perform public.audit(
    case when p_approve then 'sheikh.verified' else 'sheikh.rejected' end,
    null, p_user_id,
    jsonb_build_object('notes', nullif(trim(coalesce(p_notes, '')), ''))
  );
end;
$$;

revoke all on function public.staff_verify_sheikh(uuid, boolean, text) from public;
grant execute on function public.staff_verify_sheikh(uuid, boolean, text) to authenticated;

-- ---- list_available_sheikhs -------------------------------------------------
create or replace function public.list_available_sheikhs()
returns table (
  user_id                 uuid,
  display_name            text,
  specialization          jsonb,
  pending_questions_count int
)
language sql
stable
security definer
set search_path = public
as $$
  select sp.user_id, sp.display_name, sp.specialization,
         sp.pending_questions_count
    from public.sheikh_profiles sp
   where sp.verification_status = 'verified'
     and sp.available_to_answer
   order by sp.pending_questions_count asc, sp.display_name asc;
$$;

revoke all on function public.list_available_sheikhs() from public;
grant execute on function public.list_available_sheikhs() to authenticated;

-- ---- update_sheikh_availability ---------------------------------------------
create or replace function public.update_sheikh_availability(
  p_available boolean
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'auth required'; end if;

  update public.sheikh_profiles
     set available_to_answer = p_available
   where user_id = auth.uid()
     and verification_status = 'verified';

  if not found then
    raise exception 'not a verified sheikh';
  end if;
end;
$$;

revoke all on function public.update_sheikh_availability(boolean) from public;
grant execute on function public.update_sheikh_availability(boolean) to authenticated;

-- ============================================================================
-- Feed posts
-- ============================================================================

-- ---- internal: enqueue a user-targeted feed notification --------------------
create or replace function public._feed_notify_user(
  p_user   uuid,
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
    (null, p_kind, 'user', p_user, p_title, p_body, coalesce(p_data, '{}'::jsonb), auth.uid());
end;
$$;

revoke all on function public._feed_notify_user(uuid, public.notif_kind, jsonb, jsonb, jsonb) from public;

-- ---- create_feed_post -------------------------------------------------------
create or replace function public.create_feed_post(
  p_title              jsonb,
  p_body               jsonb,
  p_category_id        uuid,
  p_assigned_sheikh_id uuid,
  p_is_public          boolean,
  p_language           public.app_locale
) returns public.feed_posts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_post public.feed_posts;
  v_sheikh public.sheikh_profiles;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  if p_title is null or p_title = '{}'::jsonb then
    raise exception 'title required';
  end if;

  -- Validate sheikh if specified
  if p_assigned_sheikh_id is not null then
    select * into v_sheikh from public.sheikh_profiles
     where user_id = p_assigned_sheikh_id;
    if not found then raise exception 'sheikh not found'; end if;
    if v_sheikh.verification_status <> 'verified' then
      raise exception 'sheikh is not verified';
    end if;
    if not v_sheikh.available_to_answer then
      raise exception 'sheikh is not available';
    end if;
  end if;

  -- Validate category if specified
  if p_category_id is not null then
    if not exists (select 1 from public.feed_categories where id = p_category_id) then
      raise exception 'category not found';
    end if;
  end if;

  insert into public.feed_posts
    (user_id, title, body, status, is_public, assigned_sheikh_id,
     category_id, language)
  values
    (auth.uid(), p_title, coalesce(p_body, '{}'::jsonb),
     'pending_sheikh', coalesce(p_is_public, true),
     p_assigned_sheikh_id, p_category_id,
     coalesce(p_language, 'en'))
  returning * into v_post;

  -- Increment assigned sheikh's queue count
  if p_assigned_sheikh_id is not null then
    update public.sheikh_profiles
       set pending_questions_count = pending_questions_count + 1
     where user_id = p_assigned_sheikh_id;

    -- Notify the assigned sheikh
    perform public._feed_notify_user(
      p_assigned_sheikh_id,
      'feed_question',
      jsonb_build_object('en', 'New question', 'ar', 'سؤال جديد', 'ur', 'نیا سوال'),
      p_title,
      jsonb_build_object('postId', v_post.id::text)
    );
  end if;

  perform public.audit('feed_post.created', null, v_post.id, '{}'::jsonb);
  return v_post;
end;
$$;

revoke all on function public.create_feed_post(jsonb, jsonb, uuid, uuid, boolean, public.app_locale) from public;
grant execute on function public.create_feed_post(jsonb, jsonb, uuid, uuid, boolean, public.app_locale) to authenticated;

-- ---- submit_feed_answer -----------------------------------------------------
create or replace function public.submit_feed_answer(
  p_post_id    uuid,
  p_body       text,
  p_audio_path text
) returns public.feed_answers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_post   public.feed_posts;
  v_answer public.feed_answers;
  v_caller uuid := auth.uid();
begin
  if v_caller is null then raise exception 'auth required'; end if;
  if coalesce(trim(p_body), '') = '' and coalesce(trim(p_audio_path), '') = '' then
    raise exception 'body or audio_path required';
  end if;

  select * into v_post from public.feed_posts where id = p_post_id for update;
  if not found then raise exception 'post not found'; end if;
  if v_post.status <> 'pending_sheikh' then
    raise exception 'post already answered';
  end if;

  -- Caller must be the assigned sheikh, or any verified sheikh if unassigned
  if v_post.assigned_sheikh_id is not null then
    if v_post.assigned_sheikh_id <> v_caller and not public.is_staff(v_caller) then
      raise exception 'not assigned to this post';
    end if;
  else
    -- Shared pool: any verified+available sheikh can answer
    if not exists (
      select 1 from public.sheikh_profiles sp
      where sp.user_id = v_caller
        and sp.verification_status = 'verified'
    ) and not public.is_staff(v_caller) then
      raise exception 'not a verified sheikh';
    end if;
    -- Claim the post
    update public.feed_posts set assigned_sheikh_id = v_caller where id = p_post_id;
  end if;

  -- Insert answer
  insert into public.feed_answers
    (post_id, sheikh_id, body, audio_path,
     transcript_status)
  values
    (p_post_id, v_caller,
     nullif(trim(p_body), ''),
     nullif(trim(p_audio_path), ''),
     case when nullif(trim(p_audio_path), '') is not null
       then 'pending'::public.transcript_status
       else null end)
  returning * into v_answer;

  -- Update post status
  update public.feed_posts
     set status = case when is_public
           then 'published'::public.feed_post_status
           else 'answered_private'::public.feed_post_status end,
         answered_at = now(),
         assigned_sheikh_id = coalesce(assigned_sheikh_id, v_caller)
   where id = p_post_id;

  -- Decrement sheikh's queue count
  update public.sheikh_profiles
     set pending_questions_count = greatest(0, pending_questions_count - 1)
   where user_id = coalesce(v_post.assigned_sheikh_id, v_caller);

  -- Notify post author
  perform public._feed_notify_user(
    v_post.user_id,
    'feed_answer',
    jsonb_build_object('en', 'Your question was answered', 'ar', 'تم الرد على سؤالك', 'ur', 'آپ کے سوال کا جواب آ گیا'),
    v_post.title,
    jsonb_build_object('postId', v_post.id::text)
  );

  perform public.audit('feed_answer.created', null, v_answer.id, '{}'::jsonb);
  return v_answer;
end;
$$;

revoke all on function public.submit_feed_answer(uuid, text, text) from public;
grant execute on function public.submit_feed_answer(uuid, text, text) to authenticated;

-- ---- toggle_post_visibility -------------------------------------------------
create or replace function public.toggle_post_visibility(
  p_post_id  uuid,
  p_is_public boolean
) returns public.feed_posts
language plpgsql
security definer
set search_path = public
as $$
declare v_post public.feed_posts;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;

  select * into v_post from public.feed_posts where id = p_post_id for update;
  if not found then raise exception 'post not found'; end if;
  if v_post.user_id <> auth.uid() then
    raise exception 'not the post author';
  end if;

  update public.feed_posts
     set is_public = p_is_public,
         status = case
           when v_post.status = 'pending_sheikh' then 'pending_sheikh'
           when p_is_public then 'published'
           else 'answered_private'
         end::public.feed_post_status
   where id = p_post_id
  returning * into v_post;

  perform public.audit('feed_post.visibility_changed', null, p_post_id,
    jsonb_build_object('is_public', p_is_public));
  return v_post;
end;
$$;

revoke all on function public.toggle_post_visibility(uuid, boolean) from public;
grant execute on function public.toggle_post_visibility(uuid, boolean) to authenticated;

-- ============================================================================
-- Comments
-- ============================================================================

-- ---- create_feed_comment ----------------------------------------------------
create or replace function public.create_feed_comment(
  p_post_id           uuid,
  p_body              text,
  p_parent_comment_id uuid default null
) returns public.feed_comments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_post    public.feed_posts;
  v_comment public.feed_comments;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  if coalesce(trim(p_body), '') = '' then raise exception 'body required'; end if;

  select * into v_post from public.feed_posts where id = p_post_id;
  if not found then raise exception 'post not found'; end if;
  if v_post.status <> 'published' or not v_post.is_public then
    raise exception 'can only comment on published public posts';
  end if;

  -- Validate parent comment belongs to the same post
  if p_parent_comment_id is not null then
    if not exists (
      select 1 from public.feed_comments
      where id = p_parent_comment_id and post_id = p_post_id
    ) then
      raise exception 'parent comment not found in this post';
    end if;
  end if;

  insert into public.feed_comments (post_id, user_id, body, parent_comment_id)
  values (p_post_id, auth.uid(), trim(p_body), p_parent_comment_id)
  returning * into v_comment;

  return v_comment;
end;
$$;

revoke all on function public.create_feed_comment(uuid, text, uuid) from public;
grant execute on function public.create_feed_comment(uuid, text, uuid) to authenticated;

-- ---- delete_feed_comment ----------------------------------------------------
create or replace function public.delete_feed_comment(
  p_comment_id uuid
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_comment public.feed_comments;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;

  select * into v_comment from public.feed_comments where id = p_comment_id;
  if not found then raise exception 'comment not found'; end if;

  if v_comment.user_id <> auth.uid() and not public.is_staff(auth.uid()) then
    raise exception 'not the comment author';
  end if;

  delete from public.feed_comments where id = p_comment_id;

  perform public.audit('feed_comment.deleted', null, p_comment_id, '{}'::jsonb);
end;
$$;

revoke all on function public.delete_feed_comment(uuid) from public;
grant execute on function public.delete_feed_comment(uuid) to authenticated;

-- ============================================================================
-- Read RPCs (avoid heavy RLS joins for list views)
-- ============================================================================

-- ---- list_feed_posts --------------------------------------------------------
create or replace function public.list_feed_posts(
  p_category_id uuid    default null,
  p_cursor      timestamptz default null,
  p_limit       int     default 20
) returns table (
  id                  uuid,
  user_id             uuid,
  author_name         text,
  title               jsonb,
  body                jsonb,
  status              public.feed_post_status,
  category_id         uuid,
  category_name       jsonb,
  assigned_sheikh_id  uuid,
  sheikh_name         text,
  answer_preview      text,
  comment_count       bigint,
  language            public.app_locale,
  created_at          timestamptz,
  answered_at         timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    fp.id, fp.user_id,
    coalesce(p.display_name, '') as author_name,
    fp.title, fp.body, fp.status,
    fp.category_id,
    fc.name as category_name,
    fp.assigned_sheikh_id,
    coalesce(sp.display_name, '') as sheikh_name,
    left(fa.body, 200) as answer_preview,
    (select count(*) from public.feed_comments c where c.post_id = fp.id) as comment_count,
    fp.language,
    fp.created_at,
    fp.answered_at
  from public.feed_posts fp
  left join public.profiles      p  on p.id  = fp.user_id
  left join public.feed_categories fc on fc.id = fp.category_id
  left join public.sheikh_profiles sp on sp.user_id = fp.assigned_sheikh_id
  left join public.feed_answers    fa on fa.post_id = fp.id
  where fp.status = 'published' and fp.is_public
    and (p_category_id is null or fp.category_id = p_category_id)
    and (p_cursor is null or fp.created_at < p_cursor)
  order by fp.created_at desc
  limit greatest(1, least(p_limit, 50));
$$;

revoke all on function public.list_feed_posts(uuid, timestamptz, int) from public;
grant execute on function public.list_feed_posts(uuid, timestamptz, int) to authenticated;

-- ---- get_feed_post_detail ---------------------------------------------------
create or replace function public.get_feed_post_detail(p_post_id uuid)
returns table (
  id                  uuid,
  user_id             uuid,
  author_name         text,
  title               jsonb,
  body                jsonb,
  status              public.feed_post_status,
  is_public           boolean,
  category_id         uuid,
  category_name       jsonb,
  assigned_sheikh_id  uuid,
  sheikh_name         text,
  sheikh_specialization jsonb,
  language            public.app_locale,
  created_at          timestamptz,
  answered_at         timestamptz,
  answer_id           uuid,
  answer_body         text,
  answer_audio_path   text,
  answer_transcript   text,
  answer_transcript_status public.transcript_status,
  answer_created_at   timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_post public.feed_posts;
  v_caller uuid := auth.uid();
begin
  select * into v_post from public.feed_posts where feed_posts.id = p_post_id;
  if not found then raise exception 'post not found'; end if;

  -- Access check: published+public, own post, assigned sheikh, staff
  if not (
    (v_post.status = 'published' and v_post.is_public)
    or v_post.user_id = v_caller
    or v_post.assigned_sheikh_id = v_caller
    or (v_post.assigned_sheikh_id is null and v_post.status = 'pending_sheikh'
        and exists (select 1 from public.sheikh_profiles sp
                    where sp.user_id = v_caller and sp.verification_status = 'verified'))
    or public.is_staff(v_caller)
  ) then
    raise exception 'access denied';
  end if;

  return query
    select
      fp.id, fp.user_id,
      coalesce(p.display_name, '') as author_name,
      fp.title, fp.body, fp.status, fp.is_public,
      fp.category_id,
      fc.name as category_name,
      fp.assigned_sheikh_id,
      coalesce(sp.display_name, '') as sheikh_name,
      sp.specialization as sheikh_specialization,
      fp.language,
      fp.created_at,
      fp.answered_at,
      fa.id as answer_id,
      fa.body as answer_body,
      fa.audio_path as answer_audio_path,
      fa.transcript as answer_transcript,
      fa.transcript_status as answer_transcript_status,
      fa.created_at as answer_created_at
    from public.feed_posts fp
    left join public.profiles      p  on p.id  = fp.user_id
    left join public.feed_categories fc on fc.id = fp.category_id
    left join public.sheikh_profiles sp on sp.user_id = fp.assigned_sheikh_id
    left join public.feed_answers    fa on fa.post_id = fp.id
    where fp.id = p_post_id;
end;
$$;

revoke all on function public.get_feed_post_detail(uuid) from public;
grant execute on function public.get_feed_post_detail(uuid) to authenticated;

-- ---- list_my_feed_posts -----------------------------------------------------
create or replace function public.list_my_feed_posts(
  p_status public.feed_post_status default null,
  p_limit  int default 50
) returns table (
  id                  uuid,
  title               jsonb,
  status              public.feed_post_status,
  is_public           boolean,
  category_name       jsonb,
  assigned_sheikh_id  uuid,
  sheikh_name         text,
  answer_preview      text,
  comment_count       bigint,
  language            public.app_locale,
  created_at          timestamptz,
  answered_at         timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    fp.id, fp.title, fp.status, fp.is_public,
    fc.name as category_name,
    fp.assigned_sheikh_id,
    coalesce(sp.display_name, '') as sheikh_name,
    left(fa.body, 200) as answer_preview,
    (select count(*) from public.feed_comments c where c.post_id = fp.id) as comment_count,
    fp.language, fp.created_at, fp.answered_at
  from public.feed_posts fp
  left join public.feed_categories fc on fc.id = fp.category_id
  left join public.sheikh_profiles sp on sp.user_id = fp.assigned_sheikh_id
  left join public.feed_answers    fa on fa.post_id = fp.id
  where fp.user_id = auth.uid()
    and (p_status is null or fp.status = p_status)
  order by fp.created_at desc
  limit greatest(1, least(p_limit, 100));
$$;

revoke all on function public.list_my_feed_posts(public.feed_post_status, int) from public;
grant execute on function public.list_my_feed_posts(public.feed_post_status, int) to authenticated;

-- ---- list_sheikh_queue ------------------------------------------------------
create or replace function public.list_sheikh_queue(
  p_limit int default 50
) returns table (
  id                  uuid,
  user_id             uuid,
  author_name         text,
  title               jsonb,
  body                jsonb,
  category_name       jsonb,
  assigned_sheikh_id  uuid,
  language            public.app_locale,
  created_at          timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_caller uuid := auth.uid();
begin
  if v_caller is null then raise exception 'auth required'; end if;

  -- Must be a verified sheikh
  if not exists (
    select 1 from public.sheikh_profiles sp
    where sp.user_id = v_caller and sp.verification_status = 'verified'
  ) then
    raise exception 'not a verified sheikh';
  end if;

  return query
    select
      fp.id, fp.user_id,
      coalesce(p.display_name, '') as author_name,
      fp.title, fp.body,
      fc.name as category_name,
      fp.assigned_sheikh_id,
      fp.language,
      fp.created_at
    from public.feed_posts fp
    left join public.profiles        p  on p.id  = fp.user_id
    left join public.feed_categories fc on fc.id = fp.category_id
    where fp.status = 'pending_sheikh'
      and (fp.assigned_sheikh_id = v_caller or fp.assigned_sheikh_id is null)
    order by fp.created_at asc
    limit greatest(1, least(p_limit, 100));
end;
$$;

revoke all on function public.list_sheikh_queue(int) from public;
grant execute on function public.list_sheikh_queue(int) to authenticated;

-- ---- list_post_comments -----------------------------------------------------
create or replace function public.list_post_comments(
  p_post_id uuid
) returns table (
  id                uuid,
  user_id           uuid,
  author_name       text,
  body              text,
  parent_comment_id uuid,
  created_at        timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_post public.feed_posts;
begin
  select * into v_post from public.feed_posts where feed_posts.id = p_post_id;
  if not found then raise exception 'post not found'; end if;

  -- Access check: same as get_feed_post_detail
  if not (
    (v_post.status = 'published' and v_post.is_public)
    or v_post.user_id = auth.uid()
    or v_post.assigned_sheikh_id = auth.uid()
    or public.is_staff(auth.uid())
  ) then
    raise exception 'access denied';
  end if;

  return query
    select
      c.id, c.user_id,
      coalesce(p.display_name, '') as author_name,
      c.body, c.parent_comment_id, c.created_at
    from public.feed_comments c
    left join public.profiles p on p.id = c.user_id
    where c.post_id = p_post_id
    order by c.created_at asc;
end;
$$;

revoke all on function public.list_post_comments(uuid) from public;
grant execute on function public.list_post_comments(uuid) to authenticated;
