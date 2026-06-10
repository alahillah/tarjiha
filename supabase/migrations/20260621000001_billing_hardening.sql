-- ============================================================================
-- Billing hardening: close the two remaining server-side paywall bypasses and
-- make the plan-tier sync trigger safe for manually granted 'custom' tiers.
-- ============================================================================
-- 1. update_mosque_branding checked 'mosque.edit' (a free permission), so the
--    branding paywall was client-only. It now checks 'branding.edit', which
--    is held by owner/admin AND pro-gated by is_pro_gated_permission().
-- 2. prayer_overrides insert/update RLS checked is_mosque_admin only, so the
--    overrides paywall was client-only. They now require the pro-gated
--    'prayer.override' permission (plus the existing claim-verified check).
--    Delete intentionally stays role-based so a downgraded mosque can still
--    remove leftover overrides that would otherwise keep affecting times.
-- 3. _sync_mosque_plan_from_subscription unconditionally rewrote plan_tier,
--    clobbering staff-granted 'custom' tiers when an unrelated 'pro'
--    subscription changed or was deleted. Subscription events now only touch
--    a 'custom' mosque when the subscription itself is the 'custom' one.
-- ============================================================================

-- ---- 1. Branding RPC: require the pro-gated branding.edit permission --------

create or replace function public.update_mosque_branding(
  p_mosque uuid,
  p_logo_url text default null,
  p_banner_url text default null,
  p_accent_color text default null,
  p_clear_logo boolean default false,
  p_clear_banner boolean default false,
  p_clear_accent boolean default false
) returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_changed jsonb := '{}'::jsonb;
begin
  if v_uid is null then
    raise exception 'auth required' using errcode = '42501';
  end if;
  if not public.has_mosque_permission(p_mosque, v_uid, 'branding.edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_accent_color is not null and p_accent_color !~ '^#([0-9a-fA-F]{6})$' then
    raise exception 'accent_color must be #RRGGBB' using errcode = '22023';
  end if;

  update public.mosques
     set logo_url     = case when p_clear_logo then null
                             when p_logo_url is not null then p_logo_url
                             else logo_url end,
         banner_url   = case when p_clear_banner then null
                             when p_banner_url is not null then p_banner_url
                             else banner_url end,
         accent_color = case when p_clear_accent then null
                             when p_accent_color is not null then p_accent_color
                             else accent_color end
   where id = p_mosque;

  if p_logo_url is not null or p_clear_logo   then v_changed := v_changed || jsonb_build_object('logo_url', p_logo_url); end if;
  if p_banner_url is not null or p_clear_banner then v_changed := v_changed || jsonb_build_object('banner_url', p_banner_url); end if;
  if p_accent_color is not null or p_clear_accent then v_changed := v_changed || jsonb_build_object('accent_color', p_accent_color); end if;

  perform public.audit('mosque.branding.update', p_mosque, p_mosque, v_changed);
end;
$$;

-- ---- 2. prayer_overrides: enforce the pro-gated prayer.override permission --

drop policy if exists "prayer_overrides_insert_admin" on public.prayer_overrides;
create policy "prayer_overrides_insert_admin"
  on public.prayer_overrides for insert to authenticated
  with check (
    public.has_mosque_permission(mosque_id, auth.uid(), 'prayer.override')
    and public.is_mosque_claim_verified(mosque_id)
  );

drop policy if exists "prayer_overrides_update_admin" on public.prayer_overrides;
create policy "prayer_overrides_update_admin"
  on public.prayer_overrides for update to authenticated
  using (public.is_mosque_admin(mosque_id, auth.uid()))
  with check (
    public.has_mosque_permission(mosque_id, auth.uid(), 'prayer.override')
    and public.is_mosque_claim_verified(mosque_id)
  );

-- ---- 3. Plan sync trigger: never clobber a manually granted custom tier -----

create or replace function public._sync_mosque_plan_from_subscription()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_effective public.plan_tier;
begin
  if (tg_op = 'DELETE') then
    update public.mosques
       set plan_tier = 'free'
     where id = old.mosque_id
       and (plan_tier <> 'custom' or old.tier = 'custom');
    return old;
  end if;

  v_effective := case
    when new.status in ('active','trialing','past_due') then new.tier
    else 'free'
  end;

  update public.mosques
     set plan_tier = v_effective
   where id = new.mosque_id
     and (plan_tier <> 'custom' or new.tier = 'custom');
  return new;
end;
$$;
