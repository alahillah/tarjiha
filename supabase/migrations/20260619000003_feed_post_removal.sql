-- ============================================================================
-- Feed Q&A — dedicated moderation removal flag for posts
-- ============================================================================
-- staff_moderate_feed_content('post','remove') used to piggyback on is_public,
-- the same boolean the author controls via toggle_post_visibility — so an
-- author could re-publish moderated content with one tap, and a staff
-- "restore" force-published posts the author had deliberately made private.
--
-- Posts now carry removed_at/removed_by (mirroring answers + comments from
-- 20260618000004_feed_soft_delete). "Publicly visible" everywhere becomes
-- status = 'published' AND is_public AND removed_at IS NULL. The author keeps
-- seeing their own post (any state); staff see everything.
--
-- Recreated with the removal gate (bodies otherwise unchanged):
--   • staff_moderate_feed_content  (remove/restore touch removed_at only)
--   • toggle_post_visibility       (blocked while removed)
--   • create_feed_comment          (no commenting on removed posts)
--   • list_feed_posts, get_feed_post_detail, list_post_thread, search_feed
--   • RLS: feed_posts_select_published, feed_answers_select_published,
--          feed_comments_select_public
-- ============================================================================

alter table public.feed_posts
  add column if not exists removed_at timestamptz,
  add column if not exists removed_by uuid references auth.users(id) on delete set null;

-- ---- RLS: removed posts (and their answers/comments) leave the public read --
drop policy if exists "feed_posts_select_published" on public.feed_posts;
create policy "feed_posts_select_published"
  on public.feed_posts for select to authenticated
  using (status = 'published' and is_public and removed_at is null);

drop policy if exists "feed_answers_select_published" on public.feed_answers;
create policy "feed_answers_select_published"
  on public.feed_answers for select to authenticated
  using (
    exists (
      select 1 from public.feed_posts fp
      where fp.id = feed_answers.post_id
        and fp.status = 'published' and fp.is_public and fp.removed_at is null
    )
  );

drop policy if exists "feed_comments_select_public" on public.feed_comments;
create policy "feed_comments_select_public"
  on public.feed_comments for select to authenticated
  using (
    exists (
      select 1 from public.feed_posts fp
      where fp.id = feed_comments.post_id
        and fp.status = 'published' and fp.is_public and fp.removed_at is null
    )
  );

-- ============================================================================
-- staff_moderate_feed_content — post removal no longer touches is_public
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
  v_remove  boolean := p_action = 'remove';
  v_restore boolean := p_action = 'restore';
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
    if v_remove then
      update public.feed_answers
         set deleted_at = now(), deleted_by = auth.uid(), removed_reason = 'moderator'
       where id = p_content_id;
      update public.feed_attachments set deleted_at = now()
       where owner_type = 'answer' and owner_id = p_content_id and deleted_at is null;
    elsif v_restore then
      update public.feed_answers
         set deleted_at = null, deleted_by = null, removed_reason = null
       where id = p_content_id;
      update public.feed_attachments set deleted_at = null
       where owner_type = 'answer' and owner_id = p_content_id;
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
-- toggle_post_visibility — authors cannot toggle a removed post
-- ============================================================================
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
  if v_post.removed_at is not null then
    raise exception 'post removed by moderation';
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
-- create_feed_comment — no commenting on removed posts
-- (body otherwise identical to 20260618000010_feed_comment_notify)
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

  -- Route the conversation to the right person, deep-linking to the new node.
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

-- ============================================================================
-- list_feed_posts — removed posts leave the public feed
-- (body otherwise identical to 20260618000005_feed_rpcs_v2)
-- ============================================================================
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
  where fp.status = 'published' and fp.is_public and fp.removed_at is null
    and (p_category_id is null or fp.category_id = p_category_id)
    and (p_cursor is null or fp.created_at < p_cursor)
  order by fp.created_at desc
  limit greatest(1, least(p_limit, 50));
$$;

revoke all on function public.list_feed_posts(uuid, timestamptz, int) from public;
grant execute on function public.list_feed_posts(uuid, timestamptz, int) to authenticated;

-- ============================================================================
-- get_feed_post_detail — removal closes the public-access branch
-- (author / assigned sheikh / pool sheikhs / staff unchanged)
-- ============================================================================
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
-- list_post_thread — same access-gate change as get_feed_post_detail
-- ============================================================================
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
    (v_post.status = 'published' and v_post.is_public and v_post.removed_at is null)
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
-- search_feed — removed posts leave every search surface
-- (body otherwise identical to 20260618000008_feed_search)
-- ============================================================================
create or replace function public.search_feed(
  p_query text,
  p_limit int default 30
) returns table (
  post_id     uuid,
  surface     text,   -- 'question' | 'answer' | 'reply'
  node_id     uuid,   -- comment id for replies, else null
  title       jsonb,
  snippet     text,
  author_name text,
  rank        real,
  created_at  timestamptz
)
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_q    tsquery := websearch_to_tsquery('simple', coalesce(p_query, ''));
  v_trgm text    := lower(trim(coalesce(p_query, '')));
begin
  if v_trgm = '' then return; end if;

  return query
  select * from (
    -- Questions
    select fp.id as post_id, 'question'::text as surface, null::uuid as node_id,
           fp.title,
           left(public.i18n_text(fp.body), 160) as snippet,
           coalesce(pr.display_name, '') as author_name,
           (ts_rank(fp.search_doc, v_q) + word_similarity(v_trgm, public.i18n_text(fp.title)))::real as rank,
           fp.created_at
      from public.feed_posts fp
      left join public.profiles pr on pr.id = fp.user_id
     where fp.status = 'published' and fp.is_public and fp.removed_at is null
       and (fp.search_doc @@ v_q or v_trgm <% public.i18n_text(fp.title))
    union all
    -- Answers
    select fp.id, 'answer'::text, null::uuid,
           fp.title, left(fa.body, 160), coalesce(sp.display_name, ''),
           (ts_rank(fa.search_doc, v_q) + word_similarity(v_trgm, coalesce(fa.body, '')))::real,
           fa.created_at
      from public.feed_answers fa
      join public.feed_posts fp on fp.id = fa.post_id
      left join public.sheikh_profiles sp on sp.user_id = fa.sheikh_id
     where fp.status = 'published' and fp.is_public and fp.removed_at is null
       and fa.deleted_at is null
       and (fa.search_doc @@ v_q or v_trgm <% coalesce(fa.body, ''))
    union all
    -- Replies (tree nodes)
    select fp.id, 'reply'::text, fc.id,
           fp.title, left(fc.body, 160), coalesce(pc.display_name, ''),
           (ts_rank(fc.search_doc, v_q) + word_similarity(v_trgm, coalesce(fc.body, '')))::real,
           fc.created_at
      from public.feed_comments fc
      join public.feed_posts fp on fp.id = fc.post_id
      left join public.profiles pc on pc.id = fc.user_id
     where fp.status = 'published' and fp.is_public and fp.removed_at is null
       and fc.deleted_at is null
       and (fc.search_doc @@ v_q or v_trgm <% coalesce(fc.body, ''))
  ) results
  order by rank desc, created_at desc
  limit greatest(1, least(p_limit, 50));
end;
$$;

revoke all on function public.search_feed(text, int) from public;
grant execute on function public.search_feed(text, int) to authenticated;
