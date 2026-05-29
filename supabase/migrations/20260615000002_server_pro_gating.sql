-- ============================================================================
-- Server-side Pro entitlement enforcement.
-- ============================================================================
-- public.has_mosque_permission() previously authorised writes based ONLY on the
-- caller's role, never on the mosque's plan_tier. Every Pro feature was gated in
-- the mobile client (ProGate / entitlements) but not on the server, so a crafted
-- request straight to the RPCs / tables could create events, announcements,
-- branding, special-day overrides, manage the team, or read insights for a FREE
-- mosque — bypassing the paywall entirely.
--
-- Fix: keep the existing role check, but additionally require the mosque to be on
-- a paid tier ('pro' or 'custom') for the set of Pro-gated permissions. Free
-- capabilities (reads, mosque.edit, prayer.edit, flags, basic membership) are
-- unchanged. The gated set mirrors the client's Pro features: events,
-- announcements, branding, insights, special-day overrides and team management.
-- ============================================================================

create or replace function public.is_pro_gated_permission(p_perm text)
returns boolean
language sql
immutable
as $$
  select p_perm = any (array[
    'team.invite', 'team.role', 'team.remove',
    'prayer.override',
    'events.write', 'events.delete',
    'announcements.write', 'announcements.delete',
    'branding.edit',
    'insights.read'
  ]::text[]);
$$;

revoke all on function public.is_pro_gated_permission(text) from public;
grant execute on function public.is_pro_gated_permission(text) to authenticated;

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
  select
    exists (
      select 1
      from public.mosque_admins a
      where a.mosque_id = p_mosque
        and a.user_id   = p_user
        and a.accepted_at is not null
        and p_perm = any (public.role_permissions(a.role))
    )
    and (
      not public.is_pro_gated_permission(p_perm)
      or exists (
        select 1
        from public.mosques m
        where m.id = p_mosque
          and m.plan_tier in ('pro', 'custom')
      )
    );
$$;

revoke all on function public.has_mosque_permission(uuid, uuid, text) from public;
grant execute on function public.has_mosque_permission(uuid, uuid, text) to authenticated;
