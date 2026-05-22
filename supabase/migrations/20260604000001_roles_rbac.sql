-- ============================================================================
-- Roles & permissions matrix for mosque_admins
-- ============================================================================
-- A small, hardcoded permission system on top of public.mosque_role.
-- Permissions are stable strings grouped by area; future RLS / RPCs can call
-- public.has_mosque_permission(mosque, user, permission) to gate writes.
--
-- Matrix (one row per role => array of permission strings):
--   owner          : everything (incl. billing + ownership transfer + delete)
--   admin          : everything except billing.* and mosque.transfer / mosque.delete
--   moderator      : members.*, events.*, announcements.*, flags.resolve
--   muezzin        : prayer.* (calc method, iqamah rules, overrides)
--   content_editor : events.write, announcements.write (no delete, no members)
-- ============================================================================

create or replace function public.role_permissions(p_role public.mosque_role)
returns text[]
language sql
stable
as $$
  select case p_role
    when 'owner' then array[
      'mosque.edit', 'mosque.delete', 'mosque.transfer',
      'billing.read', 'billing.manage',
      'team.read', 'team.invite', 'team.role', 'team.remove',
      'members.read', 'members.remove',
      'prayer.edit', 'prayer.override',
      'events.read', 'events.write', 'events.delete',
      'announcements.read', 'announcements.write', 'announcements.delete',
      'flags.resolve', 'branding.edit', 'insights.read'
    ]
    when 'admin' then array[
      'mosque.edit',
      'team.read', 'team.invite', 'team.role', 'team.remove',
      'members.read', 'members.remove',
      'prayer.edit', 'prayer.override',
      'events.read', 'events.write', 'events.delete',
      'announcements.read', 'announcements.write', 'announcements.delete',
      'flags.resolve', 'branding.edit', 'insights.read'
    ]
    when 'moderator' then array[
      'team.read',
      'members.read', 'members.remove',
      'events.read', 'events.write', 'events.delete',
      'announcements.read', 'announcements.write', 'announcements.delete',
      'flags.resolve', 'insights.read'
    ]
    when 'muezzin' then array[
      'team.read',
      'prayer.edit', 'prayer.override'
    ]
    when 'content_editor' then array[
      'team.read',
      'events.read', 'events.write',
      'announcements.read', 'announcements.write'
    ]
  end;
$$;

revoke all on function public.role_permissions(public.mosque_role) from public;
grant execute on function public.role_permissions(public.mosque_role) to authenticated;

-- Has-permission predicate (SECURITY DEFINER so it sees mosque_admins regardless
-- of caller RLS, matching the pattern used by is_mosque_admin).
create or replace function public.has_mosque_permission(
  p_mosque uuid,
  p_user   uuid,
  p_perm   text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.mosque_admins a
    where a.mosque_id = p_mosque
      and a.user_id   = p_user
      and a.accepted_at is not null
      and p_perm = any (public.role_permissions(a.role))
  );
$$;

revoke all on function public.has_mosque_permission(uuid, uuid, text) from public;
grant execute on function public.has_mosque_permission(uuid, uuid, text) to authenticated;

-- ============================================================================
-- RPC: my_mosque_permissions(mosque) -> text[]
-- ============================================================================
-- Returns the calling user's permission set for a mosque. Empty array if the
-- user isn't an accepted admin. The client uses this to drive UI gating.
-- ============================================================================

create or replace function public.my_mosque_permissions(p_mosque uuid)
returns table (
  role public.mosque_role,
  permissions text[]
)
language sql
stable
security definer
set search_path = public
as $$
  select a.role, public.role_permissions(a.role)
  from public.mosque_admins a
  where a.mosque_id = p_mosque
    and a.user_id   = auth.uid()
    and a.accepted_at is not null;
$$;

revoke all on function public.my_mosque_permissions(uuid) from public;
grant execute on function public.my_mosque_permissions(uuid) to authenticated;

-- ============================================================================
-- RPC: list_mosque_team(mosque) -> roster for admin UI
-- ============================================================================
-- Returns the admin roster (with display_name + avatar) for a mosque. Caller
-- must have team.read. Includes pending (not-yet-accepted) invites.
-- ============================================================================

create or replace function public.list_mosque_team(p_mosque uuid)
returns table (
  user_id     uuid,
  role        public.mosque_role,
  display_name text,
  invited_by  uuid,
  invited_at  timestamptz,
  accepted_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select a.user_id,
         a.role,
         p.display_name,
         a.invited_by,
         a.invited_at,
         a.accepted_at
  from public.mosque_admins a
  left join public.profiles p on p.id = a.user_id
  where a.mosque_id = p_mosque
    and (
      public.has_mosque_permission(p_mosque, auth.uid(), 'team.read')
      or public.is_staff(auth.uid())
    )
  order by
    case a.role
      when 'owner' then 0
      when 'admin' then 1
      when 'moderator' then 2
      when 'muezzin' then 3
      when 'content_editor' then 4
    end,
    a.accepted_at nulls last,
    a.invited_at;
$$;

revoke all on function public.list_mosque_team(uuid) from public;
grant execute on function public.list_mosque_team(uuid) to authenticated;
