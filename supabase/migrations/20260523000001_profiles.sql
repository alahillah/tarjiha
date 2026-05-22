-- Tarjiha — 0002_profiles
-- Per-user profile extending auth.users. One row per authenticated user;
-- created automatically by a trigger on auth.users insert.
--
-- Locale & RTL: persisted choice; the app falls back to expo-localization
-- device locale until the user picks one in onboarding.
--
-- Prayer prefs persisted at the profile level are *defaults* used when the
-- user joins a mosque that doesn't override them; per-mosque overrides live
-- on mosque_members.notif_prefs (added in Phase 2).

create type public.app_locale  as enum ('en', 'ar', 'ur');
create type public.calc_method as enum (
  'muslim_world_league',
  'egyptian',
  'karachi',
  'umm_al_qura',
  'dubai',
  'qatar',
  'kuwait',
  'moonsighting_committee',
  'singapore',
  'turkey',
  'tehran',
  'north_america'
);
create type public.asr_school  as enum ('standard', 'hanafi');

create table public.profiles (
  id              uuid        primary key references auth.users(id) on delete cascade,
  display_name    text,
  locale          public.app_locale  not null default 'en',
  calc_method     public.calc_method not null default 'muslim_world_league',
  asr_school      public.asr_school  not null default 'standard',
  timezone        text        not null default 'UTC',
  -- Defaults; persisted as JSONB so we can evolve the schema without migrations.
  -- Shape: { adhan: bool, iqamah: bool, perPrayer: { fajr: bool, ... }, sound: 'adhan'|'beep'|'silent', dnd: { from: 'HH:MM'|null, to: 'HH:MM'|null } }
  notif_prefs     jsonb       not null default jsonb_build_object(
    'adhan', true,
    'iqamah', true,
    'perPrayer', jsonb_build_object(
      'fajr',    true,
      'dhuhr',   true,
      'asr',     true,
      'maghrib', true,
      'isha',    true,
      'jumuah',  true
    ),
    'sound', 'adhan',
    'dnd',   jsonb_build_object('from', null, 'to', null)
  ),
  onboarded_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

comment on table  public.profiles is 'Tarjiha user profile, one row per auth.users record.';
comment on column public.profiles.onboarded_at is 'Null until the user completes the onboarding flow.';

create index profiles_locale_idx on public.profiles(locale);

-- Auto-bump updated_at on any change.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile row whenever a user is created in auth.users.
-- raw_user_meta_data may carry display_name (set by Google/Apple sign-in).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      null
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- RLS: a user may read & update only their own profile. Inserts go through
-- the trigger above (running as security definer); no client insert path.
alter table public.profiles enable row level security;

create policy "profiles_select_self"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

create policy "profiles_update_self"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);
