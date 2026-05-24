-- Tarjiha — append-only audit log.
--
-- Captures admin / moderation / staff actions for accountability. Writes
-- happen via the public.audit(...) helper which is SECURITY DEFINER, so
-- both client-side (existing) RPCs and the dispatcher Edge Functions can
-- call it.  Reads are restricted: staff see everything; mosque admins see
-- entries scoped to their own mosques; nobody else.

create table public.audit_log (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references auth.users(id) on delete set null,
  action      text not null,            -- e.g. 'claim.approved', 'flag.resolved', 'admin.invited'
  mosque_id   uuid references public.mosques(id) on delete set null,
  target_id   uuid,                     -- generic target (claim id, flag id, user id, …)
  details     jsonb,
  created_at  timestamptz not null default now()
);

create index audit_log_mosque_idx  on public.audit_log (mosque_id, created_at desc);
create index audit_log_actor_idx   on public.audit_log (actor_id,  created_at desc);
create index audit_log_action_idx  on public.audit_log (action,    created_at desc);

alter table public.audit_log enable row level security;

-- staff: read everything.
create policy "audit_staff_select"
  on public.audit_log
  for select to authenticated
  using (public.is_staff(auth.uid()));

-- mosque admins: read entries for their own mosques.
create policy "audit_mosque_admin_select"
  on public.audit_log
  for select to authenticated
  using (
    mosque_id is not null
    and public.is_mosque_admin(mosque_id, auth.uid())
  );

-- No direct inserts/updates/deletes — the public.audit() helper below is
-- the only writer, and it runs as SECURITY DEFINER.

-- ----------------------------------------------------------------------------
-- audit helper
-- ----------------------------------------------------------------------------

create or replace function public.audit(
  p_action    text,
  p_mosque_id uuid,
  p_target_id uuid,
  p_details   jsonb
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_log (actor_id, action, mosque_id, target_id, details)
  values (auth.uid(), p_action, p_mosque_id, p_target_id, p_details);
end;
$$;

revoke all on function public.audit(text, uuid, uuid, jsonb) from public;
grant execute on function public.audit(text, uuid, uuid, jsonb) to authenticated;

-- ----------------------------------------------------------------------------
-- Patch existing staff / claim RPCs to emit audit rows.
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
  v_claim public.mosque_claims%rowtype;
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

  perform public.audit(
    case when p_approve then 'claim.approved' else 'claim.rejected' end,
    v_claim.mosque_id,
    v_claim.id,
    jsonb_build_object(
      'method',      v_claim.method,
      'claimant_id', v_claim.claimant_id,
      'notes',       nullif(trim(coalesce(p_notes, '')), '')
    )
  );
end;
$$;

create or replace function public.staff_resolve_flag(
  p_flag_id  uuid,
  p_archive  boolean default false,
  p_notes    text default null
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

  perform public.audit(
    'flag.resolved',
    v_flag.mosque_id,
    v_flag.id,
    jsonb_build_object(
      'reason',  v_flag.reason,
      'archived', p_archive,
      'notes',   nullif(trim(coalesce(p_notes, '')), '')
    )
  );
end;
$$;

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

  update public.mosque_claim_codes
    set used_at = now(), used_by = v_user
    where id = v_code_row.id;

  insert into public.mosque_claims (mosque_id, claimant_id, method, status, reviewed_at, reviewer_notes)
  values (p_mosque_id, v_user, 'on_site_code', 'verified', now(), 'auto: on-site code')
  returning id into v_claim_id;

  insert into public.mosque_admins (mosque_id, user_id, role, accepted_at)
  values (p_mosque_id, v_user, 'owner', now())
  on conflict (mosque_id, user_id) do update
    set role = excluded.role,
        accepted_at = coalesce(public.mosque_admins.accepted_at, now());

  update public.mosques
    set claim_status = 'verified',
        status = case when status = 'draft' then 'active' else status end
    where id = p_mosque_id;

  perform public.audit(
    'claim.auto_verified',
    p_mosque_id,
    v_claim_id,
    jsonb_build_object('method', 'on_site_code', 'distance_m', round(v_distance))
  );

  return v_claim_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- Trigger: log every change to mosque_admins (invites, role changes, removals).
-- ----------------------------------------------------------------------------

create or replace function public._audit_mosque_admins()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.audit('admin.added', new.mosque_id, new.user_id,
      jsonb_build_object('role', new.role));
  elsif tg_op = 'UPDATE' and new.role is distinct from old.role then
    perform public.audit('admin.role_changed', new.mosque_id, new.user_id,
      jsonb_build_object('from', old.role, 'to', new.role));
  elsif tg_op = 'DELETE' then
    perform public.audit('admin.removed', old.mosque_id, old.user_id,
      jsonb_build_object('role', old.role));
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists mosque_admins_audit on public.mosque_admins;
create trigger mosque_admins_audit
  after insert or update or delete on public.mosque_admins
  for each row execute function public._audit_mosque_admins();

-- ----------------------------------------------------------------------------
-- Staff RPC to read the global feed (avoids RLS join cost).
-- ----------------------------------------------------------------------------

create or replace function public.staff_list_audit(
  p_limit int default 100
) returns table (
  id          uuid,
  actor_id    uuid,
  actor_email text,
  action      text,
  mosque_id   uuid,
  mosque_name jsonb,
  target_id   uuid,
  details     jsonb,
  created_at  timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public._require_staff();
  return query
    select a.id, a.actor_id, u.email::text, a.action::text,
           a.mosque_id, m.name, a.target_id, a.details, a.created_at
      from public.audit_log a
      left join auth.users   u on u.id = a.actor_id
      left join public.mosques m on m.id = a.mosque_id
     order by a.created_at desc
     limit greatest(1, least(p_limit, 500));
end;
$$;

revoke all on function public.staff_list_audit(int) from public;
grant execute on function public.staff_list_audit(int) to authenticated;
