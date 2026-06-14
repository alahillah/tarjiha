-- ============================================================================
-- Migrate billing from Stripe to Paddle.
-- Renames stripe_* columns to paddle_* in public.subscriptions and updates
-- the unique index. Existing rows (if any) are preserved with their IDs.
-- ============================================================================

-- 1. Rename columns
alter table public.subscriptions
  rename column stripe_customer_id to paddle_customer_id;

alter table public.subscriptions
  rename column stripe_subscription_id to paddle_subscription_id;

-- 2. Drop the old unique constraint and create a new one on the renamed column
alter table public.subscriptions
  drop constraint if exists subscriptions_stripe_subscription_id_key;
create unique index subscriptions_paddle_subscription_id_key
  on public.subscriptions (paddle_subscription_id);

-- 3. Update the sync trigger to reference new column names (no logic change)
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
    update public.mosques
       set plan_tier = 'free'
     where id = old.mosque_id
       and (plan_tier <> 'custom' or old.tier = 'custom');
    return old;
  end if;

  v_effective := case
    when new.status in ('active','trialing','past_due') then new.tier
    else 'free'
  end;

  update public.mosques
     set plan_tier = v_effective
   where id = new.mosque_id
     and (plan_tier <> 'custom' or new.tier = 'custom');
  return new;
end;
$$;
