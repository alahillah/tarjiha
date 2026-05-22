-- ============================================================================
-- Team management: invites, role changes, removals
-- ============================================================================
-- Invites are stored separately so we can invite people by email even when
-- they don't yet have a profile. On accept, a mosque_admins row is created.
-- ============================================================================

create extension if not exists citext with schema extensions;

create table if not exists public.mosque_invites (
  id          uuid primary key default gen_random_uuid(),
  mosque_id   uuid not null references public.mosques(id) on delete cascade,
  email       extensions.citext not null,
  role        public.mosque_role not null,
  invited_by  uuid references auth.users(id) on delete set null,
  invited_at  timestamptz not null default now(),
  expires_at  timestamptz not null default (now() + interval '14 days'),
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id) on delete set null,
  revoked_at  timestamptz
);

create unique index if not exists mosque_invites_unique_pending
  on public.mosque_invites (mosque_id, email)
  where accepted_at is null and revoked_at is null;

create index if not exists mosque_invites_email_idx
  on public.mosque_invites (email)
  where accepted_at is null and revoked_at is null;

alter table public.mosque_invites enable row level security;

-- Invitee (matched by their auth email) can read their own pending invites.
-- Mosque admins with team.read can list invites for their mosque.
create policy "mosque_invites_select"
  on public.mosque_invites for select to authenticated
  using (
    (
      accepted_at is null and revoked_at is null
      and exists (
        select 1 from auth.users u
        where u.id = auth.uid()
          and lower(u.email) = lower(email::text)
      )
    )
    or public.has_mosque_permission(mosque_id, auth.uid(), 'team.read')
    or public.is_staff(auth.uid())
  );

-- Writes only via SECURITY DEFINER RPCs.
revoke insert, update, delete on public.mosque_invites from authenticated;

-- ============================================================================
-- RPC: invite_team_member(mosque, email, role)
-- ============================================================================
create or replace function public.invite_team_member(
  p_mosque uuid,
  p_email  text,
  p_role   public.mosque_role
)
returns public.mosque_invites
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean extensions.citext := nullif(lower(trim(p_email)), '')::extensions.citext;
  v_invite public.mosque_invites;
begin
  if v_clean is null then
    raise exception 'email required';
  end if;
  if p_role = 'owner' then
    raise exception 'cannot invite as owner; use transfer ownership flow';
  end if;
  if not public.has_mosque_permission(p_mosque, auth.uid(), 'team.invite') then
    raise exception 'permission denied: team.invite';
  end if;

  -- If already an accepted admin (matched by email -> user_id), short-circuit.
  if exists (
    select 1
    from public.mosque_admins a
    join auth.users u on u.id = a.user_id
    where a.mosque_id = p_mosque
      and lower(u.email) = v_clean::text
  ) then
    raise exception 'user is already a team member';
  end if;

  insert into public.mosque_invites (mosque_id, email, role, invited_by)
  values (p_mosque, v_clean, p_role, auth.uid())
  on conflict (mosque_id, email) where accepted_at is null and revoked_at is null
  do update set role = excluded.role,
                invited_by = excluded.invited_by,
                invited_at = now(),
                expires_at = now() + interval '14 days'
  returning * into v_invite;

  perform public.audit(
    'team.invited',
    p_mosque,
    v_invite.id,
    jsonb_build_object('email', v_clean::text, 'role', p_role::text)
  );

  return v_invite;
end;
$$;

revoke all on function public.invite_team_member(uuid, text, public.mosque_role) from public;
grant execute on function public.invite_team_member(uuid, text, public.mosque_role) to authenticated;

-- ============================================================================
-- RPC: revoke_team_invite(invite_id)
-- ============================================================================
create or replace function public.revoke_team_invite(p_invite uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.mosque_invites;
begin
  select * into v from public.mosque_invites where id = p_invite;
  if not found then raise exception 'invite not found'; end if;
  if v.accepted_at is not null then raise exception 'already accepted'; end if;
  if not public.has_mosque_permission(v.mosque_id, auth.uid(), 'team.invite') then
    raise exception 'permission denied: team.invite';
  end if;

  update public.mosque_invites set revoked_at = now() where id = p_invite;

  perform public.audit(
    'team.invite_revoked', v.mosque_id, v.id,
    jsonb_build_object('email', v.email::text, 'role', v.role::text)
  );
end;
$$;

revoke all on function public.revoke_team_invite(uuid) from public;
grant execute on function public.revoke_team_invite(uuid) to authenticated;

-- ============================================================================
-- RPC: list_my_team_invites() — invites awaiting the calling user
-- ============================================================================
create or replace function public.list_my_team_invites()
returns table (
  id          uuid,
  mosque_id   uuid,
  mosque_name text,
  role        public.mosque_role,
  invited_at  timestamptz,
  expires_at  timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select i.id,
         i.mosque_id,
         coalesce(m.name ->> 'en', m.name ->> 'ar', '') as mosque_name,
         i.role,
         i.invited_at,
         i.expires_at
  from public.mosque_invites i
  join public.mosques m on m.id = i.mosque_id
  join auth.users u on u.id = auth.uid()
  where i.accepted_at is null
    and i.revoked_at is null
    and i.expires_at > now()
    and lower(u.email) = lower(i.email::text)
  order by i.invited_at desc;
$$;

revoke all on function public.list_my_team_invites() from public;
grant execute on function public.list_my_team_invites() to authenticated;

-- ============================================================================
-- RPC: list_mosque_invites(mosque) — pending invites for the team UI
-- ============================================================================
create or replace function public.list_mosque_invites(p_mosque uuid)
returns setof public.mosque_invites
language sql
stable
security definer
set search_path = public
as $$
  select *
  from public.mosque_invites
  where mosque_id = p_mosque
    and accepted_at is null
    and revoked_at is null
    and expires_at > now()
    and (
      public.has_mosque_permission(p_mosque, auth.uid(), 'team.read')
      or public.is_staff(auth.uid())
    )
  order by invited_at desc;
$$;

revoke all on function public.list_mosque_invites(uuid) from public;
grant execute on function public.list_mosque_invites(uuid) to authenticated;

-- ============================================================================
-- RPC: accept_team_invite(invite_id) — caller accepts, becomes mosque_admin
-- ============================================================================
create or replace function public.accept_team_invite(p_invite uuid)
returns public.mosque_admins
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invite public.mosque_invites;
  v_email  text;
  v_admin  public.mosque_admins;
begin
  select * into v_invite from public.mosque_invites where id = p_invite for update;
  if not found then raise exception 'invite not found'; end if;
  if v_invite.accepted_at is not null then raise exception 'already accepted'; end if;
  if v_invite.revoked_at is not null then raise exception 'invite revoked'; end if;
  if v_invite.expires_at <= now() then raise exception 'invite expired'; end if;

  select email into v_email from auth.users where id = auth.uid();
  if lower(v_email) <> lower(v_invite.email::text) then
    raise exception 'invite is for a different email';
  end if;

  insert into public.mosque_admins (mosque_id, user_id, role, invited_by, invited_at, accepted_at)
  values (v_invite.mosque_id, auth.uid(), v_invite.role, v_invite.invited_by, v_invite.invited_at, now())
  on conflict (mosque_id, user_id) do update
    set role        = excluded.role,
        accepted_at = coalesce(public.mosque_admins.accepted_at, now())
  returning * into v_admin;

  update public.mosque_invites
     set accepted_at = now(), accepted_by = auth.uid()
   where id = p_invite;

  -- audit row is also emitted by the AFTER trigger on mosque_admins
  -- (admin.added / role_changed); the trigger covers role changes too.
  return v_admin;
end;
$$;

revoke all on function public.accept_team_invite(uuid) from public;
grant execute on function public.accept_team_invite(uuid) to authenticated;

-- ============================================================================
-- RPC: update_team_role(mosque, user, role)
-- ============================================================================
-- Cannot demote the last owner or promote anyone to owner here (transfer
-- ownership flow handles that separately and isn't implemented yet).
-- ============================================================================
create or replace function public.update_team_role(
  p_mosque uuid,
  p_user   uuid,
  p_role   public.mosque_role
)
returns public.mosque_admins
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.mosque_admins;
  v_owner_count int;
  v_admin public.mosque_admins;
begin
  if not public.has_mosque_permission(p_mosque, auth.uid(), 'team.role') then
    raise exception 'permission denied: team.role';
  end if;
  if p_role = 'owner' then
    raise exception 'use transfer ownership to change owner';
  end if;

  select * into v_existing
  from public.mosque_admins
  where mosque_id = p_mosque and user_id = p_user;
  if not found then raise exception 'member not found'; end if;
  if v_existing.role = 'owner' then
    raise exception 'cannot demote owner';
  end if;

  update public.mosque_admins set role = p_role
   where mosque_id = p_mosque and user_id = p_user
  returning * into v_admin;

  return v_admin;
end;
$$;

revoke all on function public.update_team_role(uuid, uuid, public.mosque_role) from public;
grant execute on function public.update_team_role(uuid, uuid, public.mosque_role) to authenticated;

-- ============================================================================
-- RPC: remove_team_member(mosque, user)
-- ============================================================================
create or replace function public.remove_team_member(
  p_mosque uuid,
  p_user   uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.mosque_admins;
begin
  if not public.has_mosque_permission(p_mosque, auth.uid(), 'team.remove') then
    raise exception 'permission denied: team.remove';
  end if;

  select * into v_existing
  from public.mosque_admins
  where mosque_id = p_mosque and user_id = p_user;
  if not found then raise exception 'member not found'; end if;
  if v_existing.role = 'owner' then
    raise exception 'cannot remove owner';
  end if;

  delete from public.mosque_admins
   where mosque_id = p_mosque and user_id = p_user;
end;
$$;

revoke all on function public.remove_team_member(uuid, uuid) from public;
grant execute on function public.remove_team_member(uuid, uuid) to authenticated;
