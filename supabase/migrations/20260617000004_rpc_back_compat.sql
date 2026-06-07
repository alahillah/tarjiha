-- ============================================================================
-- Backward-compatible RPC overloads (rollout bridge)
-- ============================================================================
-- Migrations 0001 + 0003 changed RPC signatures (apply_sheikh, single ->
-- 8-arg; submit_claim_for_review, evidence text -> text[]) and were pushed to
-- production before the matching app build is released. The currently-live app
-- still calls the OLD signatures, which now 404 (PostgREST PGRST202).
--
-- This migration restores the old signatures as ADDITIONAL overloads that
-- delegate to the new array-based storage. PostgREST resolves overloads by the
-- request's argument names, so the old app hits these shims while the new app
-- hits the new signatures. Once the new build is the minimum version, a later
-- migration can drop these shims (and the lax 2-arg apply_sheikh).
-- ============================================================================

-- ---- submit_claim_for_review: legacy single evidence_url ---------------------
create or replace function public.submit_claim_for_review(
  p_mosque_id     uuid,
  p_method        public.claim_method,
  p_contact_phone text,
  p_evidence_url  text,
  p_notes         text
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_id   uuid;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_method = 'on_site_code' then
    raise exception 'use submit_claim_with_code for on-site codes' using errcode = '22023';
  end if;

  insert into public.mosque_claims
    (mosque_id, claimant_id, method, contact_phone, evidence_paths, notes, status)
  values (
    p_mosque_id,
    v_user,
    p_method,
    nullif(trim(p_contact_phone), ''),
    case
      when nullif(trim(coalesce(p_evidence_url, '')), '') is not null
        then array[trim(p_evidence_url)]
      else '{}'::text[]
    end,
    nullif(trim(p_notes), ''),
    'pending'
  )
  returning id into v_id;

  update public.mosques
    set claim_status = 'pending'
    where id = p_mosque_id and claim_status = 'unclaimed';

  return v_id;
end;
$$;

revoke all on function public.submit_claim_for_review(uuid, public.claim_method, text, text, text) from public;
grant execute on function public.submit_claim_for_review(uuid, public.claim_method, text, text, text) to authenticated;

-- ---- apply_sheikh: legacy 2-arg (name + specialization only) -----------------
-- Restores the pre-0001 lax behaviour so the live app's "Apply" still works.
-- New columns stay null / default; staff still gate verification.
create or replace function public.apply_sheikh(
  p_display_name   text,
  p_specialization jsonb
) returns public.sheikh_profiles
language plpgsql
security definer
set search_path = public
as $$
declare v_row public.sheikh_profiles;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  if coalesce(trim(p_display_name), '') = '' then
    raise exception 'display_name required';
  end if;

  insert into public.sheikh_profiles
    (user_id, display_name, specialization, verification_status)
  values
    (auth.uid(), trim(p_display_name),
     coalesce(p_specialization, '{}'::jsonb), 'pending')
  on conflict (user_id) do update set
    display_name   = excluded.display_name,
    specialization = excluded.specialization,
    verification_status = case
      when public.sheikh_profiles.verification_status = 'verified' then 'verified'
      else 'pending'
    end::public.sheikh_verification_status
  returning * into v_row;

  perform public.audit('sheikh.applied', null, v_row.user_id, '{}'::jsonb);
  return v_row;
end;
$$;

revoke all on function public.apply_sheikh(text, jsonb) from public;
grant execute on function public.apply_sheikh(text, jsonb) to authenticated;

-- ---- staff_list_pending_claims: expose evidence_url again (+ evidence_paths) -
-- The live staff app reads `evidence_url`; the new app reads `evidence_paths`.
-- Return both so neither degrades during rollout.
drop function if exists public.staff_list_pending_claims(int);

create or replace function public.staff_list_pending_claims(
  p_limit int default 50
) returns table (
  id              uuid,
  mosque_id       uuid,
  mosque_name     jsonb,
  mosque_city     text,
  mosque_country  text,
  claimant_id     uuid,
  claimant_email  text,
  claimant_name   text,
  method          public.claim_method,
  evidence_url    text,
  evidence_paths  text[],
  contact_phone   text,
  notes           text,
  created_at      timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public._require_staff();
  return query
    select c.id, c.mosque_id, m.name, m.city::text, m.country_code::text,
           c.claimant_id, u.email::text, p.display_name::text, c.method,
           (case when array_length(c.evidence_paths, 1) >= 1
                 then c.evidence_paths[1] else null end)::text,
           c.evidence_paths, c.contact_phone::text, c.notes::text, c.created_at
      from public.mosque_claims c
      join public.mosques  m on m.id = c.mosque_id
      join auth.users      u on u.id = c.claimant_id
      left join public.profiles p on p.id = c.claimant_id
     where c.status = 'pending'
     order by c.created_at asc
     limit greatest(1, least(p_limit, 200));
end;
$$;

revoke all on function public.staff_list_pending_claims(int) from public;
grant execute on function public.staff_list_pending_claims(int) to authenticated;
