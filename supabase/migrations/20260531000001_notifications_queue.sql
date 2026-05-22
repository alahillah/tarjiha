-- Tarjiha — content notifications queue (announcements, last-minute iqamah
-- changes, system messages). The push-dispatcher Edge Function reads pending
-- rows and pushes them to user devices via the Expo Push API.

create type notif_kind as enum ('announcement', 'event', 'iqamah_change', 'system');
create type notif_audience as enum ('all_members', 'admins', 'role', 'user');
create type notif_status as enum ('pending', 'sent', 'partial', 'failed');

create table public.notifications_queue (
  id              uuid primary key default gen_random_uuid(),
  mosque_id       uuid not null references public.mosques(id) on delete cascade,
  kind            notif_kind not null,
  audience        notif_audience not null,
  audience_role   mosque_role,
  target_user_id  uuid references auth.users(id) on delete cascade,
  title           jsonb not null,  -- {en, ar, ur}
  body            jsonb not null,
  data            jsonb not null default '{}'::jsonb,
  priority        text not null default 'high' check (priority in ('default','high')),
  scheduled_at    timestamptz not null default now(),
  sent_at         timestamptz,
  status          notif_status not null default 'pending',
  attempts        int not null default 0,
  last_error      text,
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now()
);

create index notifications_queue_ready_idx
  on public.notifications_queue (scheduled_at)
  where status = 'pending';

create index notifications_queue_mosque_idx
  on public.notifications_queue (mosque_id, created_at desc);

alter table public.notifications_queue enable row level security;

-- Mosque admins can insert + read their mosque's queue rows.
create policy "admins insert queue"
  on public.notifications_queue for insert to authenticated
  with check (public.is_mosque_admin(mosque_id, auth.uid()));

create policy "admins read queue"
  on public.notifications_queue for select to authenticated
  using (public.is_mosque_admin(mosque_id, auth.uid()));

create policy "admins delete pending"
  on public.notifications_queue for delete to authenticated
  using (public.is_mosque_admin(mosque_id, auth.uid()) and status = 'pending');

-- Writes for status/attempts are service-role only (no policies).
