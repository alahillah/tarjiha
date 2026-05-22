-- Subscriptions: one row per mosque (the source of truth synced from Stripe).
-- Webhook (Edge Function `stripe-webhook`) upserts using stripe_subscription_id.

create type public.subscription_status as enum (
  'trialing','active','past_due','canceled','unpaid','incomplete','incomplete_expired','paused'
);

create table public.subscriptions (
  id                     uuid primary key default gen_random_uuid(),
  mosque_id              uuid not null references public.mosques(id) on delete cascade,
  stripe_customer_id     text not null,
  stripe_subscription_id text not null unique,
  tier                   public.plan_tier not null,
  status                 public.subscription_status not null,
  interval               text,                        -- 'month' | 'year'
  current_period_end     timestamptz,
  cancel_at_period_end   boolean not null default false,
  features               jsonb not null default '{}'::jsonb,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create unique index subscriptions_mosque_unique on public.subscriptions (mosque_id);
create index subscriptions_status_idx on public.subscriptions (status);

create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

alter table public.subscriptions enable row level security;

-- Only mosque admins (with billing.read) may read their mosque's subscription.
create policy "subscriptions_read"
  on public.subscriptions for select to authenticated
  using (public.has_mosque_permission(mosque_id, auth.uid(), 'billing.read'));

-- Writes are service-role only (Edge Function), no policy needed for that path.

-- Sync the cached plan_tier on mosques whenever the subscription changes.
create or replace function public._sync_mosque_plan_from_subscription()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_effective public.plan_tier;
begin
  if (tg_op = 'DELETE') then
    update public.mosques set plan_tier = 'free' where id = old.mosque_id;
    return old;
  end if;

  v_effective := case
    when new.status in ('active','trialing','past_due') then new.tier
    else 'free'
  end;

  update public.mosques set plan_tier = v_effective where id = new.mosque_id;
  return new;
end;
$$;

create trigger subscriptions_sync_plan
  after insert or update or delete on public.subscriptions
  for each row execute function public._sync_mosque_plan_from_subscription();
