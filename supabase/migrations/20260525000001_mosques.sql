-- Tarjiha — 0003_mosques
-- Core mosque tables, PostGIS-backed location, role-based admin/member system,
-- claims, photos, flags, nearby search RPC, and storage buckets.

-- ============================================================================
-- Enums
-- ============================================================================

create type public.mosque_status as enum ('draft', 'active', 'flagged', 'archived');
create type public.plan_tier      as enum ('free', 'pro', 'custom');
create type public.claim_status   as enum ('unclaimed', 'pending', 'verified', 'rejected');
create type public.claim_method   as enum ('on_site_code', 'phone', 'document');
create type public.mosque_role    as enum ('owner', 'admin', 'moderator', 'muezzin', 'content_editor');
create type public.flag_reason    as enum ('duplicate', 'incorrect_info', 'inappropriate', 'closed_permanently', 'other');
create type public.flag_status    as enum ('open', 'reviewing', 'resolved', 'dismissed');

-- ============================================================================
-- mosques
-- ============================================================================
-- name/description stored as JSONB to support multi-locale strings
-- (e.g. { "en": "Central Mosque", "ar": "المسجد المركزي" }).

create table public.mosques (
  id uuid primary key default gen_random_uuid(),
  name jsonb not null,                                  -- { en, ar, ur, ... }
  description jsonb,                                    -- { en, ar, ur, ... }
  address text,
  city text,
  country_code text,                                    -- ISO 3166-1 alpha-2
  -- WGS84 geography point: required, indexed below.
  location extensions.geography(Point, 4326) not null,
  timezone text not null,                               -- IANA TZ (e.g. Asia/Tokyo)
  calc_method public.calc_method not null default 'muslim_world_league',
  asr_school  public.asr_school  not null default 'standard',
  -- Optional manual angle overrides (used by adhan-js custom params).
  fajr_angle      numeric(4, 2),
  isha_angle      numeric(4, 2),
  isha_interval   integer,                              -- minutes after Maghrib (Umm al-Qura style)
  status        public.mosque_status not null default 'draft',
  plan_tier     public.plan_tier     not null default 'free',
  claim_status  public.claim_status  not null default 'unclaimed',
  primary_photo_id uuid,                                -- FK set after mosque_photos exists
  accent_color text,                                    -- pro branding
  external_donation_url text,
  contact_email text,
  contact_phone text,
  website_url text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index mosques_location_gix on public.mosques using gist (location);
create index mosques_status_idx   on public.mosques (status);
create index mosques_country_idx  on public.mosques (country_code);

create trigger mosques_set_updated_at
  before update on public.mosques
  for each row execute function public.set_updated_at();

-- ============================================================================
-- mosque_photos
-- ============================================================================

create table public.mosque_photos (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  storage_path text not null,                           -- path within `mosque-photos` bucket
  caption text,
  sort_order integer not null default 0,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index mosque_photos_mosque_idx on public.mosque_photos (mosque_id, sort_order);

alter table public.mosques
  add constraint mosques_primary_photo_fk
  foreign key (primary_photo_id) references public.mosque_photos(id) on delete set null;

-- ============================================================================
-- mosque_admins (roles)
-- ============================================================================

create table public.mosque_admins (
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  role public.mosque_role not null,
  invited_by uuid references auth.users(id) on delete set null,
  invited_at  timestamptz not null default now(),
  accepted_at timestamptz,
  created_at  timestamptz not null default now(),
  primary key (mosque_id, user_id)
);

create index mosque_admins_user_idx on public.mosque_admins (user_id);

-- ============================================================================
-- mosque_members (joined-by users) + per-mosque notification preferences
-- ============================================================================

create table public.mosque_members (
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  -- Overrides profile-level prefs; shape matches profiles.notif_prefs.
  notif_prefs jsonb not null default '{}'::jsonb,
  primary key (mosque_id, user_id)
);

create index mosque_members_user_idx on public.mosque_members (user_id);

-- ============================================================================
-- mosque_claims (verification workflow)
-- ============================================================================

create table public.mosque_claims (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  claimant_id uuid not null references auth.users(id) on delete cascade,
  method public.claim_method not null,
  evidence_url text,                                    -- e.g. document path in storage
  contact_phone text,
  notes text,
  status public.claim_status not null default 'pending',
  reviewer_id uuid references auth.users(id) on delete set null,
  reviewer_notes text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index mosque_claims_mosque_idx   on public.mosque_claims (mosque_id);
create index mosque_claims_claimant_idx on public.mosque_claims (claimant_id);
create index mosque_claims_status_idx   on public.mosque_claims (status);

create trigger mosque_claims_set_updated_at
  before update on public.mosque_claims
  for each row execute function public.set_updated_at();

-- ============================================================================
-- flags (community reports)
-- ============================================================================

create table public.flags (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  reporter_id uuid references auth.users(id) on delete set null,
  reason public.flag_reason not null,
  details text,
  status public.flag_status not null default 'open',
  resolver_id uuid references auth.users(id) on delete set null,
  resolver_notes text,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index flags_mosque_idx on public.flags (mosque_id, status);

-- ============================================================================
-- Helper: is_mosque_admin (SECURITY DEFINER to avoid RLS recursion)
-- ============================================================================

create or replace function public.is_mosque_admin(p_mosque uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.mosque_admins
    where mosque_id = p_mosque and user_id = p_user and accepted_at is not null
  );
$$;

revoke all on function public.is_mosque_admin(uuid, uuid) from public;
grant execute on function public.is_mosque_admin(uuid, uuid) to authenticated;

-- ============================================================================
-- RPC: nearby_mosques(lat, lng, radius_m, max_results)
-- ============================================================================
-- Returns active mosques within `radius_m` meters of (lat, lng), nearest first.

create or replace function public.nearby_mosques(
  p_lat double precision,
  p_lng double precision,
  p_radius_m double precision default 5000,
  p_limit integer default 50
)
returns table (
  id uuid,
  name jsonb,
  city text,
  country_code text,
  lat double precision,
  lng double precision,
  distance_m double precision,
  primary_photo_id uuid,
  plan_tier public.plan_tier,
  claim_status public.claim_status
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  with origin as (
    select extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng, p_lat), 4326)::extensions.geography as g
  )
  select
    m.id,
    m.name,
    m.city,
    m.country_code,
    extensions.ST_Y(m.location::extensions.geometry) as lat,
    extensions.ST_X(m.location::extensions.geometry) as lng,
    extensions.ST_Distance(m.location, origin.g) as distance_m,
    m.primary_photo_id,
    m.plan_tier,
    m.claim_status
  from public.mosques m, origin
  where m.status = 'active'
    and extensions.ST_DWithin(m.location, origin.g, p_radius_m)
  order by m.location <-> origin.g
  limit p_limit;
$$;

revoke all on function public.nearby_mosques(double precision, double precision, double precision, integer) from public;
grant execute on function public.nearby_mosques(double precision, double precision, double precision, integer) to authenticated;

-- ============================================================================
-- RLS
-- ============================================================================

alter table public.mosques        enable row level security;
alter table public.mosque_photos  enable row level security;
alter table public.mosque_admins  enable row level security;
alter table public.mosque_members enable row level security;
alter table public.mosque_claims  enable row level security;
alter table public.flags          enable row level security;

-- mosques: anyone authenticated may read active mosques;
-- creators may read their own drafts; admins may read any state of their mosque.
create policy "mosques_select_active_or_own"
  on public.mosques for select to authenticated
  using (
    status = 'active'
    or created_by = auth.uid()
    or public.is_mosque_admin(id, auth.uid())
  );

-- Any authenticated user may add a mosque; it starts as 'draft' until the
-- creator publishes (handled via UI). We allow active immediately for the Free
-- tier so users can crowdsource quickly; moderation/flagging handles abuse.
create policy "mosques_insert_authenticated"
  on public.mosques for insert to authenticated
  with check (created_by = auth.uid());

-- Updates: only admins of the mosque (or the original creator while still draft).
create policy "mosques_update_admin_or_draft_creator"
  on public.mosques for update to authenticated
  using (
    public.is_mosque_admin(id, auth.uid())
    or (status = 'draft' and created_by = auth.uid())
  )
  with check (
    public.is_mosque_admin(id, auth.uid())
    or (status = 'draft' and created_by = auth.uid())
  );

-- Deletes are restricted to owners only via app code; here we deny everyone.
-- (No delete policy = no one can delete via PostgREST.)

-- mosque_photos: visible to anyone who can see the mosque; manage = admin or uploader.
create policy "mosque_photos_select"
  on public.mosque_photos for select to authenticated
  using (
    exists (
      select 1 from public.mosques m
      where m.id = mosque_id
        and (m.status = 'active'
             or m.created_by = auth.uid()
             or public.is_mosque_admin(m.id, auth.uid()))
    )
  );

create policy "mosque_photos_insert_admin_or_creator"
  on public.mosque_photos for insert to authenticated
  with check (
    public.is_mosque_admin(mosque_id, auth.uid())
    or exists (
      select 1 from public.mosques m
      where m.id = mosque_id and m.created_by = auth.uid()
    )
  );

create policy "mosque_photos_modify_admin"
  on public.mosque_photos for update to authenticated
  using (public.is_mosque_admin(mosque_id, auth.uid()))
  with check (public.is_mosque_admin(mosque_id, auth.uid()));

create policy "mosque_photos_delete_admin"
  on public.mosque_photos for delete to authenticated
  using (public.is_mosque_admin(mosque_id, auth.uid()));

-- mosque_admins: an admin can see their fellow admins; owners manage roster.
create policy "mosque_admins_select_self_or_admin"
  on public.mosque_admins for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_mosque_admin(mosque_id, auth.uid())
  );

-- Only an existing owner can grant/modify roles. Bootstrap (very first admin)
-- is handled by the claim-verification flow via service role.
create policy "mosque_admins_owner_manage"
  on public.mosque_admins for all to authenticated
  using (
    exists (
      select 1 from public.mosque_admins a
      where a.mosque_id = mosque_admins.mosque_id
        and a.user_id = auth.uid()
        and a.role = 'owner'
        and a.accepted_at is not null
    )
  )
  with check (
    exists (
      select 1 from public.mosque_admins a
      where a.mosque_id = mosque_admins.mosque_id
        and a.user_id = auth.uid()
        and a.role = 'owner'
        and a.accepted_at is not null
    )
  );

-- Allow an invitee to accept their own invitation (update accepted_at on own row).
create policy "mosque_admins_self_accept"
  on public.mosque_admins for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- mosque_members: user manages own membership; admins of mosque can read roster.
create policy "mosque_members_select_self_or_admin"
  on public.mosque_members for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_mosque_admin(mosque_id, auth.uid())
  );

create policy "mosque_members_join_self"
  on public.mosque_members for insert to authenticated
  with check (user_id = auth.uid());

create policy "mosque_members_update_self"
  on public.mosque_members for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "mosque_members_leave_self"
  on public.mosque_members for delete to authenticated
  using (user_id = auth.uid());

-- mosque_claims: claimant sees own; admins of mosque see claims against it.
-- Inserts are by the claimant; reviewer updates are done via service role only.
create policy "mosque_claims_select_self_or_admin"
  on public.mosque_claims for select to authenticated
  using (
    claimant_id = auth.uid()
    or public.is_mosque_admin(mosque_id, auth.uid())
  );

create policy "mosque_claims_insert_self"
  on public.mosque_claims for insert to authenticated
  with check (claimant_id = auth.uid());

-- flags: reporter sees own; mosque admins see flags against their mosque.
create policy "flags_select_self_or_admin"
  on public.flags for select to authenticated
  using (
    reporter_id = auth.uid()
    or public.is_mosque_admin(mosque_id, auth.uid())
  );

create policy "flags_insert_authenticated"
  on public.flags for insert to authenticated
  with check (reporter_id = auth.uid());

-- ============================================================================
-- Storage buckets
-- ============================================================================
-- Photos & logos: public read (CDN-friendly), authenticated write via storage policies.
-- Claim evidence: private; only the uploader and reviewers (service role) can read.

insert into storage.buckets (id, name, public)
values
  ('mosque-photos', 'mosque-photos', true),
  ('mosque-logos',  'mosque-logos',  true),
  ('claim-evidence','claim-evidence', false)
on conflict (id) do nothing;

-- Public buckets: authenticated users may upload to a path prefixed with their uid.
-- Path convention: <bucket>/<uid>/<mosque_id>/<filename>
create policy "mosque_photos_storage_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'mosque-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "mosque_photos_storage_update_own"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'mosque-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "mosque_photos_storage_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'mosque-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "mosque_logos_storage_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'mosque-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "mosque_logos_storage_update_own"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'mosque-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "mosque_logos_storage_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'mosque-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Private claim-evidence bucket: uploader can read/write their own files only.
create policy "claim_evidence_storage_select_own"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'claim-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "claim_evidence_storage_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'claim-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "claim_evidence_storage_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'claim-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
