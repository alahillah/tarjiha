-- ============================================================================
-- Enforce claim verification server-side for iqamah rules & prayer overrides.
-- The mobile UI only lets verified-mosque admins manage these, but the RLS
-- write policies checked admin role alone, so a crafted API call could write
-- rules/overrides for an unverified mosque. Require claim_status = 'verified'
-- on writes (reads stay unchanged so existing rules remain publicly visible).
-- ============================================================================

create or replace function public.is_mosque_claim_verified(p_mosque uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.mosques m
    where m.id = p_mosque and m.claim_status = 'verified'
  );
$$;

revoke all on function public.is_mosque_claim_verified(uuid) from public;
grant execute on function public.is_mosque_claim_verified(uuid) to authenticated;

-- ---- iqamah_rules -----------------------------------------------------------
drop policy if exists "iqamah_rules_insert_admin" on public.iqamah_rules;
create policy "iqamah_rules_insert_admin"
  on public.iqamah_rules for insert to authenticated
  with check (
    public.is_mosque_admin(mosque_id, auth.uid())
    and public.is_mosque_claim_verified(mosque_id)
  );

drop policy if exists "iqamah_rules_update_admin" on public.iqamah_rules;
create policy "iqamah_rules_update_admin"
  on public.iqamah_rules for update to authenticated
  using (public.is_mosque_admin(mosque_id, auth.uid()))
  with check (
    public.is_mosque_admin(mosque_id, auth.uid())
    and public.is_mosque_claim_verified(mosque_id)
  );

-- ---- prayer_overrides -------------------------------------------------------
drop policy if exists "prayer_overrides_insert_admin" on public.prayer_overrides;
create policy "prayer_overrides_insert_admin"
  on public.prayer_overrides for insert to authenticated
  with check (
    public.is_mosque_admin(mosque_id, auth.uid())
    and public.is_mosque_claim_verified(mosque_id)
  );

drop policy if exists "prayer_overrides_update_admin" on public.prayer_overrides;
create policy "prayer_overrides_update_admin"
  on public.prayer_overrides for update to authenticated
  using (public.is_mosque_admin(mosque_id, auth.uid()))
  with check (
    public.is_mosque_admin(mosque_id, auth.uid())
    and public.is_mosque_claim_verified(mosque_id)
  );
