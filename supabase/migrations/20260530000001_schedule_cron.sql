-- Tarjiha — schedule pg_cron job for nightly prayer-scheduler
--
-- pg_cron + pg_net are pre-enabled on Supabase. We register a daily job that
-- invokes the `prayer-scheduler` Edge Function at 01:00 UTC.
--
-- The job needs the project's URL and service-role key. We read them from
-- vault.decrypted_secrets so they never live in source control. Before this
-- cron job will work, an operator must (one-time) run:
--
--   select vault.create_secret('https://<ref>.supabase.co', 'tarjiha_project_url');
--   select vault.create_secret('<service-role-jwt>',         'tarjiha_service_role');
--
-- This migration is idempotent — re-runs replace the schedule.

create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

-- Helper that the cron job calls. Pulls secrets from vault, posts to the
-- Edge Function with the service-role JWT.
create or replace function public.run_prayer_scheduler()
returns bigint
language plpgsql
security definer
set search_path = public, extensions, vault
as $$
declare
  project_url text;
  service_key text;
  request_id  bigint;
begin
  select decrypted_secret into project_url
    from vault.decrypted_secrets where name = 'tarjiha_project_url' limit 1;
  select decrypted_secret into service_key
    from vault.decrypted_secrets where name = 'tarjiha_service_role' limit 1;

  if project_url is null or service_key is null then
    raise notice 'tarjiha_project_url or tarjiha_service_role secret missing; skipping';
    return null;
  end if;

  select net.http_post(
    url     := project_url || '/functions/v1/prayer-scheduler',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || service_key
    ),
    body    := jsonb_build_object('days', 14)
  ) into request_id;

  return request_id;
end;
$$;

revoke all on function public.run_prayer_scheduler() from public;

-- Unschedule any prior version, then (re)schedule for 01:00 UTC daily.
do $$
begin
  perform cron.unschedule('tarjiha-prayer-scheduler-nightly')
  where exists (
    select 1 from cron.job where jobname = 'tarjiha-prayer-scheduler-nightly'
  );
exception when others then
  -- pg_cron not installed in some local stacks; ignore.
  null;
end$$;

do $$
begin
  perform cron.schedule(
    'tarjiha-prayer-scheduler-nightly',
    '0 1 * * *',
    $cron$select public.run_prayer_scheduler();$cron$
  );
exception when others then
  raise notice 'cron.schedule unavailable: %', sqlerrm;
end$$;
