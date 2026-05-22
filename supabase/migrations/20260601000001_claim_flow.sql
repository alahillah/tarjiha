-- Tarjiha — claim verification: on-site codes + claim submission/review RPCs.
--
-- The "on-site code" model:
--   * A trusted creator (existing admin, or Tarjiha staff for greenfield
--     mosques) generates a short alphanumeric code that is printed and
--     displayed at the physical mosque.
--   * A user standing inside the mosque submits the code; the server
--     verifies it matches and that the device's coordinates are within a
--     small radius of the mosque. On success the claim is auto-approved
--     and the user becomes the mosque owner.
--   * Phone / document methods remain as fallback paths reviewed by
--     Tarjiha staff (handled in the moderation dashboard, future todo).

create table public.mosque_claim_codes (
  id          uuid primary key default gen_random_uuid(),
  mosque_id   uuid not null references public.mosques(id) on delete cascade,
  code_hash   text not null,           -- sha256 of the printed code
  expires_at  timestamptz not null,
  used_at     timestamptz,
  used_by     uuid references auth.users(id) on delete set null,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create unique index mosque_claim_codes_hash_idx on public.mosque_claim_codes (code_hash);
create index mosque_claim_codes_mosque_idx on public.mosque_claim_codes (mosque_id);

alter table public.mosque_claim_codes enable row level security;

-- Admins of the mosque can create/list/delete unused codes; nobody else
-- can read them (clients only submit the plain code to a SECURITY DEFINER
-- function below, which looks up by hash).
create policy "admins manage codes"
  on public.mosque_claim_codes
  for all to authenticated
  using (public.is_mosque_admin(mosque_id, auth.uid()))
  with check (public.is_mosque_admin(mosque_id, auth.uid()));

-- ----------------------------------------------------------------------------
-- Hash helper (sha256 hex of normalised code: trimmed + uppercased)
-- ----------------------------------------------------------------------------

create or replace function public._claim_code_hash(p_code text)
returns text
language sql
immutable
as $$
  select encode(extensions.digest(upper(trim(p_code)), 'sha256'), 'hex');
$$;

-- ----------------------------------------------------------------------------
-- create_claim_code: admins generate a code (we accept it from the caller
-- so the caller can print it without round-tripping; server only stores
-- the hash). Returns the code id + expiry.
-- ----------------------------------------------------------------------------

create or replace function public.create_claim_code(
  p_mosque_id uuid,
  p_code      text,
  p_ttl_days  int default 30
) returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id uuid;
begin
  if not public.is_mosque_admin(p_mosque_id, auth.uid()) then
    raise exception 'not an admin of this mosque' using errcode = '42501';
  end if;
  if p_code is null or length(trim(p_code)) < 6 then
    raise exception 'code must be at least 6 characters' using errcode = '22023';
  end if;
  insert into public.mosque_claim_codes (mosque_id, code_hash, expires_at, created_by)
  values (p_mosque_id, public._claim_code_hash(p_code), now() + (p_ttl_days || ' days')::interval, auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.create_claim_code(uuid, text, int) from public;
grant execute on function public.create_claim_code(uuid, text, int) to authenticated;

-- ----------------------------------------------------------------------------
-- submit_claim_with_code: the public entry point used by the claim flow.
-- Looks up the code by hash, validates expiry + proximity, marks it used,
-- inserts a verified claim row, makes the caller the mosque owner, and
-- flips the mosque to claim_status='verified' + status='active'.
-- ----------------------------------------------------------------------------

create or replace function public.submit_claim_with_code(
  p_mosque_id  uuid,
  p_code       text,
  p_user_lat   double precision,
  p_user_lng   double precision,
  p_radius_m   int default 300
) returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user      uuid := auth.uid();
  v_code_row  public.mosque_claim_codes%rowtype;
  v_distance  double precision;
  v_claim_id  uuid;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  select * into v_code_row
    from public.mosque_claim_codes
    where mosque_id = p_mosque_id
      and code_hash = public._claim_code_hash(p_code)
    limit 1;

  if not found then
    raise exception 'invalid code' using errcode = '22023';
  end if;
  if v_code_row.used_at is not null then
    raise exception 'code already used' using errcode = '22023';
  end if;
  if v_code_row.expires_at < now() then
    raise exception 'code expired' using errcode = '22023';
  end if;

  select extensions.ST_Distance(
           m.location,
           extensions.ST_SetSRID(extensions.ST_MakePoint(p_user_lng, p_user_lat), 4326)::extensions.geography
         )
    into v_distance
    from public.mosques m
    where m.id = p_mosque_id;

  if v_distance is null then
    raise exception 'mosque has no location set' using errcode = '22023';
  end if;
  if v_distance > p_radius_m then
    raise exception 'too far from the mosque (% m)', round(v_distance)
      using errcode = '22023';
  end if;

  -- Mark code used.
  update public.mosque_claim_codes
    set used_at = now(), used_by = v_user
    where id = v_code_row.id;

  -- Insert verified claim row for the audit trail.
  insert into public.mosque_claims (mosque_id, claimant_id, method, status, reviewed_at, reviewer_notes)
  values (p_mosque_id, v_user, 'on_site_code', 'verified', now(), 'auto: on-site code')
  returning id into v_claim_id;

  -- Promote claimant to owner (idempotent).
  insert into public.mosque_admins (mosque_id, user_id, role, accepted_at)
  values (p_mosque_id, v_user, 'owner', now())
  on conflict (mosque_id, user_id) do update
    set role = excluded.role,
        accepted_at = coalesce(public.mosque_admins.accepted_at, now());

  -- Flip mosque to verified + active.
  update public.mosques
    set claim_status = 'verified',
        status = case when status = 'draft' then 'active' else status end
    where id = p_mosque_id;

  return v_claim_id;
end;
$$;

revoke all on function public.submit_claim_with_code(uuid, text, double precision, double precision, int) from public;
grant execute on function public.submit_claim_with_code(uuid, text, double precision, double precision, int) to authenticated;

-- ----------------------------------------------------------------------------
-- submit_claim_for_review: phone or document path. Inserts a pending claim;
-- Tarjiha staff (or owner-admins) will review in the moderation dashboard.
-- ----------------------------------------------------------------------------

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
  values (p_mosque_id, v_user, p_method, p_contact_phone, p_evidence_url, p_notes, 'pending')
  returning id into v_id;

  -- Move mosque from unclaimed → pending so the UI reflects it.
  update public.mosques
    set claim_status = 'pending'
    where id = p_mosque_id and claim_status = 'unclaimed';

  return v_id;
end;
$$;

revoke all on function public.submit_claim_for_review(uuid, public.claim_method, text, text, text) from public;
grant execute on function public.submit_claim_for_review(uuid, public.claim_method, text, text, text) to authenticated;
