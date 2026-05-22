-- Tarjiha — prayer_overrides
-- One-off overrides for a specific (mosque, date, prayer).
-- Either adhan_time or iqamah_time (or both) may be set; the unset side falls
-- back to the calculated time / iqamah_rules result. note is shown to users
-- (e.g. "Eid prayer at the park", "Ramadan special timing").

create table public.prayer_overrides (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  on_date date not null,
  prayer public.prayer_name not null,
  adhan_time time,                          -- mosque-local wall clock
  iqamah_time time,                         -- mosque-local wall clock
  note jsonb,                               -- { en, ar, ur, ... } optional
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint prayer_overrides_has_value_chk
    check (adhan_time is not null or iqamah_time is not null),
  unique (mosque_id, on_date, prayer)
);

create index prayer_overrides_mosque_date_idx
  on public.prayer_overrides (mosque_id, on_date);

create trigger prayer_overrides_set_updated_at
  before update on public.prayer_overrides
  for each row execute function public.set_updated_at();

-- ============================================================================
-- RLS
-- ============================================================================

alter table public.prayer_overrides enable row level security;

create policy "prayer_overrides_select_public_or_admin"
  on public.prayer_overrides for select to authenticated
  using (
    exists (
      select 1 from public.mosques m
      where m.id = prayer_overrides.mosque_id
        and (m.status = 'active'
             or public.is_mosque_admin(m.id, auth.uid()))
    )
  );

create policy "prayer_overrides_insert_admin"
  on public.prayer_overrides for insert to authenticated
  with check (public.is_mosque_admin(mosque_id, auth.uid()));

create policy "prayer_overrides_update_admin"
  on public.prayer_overrides for update to authenticated
  using (public.is_mosque_admin(mosque_id, auth.uid()))
  with check (public.is_mosque_admin(mosque_id, auth.uid()));

create policy "prayer_overrides_delete_admin"
  on public.prayer_overrides for delete to authenticated
  using (public.is_mosque_admin(mosque_id, auth.uid()));
