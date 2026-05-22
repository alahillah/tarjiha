-- Tarjiha — schedule push-dispatcher to run every minute.
-- Uses the same vault secrets as the prayer-scheduler cron job. See
-- 20260530000001_schedule_cron.sql for setup instructions.

create or replace function public.run_push_dispatcher()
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
    url     := project_url || '/functions/v1/push-dispatcher',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || service_key
    ),
    body    := jsonb_build_object('limit', 50)
  ) into request_id;

  return request_id;
end;
$$;

revoke all on function public.run_push_dispatcher() from public;

do $$
begin
  perform cron.unschedule('tarjiha-push-dispatcher')
  where exists (
    select 1 from cron.job where jobname = 'tarjiha-push-dispatcher'
  );
exception when others then
  null;
end$$;

do $$
begin
  perform cron.schedule(
    'tarjiha-push-dispatcher',
    '* * * * *',
    $cron$select public.run_push_dispatcher();$cron$
  );
exception when others then
  raise notice 'cron.schedule unavailable: %', sqlerrm;
end$$;
