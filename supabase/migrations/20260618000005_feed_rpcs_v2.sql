-- ============================================================================
-- Feed Q&A — RPCs v2: media attachments, soft-delete, threaded reads
-- ============================================================================
-- Extends the write RPCs to accept media, turns comment deletion into a
-- soft-delete (preserving the tree), and adds list_post_thread + media-aware
-- read RPCs. Signatures that gain a column or param are DROPped then recreated
-- with a trailing DEFAULT, so the currently-live app (which omits the new arg)
-- still resolves to the single new function — no overload ambiguity.
-- ============================================================================

-- ---- internal: insert attachment rows from a client jsonb array -------------
-- Each element: { kind, path, mime?, width?, height?, duration_ms?, poster_path?, size_bytes? }
create or replace function public._feed_insert_attachments(
  p_owner_type  public.feed_content_type,
  p_owner_id    uuid,
  p_attachments jsonb
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare a jsonb; i int := 0;
begin
  if p_attachments is null or jsonb_typeof(p_attachments) <> 'array' then return; end if;
  for a in select * from jsonb_array_elements(p_attachments)
  loop
    exit when i >= 10;  -- hard cap per content item
    continue when coalesce(a->>'path', '') = ''
              or coalesce(a->>'kind', '') not in ('image', 'video');
    insert into public.feed_attachments
      (owner_type, owner_id, kind, storage_path, mime, width, height,
       duration_ms, poster_path, size_bytes, sort_order)
    values
      (p_owner_type, p_owner_id, (a->>'kind')::public.feed_attach_kind, a->>'path',
       a->>'mime', (a->>'width')::int, (a->>'height')::int, (a->>'duration_ms')::int,
       nullif(a->>'poster_path', ''), (a->>'size_bytes')::int, i);
    i := i + 1;
  end loop;
end;
$$;

revoke all on function public._feed_insert_attachments(public.feed_content_type, uuid, jsonb) from public;

-- ---- internal: embed a content item's active attachments as jsonb ------------
create or replace function public._feed_attachments_json(
  p_owner_type public.feed_content_type,
  p_owner_id   uuid
) returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', a.id, 'kind', a.kind, 'storage_path', a.storage_path, 'mime', a.mime,
      'width', a.width, 'height', a.height, 'duration_ms', a.duration_ms,
      'poster_path', a.poster_path
    ) order by a.sort_order
  ), '[]'::jsonb)
  from public.feed_attachments a
  where a.owner_type = p_owner_type and a.owner_id = p_owner_id
    and a.deleted_at is null;
$$;

revoke all on function public._feed_attachments_json(public.feed_content_type, uuid) from public;

-- ---- internal: first attachment preview (for Home cards) --------------------
create or replace function public._feed_media_preview(
  p_owner_type public.feed_content_type,
  p_owner_id   uuid
) returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'kind', a.kind, 'storage_path', a.storage_path, 'poster_path', a.poster_path
  )
  from public.feed_attachments a
  where a.owner_type = p_owner_type and a.owner_id = p_owner_id
    and a.deleted_at is null
  order by a.sort_order
  limit 1;
$$;

revoke all on function public._feed_media_preview(public.feed_content_type, uuid) from public;

-- ---- internal: stable tree sort key (scholar-first, then newest-first) -------
create or replace function public._thread_sort_key(
  p_is_sheikh boolean,
  p_ts        timestamptz,
  p_id        uuid
) returns text
language sql
immutable
as $$
  select (case when p_is_sheikh then '0' else '1' end)
      || lpad((9223372036854775807 - (extract(epoch from p_ts) * 1000)::bigint)::text, 19, '0')
      || p_id::text;
$$;

-- ============================================================================
-- create_feed_post — now accepts question media
-- ============================================================================
drop function if exists public.create_feed_post(jsonb, jsonb, uuid, uuid, boolean, public.app_locale);

create or replace function public.create_feed_post(
  p_title              jsonb,
  p_body               jsonb,
  p_category_id        uuid,
  p_assigned_sheikh_id uuid,
  p_is_public          boolean,
  p_language           public.app_locale,
  p_attachments        jsonb default '[]'::jsonb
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

  if p_assigned_sheikh_id is not null then
    select * into v_sheikh from public.sheikh_profiles where user_id = p_assigned_sheikh_id;
    if not found then raise exception 'sheikh not found'; end if;
    if v_sheikh.verification_status <> 'verified' then raise exception 'sheikh is not verified'; end if;
    if not v_sheikh.available_to_answer then raise exception 'sheikh is not available'; end if;
  end if;

  if p_category_id is not null then
    if not exists (select 1 from public.feed_categories where id = p_category_id) then
      raise exception 'category not found';
    end if;
  end if;

  insert into public.feed_posts
    (user_id, title, body, status, is_public, assigned_sheikh_id, category_id, language)
  values
    (auth.uid(), p_title, coalesce(p_body, '{}'::jsonb), 'pending_sheikh',
     coalesce(p_is_public, true), p_assigned_sheikh_id, p_category_id, coalesce(p_language, 'en'))
  returning * into v_post;

  perform public._feed_insert_attachments('post', v_post.id, p_attachments);

  if p_assigned_sheikh_id is not null then
    update public.sheikh_profiles
       set pending_questions_count = pending_questions_count + 1
     where user_id = p_assigned_sheikh_id;

    perform public._feed_notify_user(
      p_assigned_sheikh_id, 'feed_question',
      jsonb_build_object('en', 'New question', 'ar', 'سؤال جديد', 'ur', 'نیا سوال'),
      p_title, jsonb_build_object('postId', v_post.id::text));
  end if;

  perform public.audit('feed_post.created', null, v_post.id, '{}'::jsonb);
  return v_post;
end;
$$;

revoke all on function public.create_feed_post(jsonb, jsonb, uuid, uuid, boolean, public.app_locale, jsonb) from public;
grant execute on function public.create_feed_post(jsonb, jsonb, uuid, uuid, boolean, public.app_locale, jsonb) to authenticated;

-- ============================================================================
-- submit_feed_answer — now accepts answer media (text OR audio OR media)
-- ============================================================================
drop function if exists public.submit_feed_answer(uuid, text, text);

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

  update public.sheikh_profiles
     set pending_questions_count = greatest(0, pending_questions_count - 1)
   where user_id = coalesce(v_post.assigned_sheikh_id, v_caller);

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

-- ============================================================================
-- create_feed_comment — now accepts reply media (body OR media)
-- ============================================================================
drop function if exists public.create_feed_comment(uuid, text, uuid);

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
  v_post    public.feed_posts;
  v_comment public.feed_comments;
  v_has_media boolean := p_attachments is not null
    and jsonb_typeof(p_attachments) = 'array'
    and jsonb_array_length(p_attachments) > 0;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  if coalesce(trim(p_body), '') = '' and not v_has_media then
    raise exception 'body or attachments required';
  end if;

  select * into v_post from public.feed_posts where id = p_post_id;
  if not found then raise exception 'post not found'; end if;
  if v_post.status <> 'published' or not v_post.is_public then
    raise exception 'can only comment on published public posts';
  end if;

  if p_parent_comment_id is not null then
    if not exists (
      select 1 from public.feed_comments
      where id = p_parent_comment_id and post_id = p_post_id and deleted_at is null
    ) then
      raise exception 'parent comment not found in this post';
    end if;
  end if;

  insert into public.feed_comments (post_id, user_id, body, parent_comment_id)
  values (p_post_id, auth.uid(), nullif(trim(p_body), ''), p_parent_comment_id)
  returning * into v_comment;

  perform public._feed_insert_attachments('comment', v_comment.id, p_attachments);

  return v_comment;
end;
$$;

revoke all on function public.create_feed_comment(uuid, text, uuid, jsonb) from public;
grant execute on function public.create_feed_comment(uuid, text, uuid, jsonb) to authenticated;

-- ============================================================================
-- delete_feed_comment — soft-delete (keeps children), hides attachments
-- ============================================================================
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
  if v_comment.deleted_at is not null then return; end if;
  if v_comment.user_id <> auth.uid() and not public.is_staff(auth.uid()) then
    raise exception 'not the comment author';
  end if;

  update public.feed_comments
     set deleted_at = now(),
         deleted_by = auth.uid(),
         removed_reason = case when v_comment.user_id = auth.uid() then 'author' else 'moderator' end
   where id = p_comment_id;

  update public.feed_attachments
     set deleted_at = now()
   where owner_type = 'comment' and owner_id = p_comment_id and deleted_at is null;

  perform public.audit('feed_comment.deleted', null, p_comment_id, '{}'::jsonb);
end;
$$;

revoke all on function public.delete_feed_comment(uuid) from public;
grant execute on function public.delete_feed_comment(uuid) to authenticated;

-- ============================================================================
-- list_post_thread — the full reply tree, pre-ordered for rendering
-- ============================================================================
-- Returns every comment node pre-ordered depth-first (scholar-first, then
-- newest-first within each sibling group), with depth, direct reply_count,
-- author role, soft-delete tombstone flags, and embedded attachments. The
-- pinned sheikh answer is delivered separately by get_feed_post_detail.
create or replace function public.list_post_thread(
  p_post_id uuid
) returns table (
  id                uuid,
  parent_comment_id uuid,
  depth             int,
  user_id           uuid,
  author_name       text,
  author_is_sheikh  boolean,
  body              text,
  is_deleted        boolean,
  removed_reason    text,
  created_at        timestamptz,
  reply_count       bigint,
  attachments       jsonb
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

  if not (
    (v_post.status = 'published' and v_post.is_public)
    or v_post.user_id = auth.uid()
    or v_post.assigned_sheikh_id = auth.uid()
    or public.is_staff(auth.uid())
  ) then
    raise exception 'access denied';
  end if;

  return query
  with recursive thread as (
    select c.id, c.parent_comment_id, c.user_id, c.body, c.created_at,
           c.deleted_at, c.removed_reason,
           (sp.user_id is not null) as is_sheikh,
           0 as depth,
           array[ public._thread_sort_key(sp.user_id is not null, c.created_at, c.id) ]::text[] as sort_path
      from public.feed_comments c
      left join public.sheikh_profiles sp
        on sp.user_id = c.user_id and sp.verification_status = 'verified'
     where c.post_id = p_post_id and c.parent_comment_id is null
    union all
    select c.id, c.parent_comment_id, c.user_id, c.body, c.created_at,
           c.deleted_at, c.removed_reason,
           (sp.user_id is not null),
           t.depth + 1,
           t.sort_path || public._thread_sort_key(sp.user_id is not null, c.created_at, c.id)
      from public.feed_comments c
      join thread t on c.parent_comment_id = t.id
      left join public.sheikh_profiles sp
        on sp.user_id = c.user_id and sp.verification_status = 'verified'
     where t.depth < 50
  )
  select
    th.id,
    th.parent_comment_id,
    th.depth,
    case when th.deleted_at is null then th.user_id end,
    case when th.deleted_at is null then coalesce(p.display_name, '') end,
    case when th.deleted_at is null then th.is_sheikh else false end,
    case when th.deleted_at is null then th.body end,
    (th.deleted_at is not null),
    th.removed_reason,
    th.created_at,
    (select count(*) from public.feed_comments cc
      where cc.parent_comment_id = th.id and cc.deleted_at is null),
    case when th.deleted_at is null
      then public._feed_attachments_json('comment', th.id) else '[]'::jsonb end
  from thread th
  left join public.profiles p on p.id = th.user_id
  order by th.sort_path;
end;
$$;

revoke all on function public.list_post_thread(uuid) from public;
grant execute on function public.list_post_thread(uuid) to authenticated;

-- ============================================================================
-- get_feed_post_detail — add question + answer attachments, answer tombstone
-- ============================================================================
drop function if exists public.get_feed_post_detail(uuid);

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
  post_attachments    jsonb,
  answer_id           uuid,
  answer_body         text,
  answer_audio_path   text,
  answer_transcript   text,
  answer_transcript_status public.transcript_status,
  answer_created_at   timestamptz,
  answer_is_deleted   boolean,
  answer_attachments  jsonb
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
      fp.category_id, fc.name as category_name,
      fp.assigned_sheikh_id,
      coalesce(sp.display_name, '') as sheikh_name,
      sp.specialization as sheikh_specialization,
      fp.language, fp.created_at, fp.answered_at,
      public._feed_attachments_json('post', fp.id) as post_attachments,
      fa.id as answer_id,
      case when fa.deleted_at is null then fa.body end as answer_body,
      case when fa.deleted_at is null then fa.audio_path end as answer_audio_path,
      case when fa.deleted_at is null then fa.transcript end as answer_transcript,
      fa.transcript_status as answer_transcript_status,
      fa.created_at as answer_created_at,
      (fa.deleted_at is not null) as answer_is_deleted,
      case when fa.deleted_at is null
        then public._feed_attachments_json('answer', fa.id) else '[]'::jsonb end as answer_attachments
    from public.feed_posts fp
    left join public.profiles        p  on p.id  = fp.user_id
    left join public.feed_categories fc on fc.id = fp.category_id
    left join public.sheikh_profiles sp on sp.user_id = fp.assigned_sheikh_id
    left join public.feed_answers    fa on fa.post_id = fp.id
    where fp.id = p_post_id;
end;
$$;

revoke all on function public.get_feed_post_detail(uuid) from public;
grant execute on function public.get_feed_post_detail(uuid) to authenticated;

-- ============================================================================
-- list_feed_posts — add question + answer media previews for the Home card
-- ============================================================================
drop function if exists public.list_feed_posts(uuid, timestamptz, int);

create or replace function public.list_feed_posts(
  p_category_id uuid        default null,
  p_cursor      timestamptz default null,
  p_limit       int         default 20
) returns table (
  id                 uuid,
  user_id            uuid,
  author_name        text,
  title              jsonb,
  body               jsonb,
  status             public.feed_post_status,
  category_id        uuid,
  category_name      jsonb,
  assigned_sheikh_id uuid,
  sheikh_name        text,
  answer_preview     text,
  comment_count      bigint,
  post_media         jsonb,
  answer_media       jsonb,
  language           public.app_locale,
  created_at         timestamptz,
  answered_at        timestamptz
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
    fp.category_id, fc.name as category_name,
    fp.assigned_sheikh_id,
    coalesce(sp.display_name, '') as sheikh_name,
    case when fa.deleted_at is null then left(fa.body, 200) end as answer_preview,
    (select count(*) from public.feed_comments c
      where c.post_id = fp.id and c.deleted_at is null) as comment_count,
    public._feed_media_preview('post', fp.id) as post_media,
    case when fa.deleted_at is null
      then public._feed_media_preview('answer', fa.id) end as answer_media,
    fp.language, fp.created_at, fp.answered_at
  from public.feed_posts fp
  left join public.profiles        p  on p.id  = fp.user_id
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

-- ============================================================================
-- list_my_feed_posts — add question + answer media previews
-- ============================================================================
drop function if exists public.list_my_feed_posts(public.feed_post_status, int);

create or replace function public.list_my_feed_posts(
  p_status public.feed_post_status default null,
  p_limit  int default 50
) returns table (
  id                 uuid,
  title              jsonb,
  status             public.feed_post_status,
  is_public          boolean,
  category_name      jsonb,
  assigned_sheikh_id uuid,
  sheikh_name        text,
  answer_preview     text,
  comment_count      bigint,
  post_media         jsonb,
  answer_media       jsonb,
  language           public.app_locale,
  created_at         timestamptz,
  answered_at        timestamptz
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
    case when fa.deleted_at is null then left(fa.body, 200) end as answer_preview,
    (select count(*) from public.feed_comments c
      where c.post_id = fp.id and c.deleted_at is null) as comment_count,
    public._feed_media_preview('post', fp.id) as post_media,
    case when fa.deleted_at is null
      then public._feed_media_preview('answer', fa.id) end as answer_media,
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
