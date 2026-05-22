-- get_mosque_detail: returns one mosque with lat/lng extracted from PostGIS
-- so the client can compute prayer times without a separate location parsing step.
-- RLS still applies: the underlying mosques table policy gates visibility.

create or replace function public.get_mosque_detail(p_id uuid)
returns table (
  id uuid,
  name jsonb,
  description jsonb,
  address text,
  city text,
  country_code text,
  lat double precision,
  lng double precision,
  timezone text,
  calc_method public.calc_method,
  asr_school public.asr_school,
  fajr_angle numeric,
  isha_angle numeric,
  status public.mosque_status,
  claim_status public.claim_status,
  plan_tier public.plan_tier,
  primary_photo_id uuid,
  contact_email text,
  contact_phone text,
  website_url text,
  created_by uuid,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    m.id,
    m.name,
    m.description,
    m.address,
    m.city,
    m.country_code,
    extensions.ST_Y(m.location::extensions.geometry) as lat,
    extensions.ST_X(m.location::extensions.geometry) as lng,
    m.timezone,
    m.calc_method,
    m.asr_school,
    m.fajr_angle,
    m.isha_angle,
    m.status,
    m.claim_status,
    m.plan_tier,
    m.primary_photo_id,
    m.contact_email,
    m.contact_phone,
    m.website_url,
    m.created_by,
    m.created_at,
    m.updated_at
  from public.mosques m
  where m.id = p_id
  limit 1;
$$;

grant execute on function public.get_mosque_detail(uuid) to authenticated;
