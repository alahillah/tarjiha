-- ============================================================================
-- Mosque claims — multiple evidence files (consistent with sheikh evidence)
-- ============================================================================
-- Claimants can now attach several photos/PDFs instead of a single file, the
-- same way Sheikh applicants do (sheikh_profiles.evidence_paths). Adds
-- mosque_claims.evidence_paths, backfills the legacy single evidence_url, and
-- switches submit_claim_for_review + staff_list_pending_claims to arrays.
-- The legacy evidence_url column is retained (deprecated, no longer written).
-- ============================================================================

alter table public.mosque_claims
  add column if not exists evidence_paths text[] not null default '{}';

-- Backfill existing single-file claims into the array (the column was just
-- added, so every existing row currently has the empty-array default).
update public.mosque_claims
   set evidence_paths = array[evidence_url]
 where evidence_url is not null
   and btrim(evidence_url) <> '';

-- ---- submit_claim_for_review (evidence array) -------------------------------
-- Signature changes (text -> text[]), so drop the old overload first.
drop function if exists public.submit_claim_for_review(uuid, public.claim_method, text, text, text);

create or replace function public.submit_claim_for_review(
  p_mosque_id      uuid,
  p_method         public.claim_method,
  p_contact_phone  text,
  p_evidence_paths text[],
  p_notes          text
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
    coalesce(p_evidence_paths, '{}'),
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

revoke all on function public.submit_claim_for_review(uuid, public.claim_method, text, text[], text) from public;
grant execute on function public.submit_claim_for_review(uuid, public.claim_method, text, text[], text) to authenticated;

-- ---- staff_list_pending_claims (return evidence array) ----------------------
-- Return-type change requires drop + recreate (CREATE OR REPLACE can't alter it).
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
           c.claimant_id, u.email::text, p.display_name::text,
           c.method, c.evidence_paths, c.contact_phone::text, c.notes::text, c.created_at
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
