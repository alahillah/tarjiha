-- ============================================================================
-- Allow invitees to decline a pending team invite.
-- Adds declined_at/declined_by columns, a decline_team_invite RPC, and keeps
-- declined invites out of the "pending" uniqueness/visibility scopes so the
-- same email can be re-invited later.
-- ============================================================================

alter table public.mosque_invites
  add column if not exists declined_at timestamptz,
  add column if not exists declined_by uuid references auth.users(id) on delete set null;

-- Recreate the partial uniqueness/lookup indexes so a declined invite frees the slot.
drop index if exists public.mosque_invites_unique_pending;
create unique index if not exists mosque_invites_unique_pending
  on public.mosque_invites (mosque_id, email)
  where accepted_at is null and revoked_at is null and declined_at is null;

drop index if exists public.mosque_invites_email_idx;
create index if not exists mosque_invites_email_idx
  on public.mosque_invites (email)
  where accepted_at is null and revoked_at is null and declined_at is null;

-- Invitee should no longer see an invite once they've declined it.
drop policy if exists "mosque_invites_select" on public.mosque_invites;
create policy "mosque_invites_select"
  on public.mosque_invites for select to authenticated
  using (
    (
      accepted_at is null and revoked_at is null and declined_at is null
      and exists (
        select 1 from auth.users u
        where u.id = auth.uid()
          and lower(u.email) = lower(email::text)
      )
    )
    or public.has_mosque_permission(mosque_id, auth.uid(), 'team.read')
    or public.is_staff(auth.uid())
  );

-- ============================================================================
-- RPC: decline_team_invite(invite_id)
-- ============================================================================
create or replace function public.decline_team_invite(p_invite uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invite public.mosque_invites;
  v_email  text;
begin
  select * into v_invite from public.mosque_invites where id = p_invite for update;
  if not found then raise exception 'invite not found'; end if;
  if v_invite.accepted_at is not null then raise exception 'already accepted'; end if;
  if v_invite.revoked_at is not null then raise exception 'invite revoked'; end if;
  if v_invite.declined_at is not null then return; end if;

  select email into v_email from auth.users where id = auth.uid();
  if lower(v_email) <> lower(v_invite.email::text) then
    raise exception 'invite is for a different email';
  end if;

  update public.mosque_invites
     set declined_at = now(), declined_by = auth.uid()
   where id = p_invite;
end;
$$;

revoke all on function public.decline_team_invite(uuid) from public;
grant execute on function public.decline_team_invite(uuid) to authenticated;
