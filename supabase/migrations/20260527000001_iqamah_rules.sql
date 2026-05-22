-- Tarjiha — iqamah_rules
-- Per-mosque rules for computing the Iqamah time of each prayer.
-- A rule is either:
--   * mode='offset'  → iqamah = adhan + offset_minutes
--   * mode='fixed'   → iqamah = fixed_time (in the mosque's timezone)
-- weekday_mask is a 7-bit bitmask where bit 0 = Sunday … bit 6 = Saturday.
-- valid_from / valid_to bound the rule by date (inclusive, NULL = open-ended).
-- For a given date the rule with the narrowest matching window wins; ties
-- broken by most-recent created_at. Effective-rule resolution is implemented
-- client-side in @tarjiha/core so it can run offline.

create type public.prayer_name as enum ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jumuah');
create type public.iqamah_mode as enum ('offset', 'fixed');

create table public.iqamah_rules (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  prayer public.prayer_name not null,
  mode public.iqamah_mode not null,
  offset_minutes smallint,                           -- required when mode='offset'
  fixed_time time,                                   -- required when mode='fixed', mosque-local wall time
  weekday_mask smallint not null default 127,        -- bit 0=Sun … bit 6=Sat; 127=all
  valid_from date,                                   -- inclusive; NULL = no lower bound
  valid_to   date,                                   -- inclusive; NULL = no upper bound
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint iqamah_rules_mode_offset_chk
    check (mode <> 'offset' or offset_minutes is not null),
  constraint iqamah_rules_mode_fixed_chk
    check (mode <> 'fixed' or fixed_time is not null),
  constraint iqamah_rules_offset_range_chk
    check (offset_minutes is null or (offset_minutes between -120 and 240)),
  constraint iqamah_rules_weekday_range_chk
    check (weekday_mask between 1 and 127),
  constraint iqamah_rules_date_order_chk
    check (valid_from is null or valid_to is null or valid_from <= valid_to)
);

create index iqamah_rules_mosque_prayer_idx
  on public.iqamah_rules (mosque_id, prayer);

create trigger iqamah_rules_set_updated_at
  before update on public.iqamah_rules
  for each row execute function public.set_updated_at();

-- ============================================================================
-- RLS
-- ============================================================================

alter table public.iqamah_rules enable row level security;

-- Anyone authenticated can read rules for an active mosque (or any mosque the
-- viewer admins). Discovery / prayer-time display needs this.
create policy "iqamah_rules_select_public_or_admin"
  on public.iqamah_rules for select to authenticated
  using (
    exists (
      select 1 from public.mosques m
      where m.id = iqamah_rules.mosque_id
        and (m.status = 'active'
             or public.is_mosque_admin(m.id, auth.uid()))
    )
  );

-- Only mosque admins (any role) can write rules for their mosque.
create policy "iqamah_rules_insert_admin"
  on public.iqamah_rules for insert to authenticated
  with check (public.is_mosque_admin(mosque_id, auth.uid()));

create policy "iqamah_rules_update_admin"
  on public.iqamah_rules for update to authenticated
  using (public.is_mosque_admin(mosque_id, auth.uid()))
  with check (public.is_mosque_admin(mosque_id, auth.uid()));

create policy "iqamah_rules_delete_admin"
  on public.iqamah_rules for delete to authenticated
  using (public.is_mosque_admin(mosque_id, auth.uid()));
