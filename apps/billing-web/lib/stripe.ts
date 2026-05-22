import Stripe from 'stripe';

let cached: Stripe | null = null;

export function getStripe(): Stripe {
  if (cached) return cached;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error(
      'STRIPE_SECRET_KEY is not configured. Add it to apps/billing-web/.env.local',
    );
  }
  cached = new Stripe(key, { apiVersion: '2026-04-22.dahlia' });
  return cached;
}

import type { BillingInterval, PlanTier } from './plans';

export function getPriceId(tier: PlanTier, interval: BillingInterval): string | null {
  if (tier === 'free' || tier === 'custom') return null;
  const key = `STRIPE_PRICE_${tier.toUpperCase()}_${interval.toUpperCase()}`;
  return process.env[key] ?? null;
}
