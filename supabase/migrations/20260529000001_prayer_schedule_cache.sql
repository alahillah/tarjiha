-- Tarjiha — prayer_schedule_cache
-- Pre-computed Adhan + Iqamah for the next N days per mosque per prayer.
-- Populated by the `prayer-scheduler` Edge Function (nightly via pg_cron).
-- Clients read from here to schedule local notifications and to render
-- multi-day schedules without re-running the math on every render.

create table public.prayer_schedule_cache (
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  on_date date not null,
  prayer public.prayer_name not null,
  adhan_at timestamptz not null,
  iqamah_at timestamptz,
  is_override boolean not null default false,
  computed_at timestamptz not null default now(),
  primary key (mosque_id, on_date, prayer)
);

create index prayer_schedule_cache_date_idx
  on public.prayer_schedule_cache (on_date);
create index prayer_schedule_cache_mosque_date_idx
  on public.prayer_schedule_cache (mosque_id, on_date);

alter table public.prayer_schedule_cache enable row level security;

-- Anyone authenticated can read the cache for active mosques. Writes are
-- service-role only (Edge Function), so no insert/update/delete policies.
create policy "prayer_schedule_cache_select_public"
  on public.prayer_schedule_cache for select to authenticated
  using (
    exists (
      select 1 from public.mosques m
      where m.id = prayer_schedule_cache.mosque_id
        and m.status = 'active'
    )
  );

-- ============================================================================
-- Invalidation: when a mosque's config, iqamah rules, or overrides change,
-- wipe affected cache rows so the next scheduler run re-computes them.
-- The scheduler is also safe to call directly via Edge Function on edit.
-- ============================================================================

create or replace function public.invalidate_schedule_for_mosque()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_mosque uuid;
begin
  target_mosque := coalesce(new.mosque_id, old.mosque_id);
  if target_mosque is null then
    return coalesce(new, old);
  end if;
  delete from public.prayer_schedule_cache
   where mosque_id = target_mosque
     and on_date >= current_date;
  return coalesce(new, old);
end;
$$;

create trigger iqamah_rules_invalidate
  after insert or update or delete on public.iqamah_rules
  for each row execute function public.invalidate_schedule_for_mosque();

create trigger prayer_overrides_invalidate
  after insert or update or delete on public.prayer_overrides
  for each row execute function public.invalidate_schedule_for_mosque();

-- Mosque config changes that affect prayer times.
create or replace function public.invalidate_schedule_on_mosque_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    if new.location is distinct from old.location
       or new.calc_method is distinct from old.calc_method
       or new.asr_school is distinct from old.asr_school
       or new.timezone is distinct from old.timezone
       or new.fajr_angle is distinct from old.fajr_angle
       or new.isha_angle is distinct from old.isha_angle
       or new.status is distinct from old.status then
      delete from public.prayer_schedule_cache
       where mosque_id = new.id
         and on_date >= current_date;
    end if;
  end if;
  return new;
end;
$$;

create trigger mosques_invalidate_schedule
  after update on public.mosques
  for each row execute function public.invalidate_schedule_on_mosque_change();
