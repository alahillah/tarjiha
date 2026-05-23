-- RPC: my_mosques()
-- Returns mosques joined by the current user (auth.uid()), with PostGIS
-- location extracted to lat/lng for client consumption (Home screen).
create or replace function public.my_mosques()
returns table (
  id uuid,
  name jsonb,
  city text,
  country_code text,
  lat double precision,
  lng double precision,
  timezone text,
  calc_method public.calc_method,
  asr_school public.asr_school,
  joined_at timestamptz
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    m.id,
    m.name,
    m.city,
    m.country_code,
    extensions.ST_Y(m.location::extensions.geometry) as lat,
    extensions.ST_X(m.location::extensions.geometry) as lng,
    m.timezone,
    m.calc_method,
    m.asr_school,
    mm.joined_at
  from public.mosque_members mm
  join public.mosques m on m.id = mm.mosque_id
  where mm.user_id = auth.uid()
  order by mm.joined_at desc;
$$;

grant execute on function public.my_mosques() to authenticated;
