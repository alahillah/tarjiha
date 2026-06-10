'use client';

import { useState } from 'react';
import type { BillingInterval, PlanTier } from '@/lib/plans';

export function CheckoutForm({
  tier,
  priceMonthly,
  priceYearly,
  defaultMosqueId = '',
}: {
  tier: PlanTier;
  priceMonthly: number | null;
  priceYearly: number | null;
  defaultMosqueId?: string;
}) {
  const [interval, setInterval] = useState<BillingInterval>('monthly');
  const [email, setEmail] = useState('');
  const [mosqueId, setMosqueId] = useState(defaultMosqueId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          tier,
          interval,
          email: email.trim() || undefined,
          mosqueId: mosqueId.trim(),
        }),
      });
      const data = (await res.json()) as { url?: string; error?: string; message?: string };
      if (!res.ok || !data.url) {
        setError(data.message ?? data.error ?? 'Checkout failed.');
        return;
      }
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setLoading(false);
    }
  };

  const price = interval === 'monthly' ? priceMonthly : priceYearly;
  const suffix = interval === 'monthly' ? '/month' : '/year';

  return (
    <form onSubmit={submit} className="mt-8 grid gap-5">
      <fieldset className="rounded-xl border border-neutral-200 p-4 dark:border-white/10">
        <legend className="px-2 text-sm font-semibold">Billing interval</legend>
        <div className="grid gap-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="interval"
              value="monthly"
              checked={interval === 'monthly'}
              onChange={() => setInterval('monthly')}
              className="h-4 w-4 accent-emerald-600"
            />
            <span>Monthly {priceMonthly != null ? `($${priceMonthly}/mo)` : ''}</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="interval"
              value="yearly"
              checked={interval === 'yearly'}
              onChange={() => setInterval('yearly')}
              className="h-4 w-4 accent-emerald-600"
            />
            <span>Yearly {priceYearly != null ? `($${priceYearly}/yr)` : ''}</span>
          </label>
        </div>
      </fieldset>

      <label className="grid gap-1.5 text-sm">
        <span className="font-medium">Mosque ID</span>
        <input
          type="text"
          required
          value={mosqueId}
          onChange={(e) => setMosqueId(e.target.value)}
          placeholder="paste the Mosque ID from the app"
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm shadow-sm outline-none ring-emerald-500/30 focus:border-emerald-500 focus:ring-2 dark:border-white/10 dark:bg-neutral-900"
        />
        <span className="text-xs text-neutral-500">
          Pro unlocks for this mosque. Find the ID in the Tarjiha app under
          Admin → Upgrade, or it is pre-filled when you arrive from the app.
        </span>
      </label>

      <label className="grid gap-1.5 text-sm">
        <span className="font-medium">Email (optional)</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="owner@yourmasjid.org"
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm shadow-sm outline-none ring-emerald-500/30 focus:border-emerald-500 focus:ring-2 dark:border-white/10 dark:bg-neutral-900"
        />
      </label>

      <div className="text-2xl font-semibold tracking-tight">
        {price != null ? `$${price}${suffix}` : 'Contact us'}
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex items-center justify-center gap-2 rounded-full bg-neutral-900 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-60 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
      >
        {loading ? 'Redirecting…' : 'Proceed to Stripe Checkout'}
      </button>

      {error ? (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </form>
  );
}
