import { useEffect, useState } from 'react';

import { supabase } from './supabase';
import type { Database } from '@tarjiha/supabase';

export type PlanTier = Database['public']['Enums']['plan_tier'];
export type SubscriptionStatus = Database['public']['Enums']['subscription_status'];

export type Entitlement = {
  tier: PlanTier;
  status: SubscriptionStatus | null;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  features: Record<string, unknown>;
};

export type ProFeature =
  | 'team'
  | 'overrides'
  | 'events'
  | 'announcements'
  | 'branding'
  | 'insights'
  | 'questions';

const PRO_TIERS: ReadonlyArray<PlanTier> = ['pro', 'custom'];

export function isPro(e: Entitlement | null): boolean {
  return !!e && PRO_TIERS.includes(e.tier);
}

export function isCustom(e: Entitlement | null): boolean {
  return e?.tier === 'custom';
}

export function hasFeature(e: Entitlement | null, key: string): boolean {
  if (!e) return false;
  if (isPro(e)) return true;
  const v = e.features?.[key];
  return v === true || v === 'true' || v === 1;
}

export function requires(
  e: Entitlement | null,
  _feature: ProFeature,
): { allowed: boolean; reason: 'free' | 'ok' } {
  if (isPro(e)) return { allowed: true, reason: 'ok' };
  return { allowed: false, reason: 'free' };
}

export async function getMosqueEntitlement(mosqueId: string): Promise<Entitlement | null> {
  const { data: mosque, error } = await supabase
    .from('mosques')
    .select('plan_tier')
    .eq('id', mosqueId)
    .single();
  if (error) return null;
  if (!mosque) return null;

  const tier = mosque.plan_tier as PlanTier;

  // Subscriptions are RLS-protected (billing.read). Silently ignore if forbidden.
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('status, cancel_at_period_end, current_period_end, features')
    .eq('mosque_id', mosqueId)
    .maybeSingle();

  return {
    tier,
    status: (sub?.status as SubscriptionStatus | undefined) ?? null,
    cancelAtPeriodEnd: Boolean(sub?.cancel_at_period_end),
    currentPeriodEnd: (sub?.current_period_end as string | null | undefined) ?? null,
    features: (sub?.features as Record<string, unknown> | undefined) ?? {},
  };
}

export function useMosqueEntitlement(mosqueId: string | undefined): {
  entitlement: Entitlement | null;
  loading: boolean;
  refresh: () => Promise<void>;
} {
  const [entitlement, setEntitlement] = useState<Entitlement | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!mosqueId) {
      setEntitlement(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setEntitlement(await getMosqueEntitlement(mosqueId));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!mosqueId) {
        if (!cancelled) {
          setEntitlement(null);
          setLoading(false);
        }
        return;
      }
      try {
        const e = await getMosqueEntitlement(mosqueId);
        if (!cancelled) setEntitlement(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mosqueId]);

  return { entitlement, loading, refresh: load };
}

const DEFAULT_BILLING_HOST = 'https://tarjiha.com';

export function checkoutUrl(tier: 'pro' | 'custom', mosqueId: string): string {
  const host =
    (process.env.EXPO_PUBLIC_BILLING_URL as string | undefined)?.replace(/\/$/, '') ??
    DEFAULT_BILLING_HOST;
  if (tier === 'custom') {
    return `${host}/contact?mosque_id=${encodeURIComponent(mosqueId)}`;
  }
  return `${host}/checkout/${tier}?mosque_id=${encodeURIComponent(mosqueId)}`;
}

export function portalUrl(mosqueId: string): string {
  const host =
    (process.env.EXPO_PUBLIC_BILLING_URL as string | undefined)?.replace(/\/$/, '') ??
    DEFAULT_BILLING_HOST;
  return `${host}/portal?mosque_id=${encodeURIComponent(mosqueId)}`;
}
