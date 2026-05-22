-- ============================================================================
-- Announcements (Pro): multilingual, audience-targeted, push + Realtime
-- ============================================================================

create table public.announcements (
  id            uuid primary key default gen_random_uuid(),
  mosque_id     uuid not null references public.mosques(id) on delete cascade,
  title         jsonb not null,                 -- {en, ar, ur}
  body          jsonb not null default '{}'::jsonb,
  publish_at    timestamptz not null default now(),
  expires_at    timestamptz,
  audience      public.notif_audience not null default 'all_members',
  audience_role public.mosque_role,
  pinned        boolean not null default false,
  created_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index announcements_mosque_publish_idx
  on public.announcements (mosque_id, publish_at desc);

alter table public.announcements enable row level security;

-- Read: published & not expired, scoped by audience.
-- audience='all_members' → mosque member or admin
-- audience='admins'      → mosque admin
-- audience='role'        → admin with that specific role
-- audience='user'        → not used here; ignore
create policy "announcements_select_scoped"
  on public.announcements for select to authenticated
  using (
    publish_at <= now()
    and (expires_at is null or expires_at > now())
    and (
      case audience
        when 'all_members' then
          exists (select 1 from public.mosque_members mm
                   where mm.mosque_id = announcements.mosque_id and mm.user_id = auth.uid())
          or public.is_mosque_admin(mosque_id, auth.uid())
        when 'admins' then public.is_mosque_admin(mosque_id, auth.uid())
        when 'role' then exists (
          select 1 from public.mosque_admins a
           where a.mosque_id = announcements.mosque_id
             and a.user_id = auth.uid()
             and a.role = announcements.audience_role
             and a.accepted_at is not null
        )
        else false
      end
      or public.is_staff(auth.uid())
    )
  );

-- Admins (announcements.read) can always read their mosque's announcements
-- (even scheduled / expired) for editing.
create policy "announcements_select_admin_all"
  on public.announcements for select to authenticated
  using (public.has_mosque_permission(mosque_id, auth.uid(), 'announcements.read'));

revoke insert, update, delete on public.announcements from authenticated;

-- Enable Realtime
alter publication supabase_realtime add table public.announcements;

-- ============================================================================
-- Helper: enqueue push for an announcement
-- ============================================================================
create or replace function public._enqueue_announcement_push(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.announcements;
begin
  select * into v from public.announcements where id = p_id;
  if not found then return; end if;

  delete from public.notifications_queue
   where kind = 'announcement'
     and status = 'pending'
     and (data ->> 'announcement_id') = p_id::text;

  insert into public.notifications_queue
    (mosque_id, kind, audience, audience_role, title, body, data, scheduled_at, created_by)
  values
    (v.mosque_id, 'announcement', v.audience, v.audience_role, v.title,
     case when v.body = '{}'::jsonb then v.title else v.body end,
     jsonb_build_object('announcement_id', v.id::text),
     greatest(v.publish_at, now()), auth.uid());
end;
$$;

revoke all on function public._enqueue_announcement_push(uuid) from public;

-- ============================================================================
-- RPC: create_announcement
-- ============================================================================
create or replace function public.create_announcement(
  p_mosque        uuid,
  p_title         jsonb,
  p_body          jsonb,
  p_publish_at    timestamptz,
  p_expires_at    timestamptz,
  p_audience      public.notif_audience,
  p_audience_role public.mosque_role,
  p_pinned        boolean,
  p_push          boolean
)
returns public.announcements
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.announcements;
begin
  if not public.has_mosque_permission(p_mosque, auth.uid(), 'announcements.write') then
    raise exception 'permission denied: announcements.write';
  end if;
  if p_title is null or p_title = '{}'::jsonb then
    raise exception 'title required';
  end if;
  if p_audience = 'role' and p_audience_role is null then
    raise exception 'audience_role required when audience=role';
  end if;
  if p_audience = 'user' then
    raise exception 'audience=user not supported for announcements';
  end if;

  insert into public.announcements
    (mosque_id, title, body, publish_at, expires_at, audience, audience_role, pinned, created_by)
  values
    (p_mosque, p_title, coalesce(p_body, '{}'::jsonb),
     coalesce(p_publish_at, now()), p_expires_at,
     coalesce(p_audience, 'all_members'),
     case when p_audience = 'role' then p_audience_role else null end,
     coalesce(p_pinned, false), auth.uid())
  returning * into v;

  if coalesce(p_push, true) then
    perform public._enqueue_announcement_push(v.id);
  end if;
  perform public.audit('announcement.created', p_mosque, v.id,
                       jsonb_build_object('audience', v.audience::text));
  return v;
end;
$$;

revoke all on function public.create_announcement(uuid, jsonb, jsonb, timestamptz, timestamptz, public.notif_audience, public.mosque_role, boolean, boolean) from public;
grant execute on function public.create_announcement(uuid, jsonb, jsonb, timestamptz, timestamptz, public.notif_audience, public.mosque_role, boolean, boolean) to authenticated;

-- ============================================================================
-- RPC: update_announcement
-- ============================================================================
create or replace function public.update_announcement(
  p_id            uuid,
  p_title         jsonb,
  p_body          jsonb,
  p_publish_at    timestamptz,
  p_expires_at    timestamptz,
  p_audience      public.notif_audience,
  p_audience_role public.mosque_role,
  p_pinned        boolean,
  p_push          boolean
)
returns public.announcements
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.announcements;
  v public.announcements;
begin
  select * into v_existing from public.announcements where id = p_id;
  if not found then raise exception 'announcement not found'; end if;
  if not public.has_mosque_permission(v_existing.mosque_id, auth.uid(), 'announcements.write') then
    raise exception 'permission denied: announcements.write';
  end if;

  update public.announcements
     set title         = coalesce(p_title, title),
         body          = coalesce(p_body, body),
         publish_at    = coalesce(p_publish_at, publish_at),
         expires_at    = p_expires_at,
         audience      = coalesce(p_audience, audience),
         audience_role = case
                           when coalesce(p_audience, audience) = 'role'
                             then coalesce(p_audience_role, audience_role)
                           else null
                         end,
         pinned        = coalesce(p_pinned, pinned),
         updated_at    = now()
   where id = p_id
  returning * into v;

  if coalesce(p_push, false) then
    perform public._enqueue_announcement_push(v.id);
  end if;
  perform public.audit('announcement.updated', v.mosque_id, v.id, '{}'::jsonb);
  return v;
end;
$$;

revoke all on function public.update_announcement(uuid, jsonb, jsonb, timestamptz, timestamptz, public.notif_audience, public.mosque_role, boolean, boolean) from public;
grant execute on function public.update_announcement(uuid, jsonb, jsonb, timestamptz, timestamptz, public.notif_audience, public.mosque_role, boolean, boolean) to authenticated;

-- ============================================================================
-- RPC: delete_announcement
-- ============================================================================
create or replace function public.delete_announcement(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.announcements;
begin
  select * into v from public.announcements where id = p_id;
  if not found then return; end if;
  if not public.has_mosque_permission(v.mosque_id, auth.uid(), 'announcements.delete') then
    raise exception 'permission denied: announcements.delete';
  end if;

  delete from public.notifications_queue
   where kind = 'announcement' and status = 'pending'
     and (data ->> 'announcement_id') = p_id::text;
  delete from public.announcements where id = p_id;

  perform public.audit('announcement.deleted', v.mosque_id, v.id, '{}'::jsonb);
end;
$$;

revoke all on function public.delete_announcement(uuid) from public;
grant execute on function public.delete_announcement(uuid) to authenticated;

-- ============================================================================
-- RPC: list_mosque_announcements(mosque, include_expired)
-- ============================================================================
-- Returns visible announcements ordered by pinned desc, publish_at desc.
-- Admins see scheduled+expired when include_expired=true.
-- ============================================================================
create or replace function public.list_mosque_announcements(
  p_mosque          uuid,
  p_include_expired boolean default false
)
returns setof public.announcements
language sql
stable
security definer
set search_path = public
as $$
  select *
  from public.announcements a
  where a.mosque_id = p_mosque
    and (
      p_include_expired
      or (a.publish_at <= now() and (a.expires_at is null or a.expires_at > now()))
    )
  order by a.pinned desc, a.publish_at desc;
$$;

revoke all on function public.list_mosque_announcements(uuid, boolean) from public;
grant execute on function public.list_mosque_announcements(uuid, boolean) to authenticated;
