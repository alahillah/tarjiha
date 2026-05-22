'use client';

import { useState } from 'react';
import type { BillingInterval, PlanTier } from '@/lib/plans';

export function CheckoutForm({
  tier,
  priceMonthly,
  priceYearly,
}: {
  tier: PlanTier;
  priceMonthly: number | null;
  priceYearly: number | null;
}) {
  const [interval, setInterval] = useState<BillingInterval>('monthly');
  const [email, setEmail] = useState('');
  const [mosqueId, setMosqueId] = useState('');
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
          mosqueId: mosqueId.trim() || undefined,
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
    <form onSubmit={submit} style={{ marginTop: 24, display: 'grid', gap: 16 }}>
      <fieldset style={fieldset}>
        <legend style={legend}>Billing interval</legend>
        <label style={radio}>
          <input
            type="radio"
            name="interval"
            value="monthly"
            checked={interval === 'monthly'}
            onChange={() => setInterval('monthly')}
          />
          Monthly {priceMonthly != null ? `($${priceMonthly}/mo)` : ''}
        </label>
        <label style={radio}>
          <input
            type="radio"
            name="interval"
            value="yearly"
            checked={interval === 'yearly'}
            onChange={() => setInterval('yearly')}
          />
          Yearly {priceYearly != null ? `($${priceYearly}/yr)` : ''}
        </label>
      </fieldset>

      <label style={{ display: 'grid', gap: 6 }}>
        <span>Mosque ID (optional)</span>
        <input
          type="text"
          value={mosqueId}
          onChange={(e) => setMosqueId(e.target.value)}
          placeholder="paste the mosque UUID from the app"
          style={input}
        />
      </label>

      <label style={{ display: 'grid', gap: 6 }}>
        <span>Email (optional)</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="owner@yourmosque.org"
          style={input}
        />
      </label>

      <div style={{ fontSize: 22, fontWeight: 700 }}>
        {price != null ? `$${price}${suffix}` : 'Contact us'}
      </div>

      <button type="submit" disabled={loading} style={btnPrimary}>
        {loading ? 'Redirecting…' : 'Proceed to Stripe Checkout'}
      </button>

      {error ? (
        <p style={{ color: '#b91c1c', margin: 0 }}>{error}</p>
      ) : null}
    </form>
  );
}

const input: React.CSSProperties = {
  padding: '10px 12px',
  border: '1px solid var(--border)',
  borderRadius: 8,
  fontSize: 14,
  fontFamily: 'inherit',
};

const fieldset: React.CSSProperties = {
  border: '1px solid var(--border)',
  borderRadius: 8,
  padding: 12,
  display: 'grid',
  gap: 8,
};

const legend: React.CSSProperties = { padding: '0 6px', fontWeight: 600 };

const radio: React.CSSProperties = { display: 'flex', gap: 8, alignItems: 'center' };

const btnPrimary: React.CSSProperties = {
  background: 'var(--brand)',
  color: '#fff',
  padding: '12px 24px',
  borderRadius: 10,
  fontWeight: 600,
  border: 'none',
  cursor: 'pointer',
  fontSize: 16,
};
