import type { BillingInterval, PlanTier } from './plans';

const PRICE_IDS: Record<string, string | undefined> = {
  PADDLE_PRICE_PRO_MONTHLY: process.env.PADDLE_PRICE_PRO_MONTHLY,
  PADDLE_PRICE_PRO_YEARLY: process.env.PADDLE_PRICE_PRO_YEARLY,
};

export function getPriceId(tier: PlanTier, interval: BillingInterval): string | null {
  if (tier === 'free' || tier === 'custom') return null;
  const key = `PADDLE_PRICE_${tier.toUpperCase()}_${interval.toUpperCase()}`;
  return PRICE_IDS[key] ?? null;
}
