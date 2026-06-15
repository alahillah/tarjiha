import type { BillingInterval, PlanTier } from './plans';

export const PADDLE_SANDBOX =
  process.env.NEXT_PUBLIC_PADDLE_ENV === 'sandbox';

// Client-side tokens (public by design — safe to embed in source).
export const PADDLE_CLIENT_TOKEN = PADDLE_SANDBOX
  ? 'test_540e4d9fab3d92636aa24c48dc6'
  : 'live_cbc21e2ccb4d5e5410356ca38ed';

const SANDBOX_PRICES: Record<string, string> = {
  PADDLE_PRICE_PRO_MONTHLY: 'pri_01kv5st2s4qg8np5ng1fp5w4hb',
  PADDLE_PRICE_PRO_YEARLY: 'pri_01kv5st49fmrx4vx0ngrtrdqp4',
};

const LIVE_PRICES: Record<string, string | undefined> = {
  PADDLE_PRICE_PRO_MONTHLY: process.env.PADDLE_PRICE_PRO_MONTHLY,
  PADDLE_PRICE_PRO_YEARLY: process.env.PADDLE_PRICE_PRO_YEARLY,
};

export function getPriceId(tier: PlanTier, interval: BillingInterval): string | null {
  if (tier === 'free' || tier === 'custom') return null;
  const key = `PADDLE_PRICE_${tier.toUpperCase()}_${interval.toUpperCase()}`;
  const prices = PADDLE_SANDBOX ? SANDBOX_PRICES : LIVE_PRICES;
  return prices[key] ?? null;
}
