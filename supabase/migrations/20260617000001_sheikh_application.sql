-- ============================================================================
-- Sheikh application — richer profile fields + staff review queue
-- ============================================================================
-- Strengthens the "Apply to be a Sheikh" flow so staff can judge legitimacy:
-- applicants must supply credentials, a country, a contact, and at least one
-- proof document (stored in the private `sheikh-evidence` bucket — see
-- 20260617000002_sheikh_evidence_bucket.sql). Adds a staff list RPC so the
-- moderation dashboard can surface pending applicants; the decision RPC
-- (staff_verify_sheikh) already exists in 20260616000003_feed_rpcs.sql.
-- ============================================================================

-- ---- new profile columns ----------------------------------------------------
alter table public.sheikh_profiles
  add column if not exists bio            text,
  add column if not exists credentials    text,
  add column if not exists country        text,
  add column if not exists contact_email  text,
  add column if not exists contact_phone  text,
  add column if not exists evidence_paths text[] not null default '{}';

-- ---- apply_sheikh (widened) -------------------------------------------------
-- Drop the old 2-arg overload before recreating with the wider signature so we
-- don't leave a stale overload callable behind.
drop function if exists public.apply_sheikh(text, jsonb);

create or replace function public.apply_sheikh(
  p_display_name   text,
  p_specialization jsonb,
  p_bio            text,
  p_credentials    text,
  p_country        text,
  p_contact_email  text,
  p_contact_phone  text,
  p_evidence_paths text[]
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

  -- Legitimacy bar: credentials + country + a contact + >= 1 proof document.
  if coalesce(trim(p_credentials), '') = '' then
    raise exception 'credentials required';
  end if;
  if coalesce(trim(p_country), '') = '' then
    raise exception 'country required';
  end if;
  if coalesce(trim(p_contact_email), '') = ''
     and coalesce(trim(p_contact_phone), '') = '' then
    raise exception 'contact required';
  end if;
  if p_evidence_paths is null or array_length(p_evidence_paths, 1) is null then
    raise exception 'evidence required';
  end if;

  insert into public.sheikh_profiles
    (user_id, display_name, specialization, bio, credentials, country,
     contact_email, contact_phone, evidence_paths, verification_status)
  values
    (auth.uid(), trim(p_display_name),
     coalesce(p_specialization, '{}'::jsonb),
     nullif(trim(coalesce(p_bio, '')), ''),
     trim(p_credentials),
     trim(p_country),
     nullif(trim(coalesce(p_contact_email, '')), ''),
     nullif(trim(coalesce(p_contact_phone, '')), ''),
     p_evidence_paths,
     'pending')
  on conflict (user_id) do update set
    display_name   = excluded.display_name,
    specialization = excluded.specialization,
    bio            = excluded.bio,
    credentials    = excluded.credentials,
    country        = excluded.country,
    contact_email  = excluded.contact_email,
    contact_phone  = excluded.contact_phone,
    evidence_paths = excluded.evidence_paths,
    -- re-applying resets a rejected profile back to pending
    verification_status = case
      when public.sheikh_profiles.verification_status = 'verified' then 'verified'
      else 'pending'
    end::public.sheikh_verification_status
  returning * into v_row;

  perform public.audit('sheikh.applied', null, v_row.user_id, '{}'::jsonb);
  return v_row;
end;
$$;

revoke all on function public.apply_sheikh(text, jsonb, text, text, text, text, text, text[]) from public;
grant execute on function public.apply_sheikh(text, jsonb, text, text, text, text, text, text[]) to authenticated;

-- ---- staff_list_pending_sheikhs ---------------------------------------------
-- Rows for the staff moderation dashboard's Sheikhs tab. Modeled on
-- staff_list_pending_claims (20260602000001_moderation.sql).
create or replace function public.staff_list_pending_sheikhs(
  p_limit int default 50
) returns table (
  user_id        uuid,
  display_name   text,
  specialization jsonb,
  bio            text,
  credentials    text,
  country        text,
  contact_email  text,
  contact_phone  text,
  evidence_paths text[],
  account_email  text,
  created_at     timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public._require_staff();
  return query
    select sp.user_id, sp.display_name, sp.specialization, sp.bio,
           sp.credentials, sp.country, sp.contact_email, sp.contact_phone,
           sp.evidence_paths, u.email::text, sp.created_at
      from public.sheikh_profiles sp
      join auth.users u on u.id = sp.user_id
     where sp.verification_status = 'pending'
     order by sp.created_at asc
     limit greatest(1, least(p_limit, 200));
end;
$$;

revoke all on function public.staff_list_pending_sheikhs(int) from public;
grant execute on function public.staff_list_pending_sheikhs(int) to authenticated;
