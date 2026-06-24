-- Tarjiha — guest write hardening
--
-- Every device now runs as a Supabase *anonymous* (guest) user so content is
-- browsable without an account (see apps/mobile/hooks/use-auth.tsx +
-- supabase/config.toml enable_anonymous_sign_ins). Anonymous users carry the
-- `authenticated` role, so without this backstop they could perform durable
-- community / account writes. The app already gates these in the UI
-- (hooks/use-require-auth.tsx); this is the server-side enforcement.
--
-- Approach: a BEFORE INSERT trigger on each durable-write table that rejects
-- requests whose JWT is anonymous. `auth.jwt()` reflects the *caller's* claims
-- even inside SECURITY DEFINER RPCs (it reads request.jwt.claims, which a
-- DEFINER context does not reset), so this also covers the RPC-based feed
-- writes (create_feed_post, submit_feed_answer, create_feed_comment,
-- report_feed_content, apply_sheikh, ...). Service-role and pg_cron paths have
-- no `is_anonymous` claim, so they are unaffected. Reads stay fully open to
-- guests — no SELECT policy or grant is touched.

-- True when the current request's JWT belongs to an anonymous (guest) user.
create or replace function public.jwt_is_anonymous()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
$$;

comment on function public.jwt_is_anonymous() is
  'True when the current request''s JWT belongs to a Supabase anonymous (guest) user.';

-- True when a real (non-anonymous) account is signed in. Exposed for use in
-- WITH CHECK clauses on any future client-side (RLS-enforced) write paths.
create or replace function public.is_real_user()
returns boolean
language sql
stable
as $$
  select auth.uid() is not null and not public.jwt_is_anonymous();
$$;

comment on function public.is_real_user() is
  'True when a real (non-anonymous) account is signed in.';

-- Generic guard: reject inserts made on behalf of an anonymous (guest) user.
create or replace function public.block_anonymous_write()
returns trigger
language plpgsql
as $$
begin
  if public.jwt_is_anonymous() then
    raise exception 'A signed-in account is required for this action.'
      using errcode = '42501'; -- insufficient_privilege
  end if;
  return new;
end;
$$;

comment on function public.block_anonymous_write() is
  'BEFORE INSERT trigger guard: rejects writes from anonymous (guest) users.';

-- Attach to the durable community / account write tables. Mosque-admin writes
-- (events, announcements, iqamah_rules, prayer_overrides, team, branding) are
-- transitively protected: a guest can never become an admin because joining,
-- creating, and claiming a mosque are all blocked here.
create trigger feed_posts_block_anon
  before insert on public.feed_posts
  for each row execute function public.block_anonymous_write();

create trigger feed_answers_block_anon
  before insert on public.feed_answers
  for each row execute function public.block_anonymous_write();

create trigger feed_comments_block_anon
  before insert on public.feed_comments
  for each row execute function public.block_anonymous_write();

create trigger feed_reports_block_anon
  before insert on public.feed_reports
  for each row execute function public.block_anonymous_write();

create trigger mosques_block_anon
  before insert on public.mosques
  for each row execute function public.block_anonymous_write();

create trigger mosque_members_block_anon
  before insert on public.mosque_members
  for each row execute function public.block_anonymous_write();

create trigger mosque_claims_block_anon
  before insert on public.mosque_claims
  for each row execute function public.block_anonymous_write();

create trigger sheikh_profiles_block_anon
  before insert on public.sheikh_profiles
  for each row execute function public.block_anonymous_write();
