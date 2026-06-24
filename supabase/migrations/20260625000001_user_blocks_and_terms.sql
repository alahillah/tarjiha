-- User blocks: lets any authenticated user block another user.
-- Blocked users' posts, answers, and comments are hidden from the blocker's
-- feed queries (enforced in the relevant RPCs below).

create table if not exists public.user_blocks (
  id          uuid primary key default gen_random_uuid(),
  blocker_id  uuid not null references auth.users(id) on delete cascade,
  blocked_id  uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint user_blocks_unique unique (blocker_id, blocked_id),
  constraint user_blocks_no_self check (blocker_id <> blocked_id)
);

alter table public.user_blocks enable row level security;

create policy "Users can view own blocks"
  on public.user_blocks for select
  using (auth.uid() = blocker_id);

create policy "Users can insert own blocks"
  on public.user_blocks for insert
  with check (auth.uid() = blocker_id);

create policy "Users can delete own blocks"
  on public.user_blocks for delete
  using (auth.uid() = blocker_id);

create index idx_user_blocks_blocker on public.user_blocks (blocker_id);
create index idx_user_blocks_blocked on public.user_blocks (blocked_id);

-- ---------------------------------------------------------------------------
-- Patch list_feed_posts to exclude posts by blocked users
-- (signature & body identical to 20260622000001_feed_edits + block filter)
-- ---------------------------------------------------------------------------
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
    and not exists (
      select 1 from public.user_blocks ub
      where ub.blocker_id = auth.uid() and ub.blocked_id = fp.user_id
    )
  order by fp.created_at desc, fp.id desc
  limit greatest(1, least(p_limit, 50));
$$;

revoke all on function public.list_feed_posts(uuid, timestamptz, int, uuid) from public;
grant execute on function public.list_feed_posts(uuid, timestamptz, int, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Patch list_post_thread to exclude comments by blocked users
-- (signature & body identical to 20260622000001_feed_edits + block filter)
-- ---------------------------------------------------------------------------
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
       and not exists (
         select 1 from public.user_blocks ub
         where ub.blocker_id = auth.uid() and ub.blocked_id = c.user_id
       )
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
       and not exists (
         select 1 from public.user_blocks ub
         where ub.blocker_id = auth.uid() and ub.blocked_id = c.user_id
       )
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
