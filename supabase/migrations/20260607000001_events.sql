-- ============================================================================
-- Events (Pro): CRUD, RSVPs, reminders
-- ============================================================================

create type public.event_rsvp_status as enum ('going', 'maybe', 'declined');

create table public.events (
  id            uuid primary key default gen_random_uuid(),
  mosque_id     uuid not null references public.mosques(id) on delete cascade,
  title         jsonb not null,                 -- {en, ar, ur}
  description   jsonb not null default '{}'::jsonb,
  start_at      timestamptz not null,
  end_at        timestamptz,
  location      text,
  cover_url     text,
  rsvp_required boolean not null default false,
  capacity      int,
  created_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index events_mosque_start_idx on public.events (mosque_id, start_at desc);
create index events_start_idx on public.events (start_at);

create table public.event_rsvps (
  event_id  uuid not null references public.events(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  status    public.event_rsvp_status not null,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create index event_rsvps_user_idx on public.event_rsvps (user_id);

alter table public.events     enable row level security;
alter table public.event_rsvps enable row level security;

-- Events readable by any authenticated user when the mosque is active.
create policy "events_select_public"
  on public.events for select to authenticated
  using (
    exists (
      select 1 from public.mosques m
      where m.id = events.mosque_id and m.status = 'active'
    )
  );

-- Writes via SECURITY DEFINER RPCs only.
revoke insert, update, delete on public.events from authenticated;

-- RSVPs: user reads own; mosque admins (members.read) read all for their events.
create policy "event_rsvps_select_own_or_admin"
  on public.event_rsvps for select to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.events e
      where e.id = event_rsvps.event_id
        and public.has_mosque_permission(e.mosque_id, auth.uid(), 'members.read')
    )
  );

-- RSVP writes via rsvp_event RPC only.
revoke insert, update, delete on public.event_rsvps from authenticated;

-- ============================================================================
-- Helper: enqueue reminders (24h and 1h before start)
-- ============================================================================
create or replace function public._enqueue_event_reminders(p_event uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events;
  v_title jsonb;
  v_body  jsonb;
begin
  select * into v_event from public.events where id = p_event;
  if not found then return; end if;

  -- Remove existing pending reminders for this event so updates re-schedule cleanly.
  delete from public.notifications_queue
   where kind = 'event'
     and status = 'pending'
     and (data ->> 'event_id') = p_event::text;

  v_title := v_event.title;
  v_body  := v_event.title; -- start with the title; could be a localized "Tomorrow" line later

  if v_event.start_at - interval '24 hours' > now() then
    insert into public.notifications_queue
      (mosque_id, kind, audience, title, body, data, scheduled_at, created_by)
    values
      (v_event.mosque_id, 'event', 'all_members', v_title, v_body,
       jsonb_build_object('event_id', v_event.id::text, 'window', '24h'),
       v_event.start_at - interval '24 hours', auth.uid());
  end if;

  if v_event.start_at - interval '1 hour' > now() then
    insert into public.notifications_queue
      (mosque_id, kind, audience, title, body, data, scheduled_at, created_by)
    values
      (v_event.mosque_id, 'event', 'all_members', v_title, v_body,
       jsonb_build_object('event_id', v_event.id::text, 'window', '1h'),
       v_event.start_at - interval '1 hour', auth.uid());
  end if;
end;
$$;

revoke all on function public._enqueue_event_reminders(uuid) from public;

-- ============================================================================
-- RPC: create_event
-- ============================================================================
create or replace function public.create_event(
  p_mosque        uuid,
  p_title         jsonb,
  p_description   jsonb,
  p_start_at      timestamptz,
  p_end_at        timestamptz,
  p_location      text,
  p_cover_url     text,
  p_rsvp_required boolean,
  p_capacity      int
)
returns public.events
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events;
begin
  if not public.has_mosque_permission(p_mosque, auth.uid(), 'events.write') then
    raise exception 'permission denied: events.write';
  end if;
  if p_title is null or p_title = '{}'::jsonb then
    raise exception 'title required';
  end if;
  if p_start_at is null then
    raise exception 'start_at required';
  end if;

  insert into public.events
    (mosque_id, title, description, start_at, end_at, location, cover_url,
     rsvp_required, capacity, created_by)
  values
    (p_mosque, p_title, coalesce(p_description, '{}'::jsonb), p_start_at, p_end_at,
     nullif(trim(p_location), ''), nullif(trim(p_cover_url), ''),
     coalesce(p_rsvp_required, false), p_capacity, auth.uid())
  returning * into v_event;

  perform public._enqueue_event_reminders(v_event.id);
  perform public.audit('event.created', p_mosque, v_event.id,
                       jsonb_build_object('start_at', v_event.start_at));
  return v_event;
end;
$$;

revoke all on function public.create_event(uuid, jsonb, jsonb, timestamptz, timestamptz, text, text, boolean, int) from public;
grant execute on function public.create_event(uuid, jsonb, jsonb, timestamptz, timestamptz, text, text, boolean, int) to authenticated;

-- ============================================================================
-- RPC: update_event
-- ============================================================================
create or replace function public.update_event(
  p_event         uuid,
  p_title         jsonb,
  p_description   jsonb,
  p_start_at      timestamptz,
  p_end_at        timestamptz,
  p_location      text,
  p_cover_url     text,
  p_rsvp_required boolean,
  p_capacity      int
)
returns public.events
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.events;
  v_event public.events;
begin
  select * into v_existing from public.events where id = p_event;
  if not found then raise exception 'event not found'; end if;
  if not public.has_mosque_permission(v_existing.mosque_id, auth.uid(), 'events.write') then
    raise exception 'permission denied: events.write';
  end if;

  update public.events
     set title         = coalesce(p_title, title),
         description   = coalesce(p_description, description),
         start_at      = coalesce(p_start_at, start_at),
         end_at        = p_end_at,
         location      = nullif(trim(p_location), ''),
         cover_url     = nullif(trim(p_cover_url), ''),
         rsvp_required = coalesce(p_rsvp_required, rsvp_required),
         capacity      = p_capacity,
         updated_at    = now()
   where id = p_event
  returning * into v_event;

  perform public._enqueue_event_reminders(v_event.id);
  perform public.audit('event.updated', v_event.mosque_id, v_event.id, '{}'::jsonb);
  return v_event;
end;
$$;

revoke all on function public.update_event(uuid, jsonb, jsonb, timestamptz, timestamptz, text, text, boolean, int) from public;
grant execute on function public.update_event(uuid, jsonb, jsonb, timestamptz, timestamptz, text, text, boolean, int) to authenticated;

-- ============================================================================
-- RPC: delete_event
-- ============================================================================
create or replace function public.delete_event(p_event uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.events;
begin
  select * into v from public.events where id = p_event;
  if not found then return; end if;
  if not public.has_mosque_permission(v.mosque_id, auth.uid(), 'events.delete') then
    raise exception 'permission denied: events.delete';
  end if;

  delete from public.notifications_queue
   where kind = 'event' and status = 'pending'
     and (data ->> 'event_id') = p_event::text;
  delete from public.events where id = p_event;

  perform public.audit('event.deleted', v.mosque_id, v.id, '{}'::jsonb);
end;
$$;

revoke all on function public.delete_event(uuid) from public;
grant execute on function public.delete_event(uuid) to authenticated;

-- ============================================================================
-- RPC: rsvp_event(event, status)
-- ============================================================================
create or replace function public.rsvp_event(
  p_event  uuid,
  p_status public.event_rsvp_status
)
returns public.event_rsvps
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events;
  v_going_count int;
  v_existing public.event_rsvps;
  v_rsvp public.event_rsvps;
begin
  select * into v_event from public.events where id = p_event;
  if not found then raise exception 'event not found'; end if;

  -- Capacity check: only enforce when going & capacity set & user wasn't already going.
  if p_status = 'going' and v_event.capacity is not null then
    select * into v_existing from public.event_rsvps
     where event_id = p_event and user_id = auth.uid();
    if v_existing.status is distinct from 'going' then
      select count(*) into v_going_count from public.event_rsvps
       where event_id = p_event and status = 'going';
      if v_going_count >= v_event.capacity then
        raise exception 'event is at capacity';
      end if;
    end if;
  end if;

  insert into public.event_rsvps (event_id, user_id, status)
  values (p_event, auth.uid(), p_status)
  on conflict (event_id, user_id) do update
    set status = excluded.status,
        created_at = now()
  returning * into v_rsvp;

  return v_rsvp;
end;
$$;

revoke all on function public.rsvp_event(uuid, public.event_rsvp_status) from public;
grant execute on function public.rsvp_event(uuid, public.event_rsvp_status) to authenticated;

-- ============================================================================
-- RPC: list_mosque_events(mosque, include_past)
-- ============================================================================
create or replace function public.list_mosque_events(
  p_mosque       uuid,
  p_include_past boolean default false
)
returns table (
  id            uuid,
  title         jsonb,
  description   jsonb,
  start_at      timestamptz,
  end_at        timestamptz,
  location      text,
  cover_url     text,
  rsvp_required boolean,
  capacity      int,
  going_count   bigint,
  my_rsvp       public.event_rsvp_status
)
language sql
stable
security definer
set search_path = public
as $$
  select e.id, e.title, e.description, e.start_at, e.end_at, e.location,
         e.cover_url, e.rsvp_required, e.capacity,
         (select count(*) from public.event_rsvps r where r.event_id = e.id and r.status = 'going'),
         (select status from public.event_rsvps r where r.event_id = e.id and r.user_id = auth.uid())
  from public.events e
  where e.mosque_id = p_mosque
    and (p_include_past or e.start_at >= now() - interval '6 hours')
  order by e.start_at asc;
$$;

revoke all on function public.list_mosque_events(uuid, boolean) from public;
grant execute on function public.list_mosque_events(uuid, boolean) to authenticated;
