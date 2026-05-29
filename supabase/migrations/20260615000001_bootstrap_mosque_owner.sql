-- ============================================================================
-- Bootstrap the creator of a mosque as its owner.
-- ============================================================================
-- Previously, creating a mosque (client-side insert into public.mosques, or any
-- other insert path) added NO row to public.mosque_admins. Because
-- has_mosque_permission / is_mosque_admin are driven entirely by mosque_admins,
-- the person who added a mosque could not manage it at all: they had zero
-- permissions over their own listing and the only ways to become an admin were
-- the claim flow or being invited by an existing admin (of which there were
-- none). This left every self-created mosque effectively orphaned.
--
-- Fix: an AFTER INSERT trigger that grants the creator the 'owner' role with an
-- accepted invitation. It is idempotent (on conflict do nothing) so it is safe
-- alongside the claim/approval flows that also insert an owner row, and it only
-- fires when created_by is set.
-- ============================================================================

create or replace function public.bootstrap_mosque_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.created_by is not null then
    insert into public.mosque_admins (mosque_id, user_id, role, accepted_at)
    values (new.id, new.created_by, 'owner', now())
    on conflict (mosque_id, user_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_bootstrap_mosque_owner on public.mosques;

create trigger trg_bootstrap_mosque_owner
  after insert on public.mosques
  for each row
  execute function public.bootstrap_mosque_owner();

-- Backfill: grant ownership to creators of existing mosques that currently have
-- no admins at all, so previously-orphaned self-created mosques become managed.
insert into public.mosque_admins (mosque_id, user_id, role, accepted_at)
select m.id, m.created_by, 'owner', now()
from public.mosques m
where m.created_by is not null
  and not exists (
    select 1 from public.mosque_admins a where a.mosque_id = m.id
  )
on conflict (mosque_id, user_id) do nothing;
