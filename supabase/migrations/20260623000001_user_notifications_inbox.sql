-- ============================================================================
-- Feed Q&A — per-user in-app notification inbox (bell + unread badges)
-- ============================================================================
-- Push notifications fire and vanish; there was no in-app record of "the
-- sheikh answered you" / "someone replied to your comment". This adds a
-- per-user inbox modeled like WhatsApp chats: each question is one thread,
-- rows accumulate per event, and read_at flips only when the user actually
-- scrolls the item into view (the app sends batched seen-receipts).
--
-- Population is a mirror trigger on notifications_queue (audience='user')
-- rather than editing _feed_notify_user: zero changes to its call sites, and
-- any future user-targeted kind lands in the inbox for free. _feed_notify_user
-- is today the only producer of audience='user' rows (queue_announcement
-- rejects it), so the inbox stays feed-only until someone opts in.
-- ============================================================================

-- ---- table ------------------------------------------------------------------

create table public.user_notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  -- The question this event belongs to — the WhatsApp "group". Extracted from
  -- data->>'postId' by the mirror trigger; null for non-feed kinds.
  post_id    uuid references public.feed_posts(id) on delete cascade,
  kind       public.notif_kind not null,
  title      jsonb not null,                      -- {en, ar, ur} event line
  body       jsonb not null default '{}'::jsonb,  -- {en, ar, ur} post title
  data       jsonb not null default '{}'::jsonb,  -- {postId, anchor?}
  created_at timestamptz not null default now(),
  read_at    timestamptz
);

create index user_notifications_user_idx
  on public.user_notifications (user_id, created_at desc);

create index user_notifications_unread_idx
  on public.user_notifications (user_id, post_id)
  where read_at is null;

alter table public.user_notifications enable row level security;

-- Owners read their own inbox. No insert/update/delete policies: writes go
-- through the mirror trigger and the mark-read RPCs below (security definer).
create policy "users read own notifications"
  on public.user_notifications for select to authenticated
  using (user_id = auth.uid());

-- ---- mirror trigger: notifications_queue → user_notifications ---------------

create or replace function public._mirror_user_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_post uuid;
begin
  if new.audience <> 'user' or new.target_user_id is null then
    return new;
  end if;

  -- data->>'postId' is convention, not contract — parse defensively so a bad
  -- payload can never abort the caller's transaction (this trigger fires
  -- inside create_feed_post / submit_feed_answer / create_feed_comment).
  begin
    v_post := nullif(new.data->>'postId', '')::uuid;
  exception when others then
    v_post := null;
  end;
  if v_post is not null
     and not exists (select 1 from public.feed_posts fp where fp.id = v_post) then
    v_post := null;
  end if;

  insert into public.user_notifications (user_id, post_id, kind, title, body, data)
  values (
    new.target_user_id,
    v_post,
    new.kind,
    new.title,
    coalesce(new.body, '{}'::jsonb),
    coalesce(new.data, '{}'::jsonb)
  );

  -- Retention: one cheap indexed delete per notification instead of a cron.
  delete from public.user_notifications
   where user_id = new.target_user_id
     and created_at < now() - interval '90 days';

  return new;
end;
$$;

create trigger notifications_queue_mirror_user
  after insert on public.notifications_queue
  for each row execute function public._mirror_user_notification();

-- ---- inbox list: one row per question, WhatsApp-chat style ------------------

create or replace function public.list_notification_threads(
  p_limit  int default 30,
  p_before timestamptz default null
) returns table (
  post_id             uuid,
  post_title          jsonb,
  latest_title        jsonb,
  latest_kind         public.notif_kind,
  latest_created_at   timestamptz,
  unread_count        int,
  first_unread_anchor text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_caller uuid := auth.uid();
begin
  if v_caller is null then raise exception 'auth required'; end if;

  -- Rows without a post_id (future non-feed kinds) can't render as a question
  -- thread, so they are excluded here and from the badge count alike.
  -- first_unread_anchor is the OLDEST unread row's anchor — "jump to first
  -- unread"; null when that row is the answer/question itself (top of screen).
  return query
    select
      un.post_id,
      (array_agg(un.body  order by un.created_at desc))[1] as post_title,
      (array_agg(un.title order by un.created_at desc))[1] as latest_title,
      (array_agg(un.kind  order by un.created_at desc))[1] as latest_kind,
      max(un.created_at)                                   as latest_created_at,
      (count(*) filter (where un.read_at is null))::int    as unread_count,
      (array_agg(un.data->>'anchor' order by un.created_at asc)
         filter (where un.read_at is null))[1]             as first_unread_anchor
    from public.user_notifications un
    where un.user_id = v_caller
      and un.post_id is not null
    group by un.post_id
    having p_before is null or max(un.created_at) < p_before
    order by max(un.created_at) desc
    limit greatest(1, least(p_limit, 100));
end;
$$;

revoke all on function public.list_notification_threads(int, timestamptz) from public;
grant execute on function public.list_notification_threads(int, timestamptz) to authenticated;

-- ---- bell badge: number of questions with unread activity -------------------

create or replace function public.get_unread_thread_count()
returns int
language sql
stable
security definer
set search_path = public
as $$
  select count(distinct un.post_id)::int
  from public.user_notifications un
  where un.user_id = auth.uid()
    and un.read_at is null
    and un.post_id is not null;
$$;

revoke all on function public.get_unread_thread_count() from public;
grant execute on function public.get_unread_thread_count() to authenticated;

-- ---- seen-receipts -----------------------------------------------------------

-- Batched: the app accumulates ids as their nodes scroll into view and flushes
-- them debounced. Owner-scoped, so a forged id is a silent no-op.
create or replace function public.mark_notifications_read(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  if p_ids is null or array_length(p_ids, 1) is null then return; end if;

  update public.user_notifications
     set read_at = now()
   where id = any(p_ids)
     and user_id = auth.uid()
     and read_at is null;
end;
$$;

revoke all on function public.mark_notifications_read(uuid[]) from public;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

create or replace function public.mark_all_notifications_read()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'auth required'; end if;

  update public.user_notifications
     set read_at = now()
   where user_id = auth.uid()
     and read_at is null;
end;
$$;

revoke all on function public.mark_all_notifications_read() from public;
grant execute on function public.mark_all_notifications_read() to authenticated;

-- ---- realtime: live badge + inbox updates ------------------------------------

alter publication supabase_realtime add table public.user_notifications;

-- ---- backfill ----------------------------------------------------------------

-- Seed the inbox from recent push history so it isn't empty at launch, but
-- arrive READ: long-time users shouldn't open the app to a "9+" badge of
-- stale items. post_id only when the payload parses and the post still exists.
insert into public.user_notifications
  (user_id, post_id, kind, title, body, data, created_at, read_at)
select
  nq.target_user_id,
  case
    when (nq.data->>'postId')
         ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     and exists (
       select 1 from public.feed_posts fp
       where fp.id = (nq.data->>'postId')::uuid
     )
    then (nq.data->>'postId')::uuid
  end,
  nq.kind,
  nq.title,
  coalesce(nq.body, '{}'::jsonb),
  coalesce(nq.data, '{}'::jsonb),
  nq.created_at,
  now()
from public.notifications_queue nq
where nq.audience = 'user'
  and nq.target_user_id is not null
  and nq.created_at > now() - interval '90 days';
