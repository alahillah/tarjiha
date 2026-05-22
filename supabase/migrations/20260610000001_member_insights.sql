-- Member insights: counts, joins-over-time, push delivery stats, content counts.

create or replace function public.mosque_insights(
  p_mosque uuid,
  p_days integer default 30
) returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_days integer := greatest(1, least(coalesce(p_days, 30), 365));
  v_since timestamptz := now() - make_interval(days => v_days);
  v_result jsonb;
  v_daily_joins jsonb;
  v_push_by_status jsonb;
begin
  if v_uid is null then
    raise exception 'auth required' using errcode = '42501';
  end if;
  if not public.has_mosque_permission(p_mosque, v_uid, 'insights.read') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('day', day::date, 'count', cnt) order by day), '[]'::jsonb)
    into v_daily_joins
  from (
    select date_trunc('day', joined_at) as day, count(*)::int as cnt
    from public.mosque_members
    where mosque_id = p_mosque and joined_at >= v_since
    group by 1
  ) s;

  select coalesce(jsonb_object_agg(status, cnt), '{}'::jsonb)
    into v_push_by_status
  from (
    select status::text, count(*)::int as cnt
    from public.notifications_queue
    where mosque_id = p_mosque and created_at >= v_since
    group by status
  ) s;

  select jsonb_build_object(
    'members_total',
      (select count(*) from public.mosque_members where mosque_id = p_mosque),
    'members_new',
      (select count(*) from public.mosque_members
        where mosque_id = p_mosque and joined_at >= v_since),
    'admins_total',
      (select count(*) from public.mosque_admins
        where mosque_id = p_mosque and accepted_at is not null),
    'pending_invites',
      (select count(*) from public.mosque_invites
        where mosque_id = p_mosque and accepted_at is null and revoked_at is null
              and expires_at > now()),
    'upcoming_events',
      (select count(*) from public.events
        where mosque_id = p_mosque and start_at >= now()),
    'active_announcements',
      (select count(*) from public.announcements
        where mosque_id = p_mosque
              and publish_at <= now()
              and (expires_at is null or expires_at > now())),
    'push_24h',
      (select count(*) from public.notifications_queue
        where mosque_id = p_mosque and sent_at >= now() - interval '1 day'
              and status in ('sent','partial')),
    'push_failed_24h',
      (select count(*) from public.notifications_queue
        where mosque_id = p_mosque and created_at >= now() - interval '1 day'
              and status = 'failed'),
    'window_days', v_days,
    'daily_joins', v_daily_joins,
    'push_by_status', v_push_by_status
  ) into v_result;

  return v_result;
end;
$$;

grant execute on function public.mosque_insights(uuid, integer) to authenticated;
