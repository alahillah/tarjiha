-- ============================================================================
-- Feed Q&A — author edits with an "edited" marker
-- ============================================================================
-- Authors can now edit their own content: the question's title/body, the
-- sheikh's answer body, and reply bodies. Edits are tracked with a dedicated
-- edited_at (updated_at also moves on status flips, so it can't drive the UI
-- marker) and only set when the content actually changed.
--
-- Write RPCs (SECURITY DEFINER, author-gated):
--   • update_feed_post     — post author; whole title/body jsonb is replaced
--                            (posts are authored in one language, like create)
--   • update_feed_answer   — answering sheikh; body text only (audio,
--                            transcript and attachments untouched); the answer
--                            must keep some content (body, audio or media)
--   • update_feed_comment  — comment author; same content rule (body or media),
--                            same published-post gate as create_feed_comment
--
-- Read RPCs recreated (return type gains columns ⇒ DROP + same args):
--   • get_feed_post_detail — + edited_at, answer_sheikh_id, answer_edited_at
--                            (answer_sheikh_id lets the client gate the edit
--                            affordance on the actual answer author)
--   • list_post_thread     — + edited_at (null on tombstones)
--   • list_feed_posts      — + edited_at (keyset body from 20260620000004)
--   • list_my_feed_posts   — + edited_at
-- search_feed is untouched: search_doc is a generated column, so edits
-- reindex automatically.
-- ============================================================================

alter table public.feed_posts    add column if not exists edited_at timestamptz;
alter table public.feed_answers  add column if not exists edited_at timestamptz;
alter table public.feed_comments add column if not exists edited_at timestamptz;

-- ============================================================================
-- update_feed_post — author edits the question's title/body
-- ============================================================================
create or replace function public.update_feed_post(
  p_post_id uuid,
  p_title   jsonb,
  p_body    jsonb default '{}'::jsonb
) returns public.feed_posts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_post public.feed_posts;
  v_body jsonb := coalesce(p_body, '{}'::jsonb);
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  if p_title is null or coalesce(trim(public.i18n_text(p_title)), '') = '' then
    raise exception 'title required';
  end if;

  select * into v_post from public.feed_posts where id = p_post_id for update;
  if not found then raise exception 'post not found'; end if;
  if v_post.user_id <> auth.uid() then raise exception 'not the post author'; end if;
  if v_post.removed_at is not null then raise exception 'post removed by moderation'; end if;

  if v_post.title = p_title and v_post.body = v_body then return v_post; end if;

  update public.feed_posts
     set title = p_title,
         body = v_body,
         edited_at = now()
   where id = p_post_id
  returning * into v_post;

  perform public.audit('feed_post.edited', null, p_post_id, '{}'::jsonb);
  return v_post;
end;
$$;

revoke all on function public.update_feed_post(uuid, jsonb, jsonb) from public;
grant execute on function public.update_feed_post(uuid, jsonb, jsonb) to authenticated;

-- ============================================================================
-- update_feed_answer — the answering sheikh edits the written body
-- ============================================================================
create or replace function public.update_feed_answer(
  p_answer_id uuid,
  p_body      text
) returns public.feed_answers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_answer public.feed_answers;
  v_body   text := nullif(trim(coalesce(p_body, '')), '');
begin
  if auth.uid() is null then raise exception 'auth required'; end if;

  select * into v_answer from public.feed_answers where id = p_answer_id for update;
  if not found then raise exception 'answer not found'; end if;
  if v_answer.sheikh_id <> auth.uid() then raise exception 'not the answer author'; end if;
  if v_answer.deleted_at is not null then raise exception 'answer removed by moderation'; end if;

  -- The answer must keep some content: text, voice note, or media.
  if v_body is null and v_answer.audio_path is null and not exists (
    select 1 from public.feed_attachments a
    where a.owner_type = 'answer' and a.owner_id = p_answer_id and a.deleted_at is null
  ) then
    raise exception 'body, audio_path or attachments required';
  end if;

  if coalesce(v_answer.body, '') = coalesce(v_body, '') then return v_answer; end if;

  update public.feed_answers
     set body = v_body,
         edited_at = now()
   where id = p_answer_id
  returning * into v_answer;

  perform public.audit('feed_answer.edited', null, p_answer_id, '{}'::jsonb);
  return v_answer;
end;
$$;

revoke all on function public.update_feed_answer(uuid, text) from public;
grant execute on function public.update_feed_answer(uuid, text) to authenticated;

-- ============================================================================
-- update_feed_comment — the comment author edits the reply body
-- ============================================================================
create or replace function public.update_feed_comment(
  p_comment_id uuid,
  p_body       text
) returns public.feed_comments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_comment public.feed_comments;
  v_post    public.feed_posts;
  v_body    text := nullif(trim(coalesce(p_body, '')), '');
begin
  if auth.uid() is null then raise exception 'auth required'; end if;

  select * into v_comment from public.feed_comments where id = p_comment_id for update;
  if not found then raise exception 'comment not found'; end if;
  if v_comment.user_id <> auth.uid() then raise exception 'not the comment author'; end if;
  if v_comment.deleted_at is not null then raise exception 'comment deleted'; end if;

  -- Same gate as create_feed_comment: the conversation must still be public.
  select * into v_post from public.feed_posts where id = v_comment.post_id;
  if v_post.status <> 'published' or not v_post.is_public or v_post.removed_at is not null then
    raise exception 'can only edit comments on published public posts';
  end if;

  -- Media-only comments may keep a null body; text-only ones may not go blank.
  if v_body is null and not exists (
    select 1 from public.feed_attachments a
    where a.owner_type = 'comment' and a.owner_id = p_comment_id and a.deleted_at is null
  ) then
    raise exception 'body or attachments required';
  end if;

  if coalesce(v_comment.body, '') = coalesce(v_body, '') then return v_comment; end if;

  update public.feed_comments
     set body = v_body,
         edited_at = now()
   where id = p_comment_id
  returning * into v_comment;

  perform public.audit('feed_comment.edited', null, p_comment_id, '{}'::jsonb);
  return v_comment;
end;
$$;

revoke all on function public.update_feed_comment(uuid, text) from public;
grant execute on function public.update_feed_comment(uuid, text) to authenticated;

-- ============================================================================
-- get_feed_post_detail — + edited_at, answer_sheikh_id, answer_edited_at
-- (body otherwise identical to 20260619000003_feed_post_removal)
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
  answer_attachments  jsonb,
  edited_at           timestamptz,
  answer_sheikh_id    uuid,
  answer_edited_at    timestamptz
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
    (v_post.status = 'published' and v_post.is_public and v_post.removed_at is null)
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
        then public._feed_attachments_json('answer', fa.id) else '[]'::jsonb end as answer_attachments,
      fp.edited_at,
      fa.sheikh_id as answer_sheikh_id,
      case when fa.deleted_at is null then fa.edited_at end as answer_edited_at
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
-- list_post_thread — + edited_at (null on tombstones)
-- (body otherwise identical to 20260619000003_feed_post_removal)
-- ============================================================================
drop function if exists public.list_post_thread(uuid);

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
  attachments       jsonb,
  edited_at         timestamptz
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
    (v_post.status = 'published' and v_post.is_public and v_post.removed_at is null)
    or v_post.user_id = auth.uid()
    or v_post.assigned_sheikh_id = auth.uid()
    or public.is_staff(auth.uid())
  ) then
    raise exception 'access denied';
  end if;

  return query
  with recursive thread as (
    select c.id, c.parent_comment_id, c.user_id, c.body, c.created_at, c.edited_at,
           c.deleted_at, c.removed_reason,
           (sp.user_id is not null) as is_sheikh,
           0 as depth,
           array[ public._thread_sort_key(sp.user_id is not null, c.created_at, c.id) ]::text[] as sort_path
      from public.feed_comments c
      left join public.sheikh_profiles sp
        on sp.user_id = c.user_id and sp.verification_status = 'verified'
     where c.post_id = p_post_id and c.parent_comment_id is null
    union all
    select c.id, c.parent_comment_id, c.user_id, c.body, c.created_at, c.edited_at,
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
      then public._feed_attachments_json('comment', th.id) else '[]'::jsonb end,
    case when th.deleted_at is null then th.edited_at end
  from thread th
  left join public.profiles p on p.id = th.user_id
  order by th.sort_path;
end;
$$;

revoke all on function public.list_post_thread(uuid) from public;
grant execute on function public.list_post_thread(uuid) to authenticated;

-- ============================================================================
-- list_feed_posts — + edited_at
-- (keyset body otherwise identical to 20260620000004_feed_read_improvements)
-- ============================================================================
drop function if exists public.list_feed_posts(uuid, timestamptz, int, uuid);

create or replace function public.list_feed_posts(
  p_category_id uuid        default null,
  p_cursor      timestamptz default null,
  p_limit       int         default 20,
  p_cursor_id   uuid        default null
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
  answered_at        timestamptz,
  edited_at          timestamptz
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
    fp.language, fp.created_at, fp.answered_at,
    fp.edited_at
  from public.feed_posts fp
  left join public.profiles        p  on p.id  = fp.user_id
  left join public.feed_categories fc on fc.id = fp.category_id
  left join public.sheikh_profiles sp on sp.user_id = fp.assigned_sheikh_id
  left join public.feed_answers    fa on fa.post_id = fp.id
  where fp.status = 'published' and fp.is_public and fp.removed_at is null
    and (p_category_id is null or fp.category_id = p_category_id)
    and (p_cursor is null
         or (fp.created_at, fp.id)
            < (p_cursor, coalesce(p_cursor_id, '00000000-0000-0000-0000-000000000000'::uuid)))
  order by fp.created_at desc, fp.id desc
  limit greatest(1, least(p_limit, 50));
$$;

revoke all on function public.list_feed_posts(uuid, timestamptz, int, uuid) from public;
grant execute on function public.list_feed_posts(uuid, timestamptz, int, uuid) to authenticated;

-- ============================================================================
-- list_my_feed_posts — + edited_at
-- (body otherwise identical to 20260618000005_feed_rpcs_v2)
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
  answered_at        timestamptz,
  edited_at          timestamptz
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
    fp.language, fp.created_at, fp.answered_at,
    fp.edited_at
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
