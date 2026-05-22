-- ============================================================================
-- Admin dashboard: mosque_admin_overview RPC
-- ============================================================================
-- Returns a small set of KPIs and the next upcoming prayer for the dashboard
-- header. Caller must be an accepted admin of the mosque (or staff).
-- ============================================================================

create or replace function public.mosque_admin_overview(p_mosque uuid)
returns table (
  member_count     bigint,
  admin_count      bigint,
  pending_invites  bigint,
  open_flags       bigint,
  pending_claims   bigint,
  next_prayer      public.prayer_name,
  next_adhan_at    timestamptz,
  next_iqamah_at   timestamptz,
  caller_role      public.mosque_role
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role public.mosque_role;
begin
  select role into v_role
  from public.mosque_admins
  where mosque_id = p_mosque
    and user_id = auth.uid()
    and accepted_at is not null;

  if v_role is null and not public.is_staff(auth.uid()) then
    raise exception 'permission denied';
  end if;

  return query
  select
    (select count(*) from public.mosque_members mm where mm.mosque_id = p_mosque),
    (select count(*) from public.mosque_admins ma where ma.mosque_id = p_mosque and ma.accepted_at is not null),
    (select count(*) from public.mosque_invites mi
       where mi.mosque_id = p_mosque
         and mi.accepted_at is null and mi.revoked_at is null
         and mi.expires_at > now()),
    (select count(*) from public.flags f where f.mosque_id = p_mosque and f.status = 'open'),
    (select count(*) from public.mosque_claims c where c.mosque_id = p_mosque and c.status = 'pending'),
    n.prayer,
    n.adhan_at,
    n.iqamah_at,
    v_role
  from (
    select prayer, adhan_at, iqamah_at
    from public.prayer_schedule_cache
    where mosque_id = p_mosque and adhan_at > now()
    order by adhan_at asc
    limit 1
  ) n;
end;
$$;

revoke all on function public.mosque_admin_overview(uuid) from public;
grant execute on function public.mosque_admin_overview(uuid) to authenticated;
