-- Tarjiha — moderation dashboard backbone.
--
-- Adds a profiles.is_staff flag (Tarjiha internal team) and SECURITY
-- DEFINER RPCs that the staff-only dashboard uses to review the manual
-- claim queue and the community flag queue. All RPCs check is_staff and
-- raise on failure.

alter table public.profiles
  add column if not exists is_staff boolean not null default false;

create index if not exists profiles_is_staff_idx
  on public.profiles (is_staff) where is_staff;

-- ----------------------------------------------------------------------------
-- helpers
-- ----------------------------------------------------------------------------

create or replace function public.is_staff(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(select 1 from public.profiles where id = p_user and is_staff);
$$;

revoke all on function public.is_staff(uuid) from public;
grant execute on function public.is_staff(uuid) to authenticated;

create or replace function public._require_staff()
returns void
language plpgsql
as $$
begin
  if not public.is_staff(auth.uid()) then
    raise exception 'staff only' using errcode = '42501';
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- staff_list_pending_claims: rows for the moderation dashboard
-- ----------------------------------------------------------------------------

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
           c.method, c.evidence_url::text, c.contact_phone::text, c.notes::text, c.created_at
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

-- ----------------------------------------------------------------------------
-- staff_decide_claim: approve or reject. On approve, promote claimant to
-- owner and flip the mosque to verified + active.
-- ----------------------------------------------------------------------------

create or replace function public.staff_decide_claim(
  p_claim_id uuid,
  p_approve  boolean,
  p_notes    text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claim  public.mosque_claims%rowtype;
begin
  perform public._require_staff();

  select * into v_claim from public.mosque_claims where id = p_claim_id for update;
  if not found then
    raise exception 'claim not found' using errcode = '22023';
  end if;
  if v_claim.status <> 'pending' then
    raise exception 'claim already decided' using errcode = '22023';
  end if;

  update public.mosque_claims
     set status         = case when p_approve then 'verified'::public.claim_status
                               else 'rejected'::public.claim_status end,
         reviewer_id    = auth.uid(),
         reviewer_notes = nullif(trim(coalesce(p_notes, '')), ''),
         reviewed_at    = now()
   where id = p_claim_id;

  if p_approve then
    insert into public.mosque_admins (mosque_id, user_id, role, accepted_at)
    values (v_claim.mosque_id, v_claim.claimant_id, 'owner', now())
    on conflict (mosque_id, user_id) do update
      set role = excluded.role,
          accepted_at = coalesce(public.mosque_admins.accepted_at, now());

    update public.mosques
       set claim_status = 'verified',
           status = case when status = 'draft' then 'active' else status end
     where id = v_claim.mosque_id;
  else
    -- If no other approved/pending claims remain, drop back to unclaimed.
    update public.mosques m
       set claim_status = 'unclaimed'
     where m.id = v_claim.mosque_id
       and m.claim_status = 'pending'
       and not exists (
         select 1 from public.mosque_claims c2
          where c2.mosque_id = m.id
            and c2.status in ('pending', 'verified')
            and c2.id <> p_claim_id
       );
  end if;
end;
$$;

revoke all on function public.staff_decide_claim(uuid, boolean, text) from public;
grant execute on function public.staff_decide_claim(uuid, boolean, text) to authenticated;

-- ----------------------------------------------------------------------------
-- staff_list_open_flags: community flags awaiting moderation
-- ----------------------------------------------------------------------------

create or replace function public.staff_list_open_flags(
  p_limit int default 50
) returns table (
  id           uuid,
  mosque_id    uuid,
  mosque_name  jsonb,
  reason       text,
  details      text,
  reporter_id  uuid,
  created_at   timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public._require_staff();
  return query
    select f.id, f.mosque_id, m.name, f.reason::text, f.details,
           f.reporter_id, f.created_at
      from public.flags f
      join public.mosques m on m.id = f.mosque_id
     where f.status = 'open'
     order by f.created_at asc
     limit greatest(1, least(p_limit, 200));
end;
$$;

revoke all on function public.staff_list_open_flags(int) from public;
grant execute on function public.staff_list_open_flags(int) to authenticated;

-- ----------------------------------------------------------------------------
-- staff_resolve_flag: mark a flag resolved, optionally archiving the mosque.
-- ----------------------------------------------------------------------------

create or replace function public.staff_resolve_flag(
  p_flag_id      uuid,
  p_archive      boolean default false,
  p_notes        text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_flag public.flags%rowtype;
begin
  perform public._require_staff();
  select * into v_flag from public.flags where id = p_flag_id for update;
  if not found then
    raise exception 'flag not found' using errcode = '22023';
  end if;

  update public.flags
     set status = 'resolved',
         resolver_id = auth.uid(),
         resolver_notes = nullif(trim(coalesce(p_notes, '')), ''),
         resolved_at = now()
   where id = p_flag_id;

  if p_archive then
    update public.mosques set status = 'archived' where id = v_flag.mosque_id;
  end if;
end;
$$;

revoke all on function public.staff_resolve_flag(uuid, boolean, text) from public;
grant execute on function public.staff_resolve_flag(uuid, boolean, text) to authenticated;
