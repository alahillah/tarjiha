import type { BillingInterval, PlanTier } from './plans';

// Client-side token for Paddle.js (public by design — safe to embed in source).
export const PADDLE_CLIENT_TOKEN = 'live_cbc21e2ccb4d5e5410356ca38ed';

const PRICE_IDS: Record<string, string | undefined> = {
  PADDLE_PRICE_PRO_MONTHLY: process.env.PADDLE_PRICE_PRO_MONTHLY,
  PADDLE_PRICE_PRO_YEARLY: process.env.PADDLE_PRICE_PRO_YEARLY,
};

export function getPriceId(tier: PlanTier, interval: BillingInterval): string | null {
  if (tier === 'free' || tier === 'custom') return null;
  const key = `PADDLE_PRICE_${tier.toUpperCase()}_${interval.toUpperCase()}`;
  return PRICE_IDS[key] ?? null;
}
