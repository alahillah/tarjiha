-- Tarjiha — self-service account deletion
--
-- Lets a signed-in user permanently delete their own account (App Store /
-- Play Store requirement). Every FK to auth.users is ON DELETE CASCADE or
-- ON DELETE SET NULL (verified across all migrations), so removing the
-- auth.users row cleans up the user's data (profile, memberships, posts,
-- devices, ...) without orphaning references.
--
-- SECURITY DEFINER so the function (owned by the migration/postgres role) may
-- delete from the auth schema. It only ever deletes the *caller's own* row —
-- auth.uid() — so there is no way to delete someone else's account.

create or replace function public.delete_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  delete from auth.users where id = uid;
end;
$$;

comment on function public.delete_account() is
  'Permanently deletes the calling user''s own account; dependent rows are removed via ON DELETE CASCADE/SET NULL FKs.';

-- Any signed-in user (including an anonymous guest discarding their session)
-- may delete their own account; never the anon (no-session) role.
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
