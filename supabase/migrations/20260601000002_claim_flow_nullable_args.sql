-- Coerce empty strings → NULL inside submit_claim_for_review so client
-- code (whose generated RPC types disallow null arguments) can still pass
-- "no value" by sending an empty string.

create or replace function public.submit_claim_for_review(
  p_mosque_id    uuid,
  p_method       public.claim_method,
  p_contact_phone text,
  p_evidence_url text,
  p_notes        text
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

  insert into public.mosque_claims (mosque_id, claimant_id, method, contact_phone, evidence_url, notes, status)
  values (
    p_mosque_id,
    v_user,
    p_method,
    nullif(trim(p_contact_phone), ''),
    nullif(trim(p_evidence_url), ''),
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
