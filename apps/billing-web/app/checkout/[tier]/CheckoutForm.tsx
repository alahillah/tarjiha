'use client';

import { useEffect, useRef, useState } from 'react';
import type { BillingInterval, PlanTier } from '@/lib/plans';
import { PADDLE_CLIENT_TOKEN, PADDLE_SANDBOX } from '@/lib/paddle';

declare global {
  interface Window {
    Paddle?: {
      Environment: { set: (env: 'sandbox' | 'production') => void };
      Initialize: (opts: { token: string }) => void;
      Checkout: {
        open: (opts: {
          items: Array<{ priceId: string; quantity: number }>;
          customData?: Record<string, string>;
          customer?: { email?: string };
          settings?: {
            displayMode?: string;
            theme?: string;
            successUrl?: string;
          };
        }) => void;
      };
    };
  }
}

function loadPaddleScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.Paddle) {
      resolve();
      return;
    }

    const existing = document.querySelector(
      'script[src*="paddle.js"]',
    ) as HTMLScriptElement | null;

    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve();
      } else {
        existing.addEventListener('load', () => resolve());
        existing.addEventListener('error', () =>
          reject(new Error('Failed to load Paddle.js')),
        );
      }
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    script.onerror = () => reject(new Error('Failed to load Paddle.js'));
    document.head.appendChild(script);
  });
}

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
  const [paddleStatus, setPaddleStatus] = useState<
    'loading' | 'ready' | 'error'
  >('loading');
  const paddleReady = useRef(false);

  useEffect(() => {
    if (paddleReady.current) return;

    (async () => {
      try {
        await loadPaddleScript();

        if (window.Paddle && !paddleReady.current) {
          if (PADDLE_SANDBOX) {
            window.Paddle.Environment.set('sandbox');
          }
          window.Paddle.Initialize({ token: PADDLE_CLIENT_TOKEN });
          paddleReady.current = true;
          setPaddleStatus('ready');
        }
      } catch (err) {
        console.error('Paddle init failed:', err);
        setPaddleStatus('error');
      }
    })();
  }, []);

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
          mosqueId: mosqueId.trim(),
        }),
      });
      const data = (await res.json()) as {
        priceId?: string;
        mosqueId?: string;
        url?: string;
        error?: string;
        message?: string;
      };

      if (!res.ok) {
        setError(data.message ?? data.error ?? 'Validation failed.');
        return;
      }

      if (data.url) {
        window.location.href = data.url;
        return;
      }

      if (!data.priceId) {
        setError('Price not configured. Please contact support.');
        return;
      }

      if (!window.Paddle || !paddleReady.current) {
        setError(
          'Payment system failed to load. Please refresh the page and try again.',
        );
        return;
      }

      const origin =
        process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;

      window.Paddle.Checkout.open({
        items: [{ priceId: data.priceId, quantity: 1 }],
        customData: { mosque_id: data.mosqueId!, tier },
        customer: email.trim() ? { email: email.trim() } : undefined,
        settings: {
          displayMode: 'overlay',
          theme: 'light',
          successUrl: `${origin}/checkout/success`,
        },
      });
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
        <legend className="px-2 text-sm font-semibold">
          Billing interval
        </legend>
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
            <span>
              Monthly {priceMonthly != null ? `($${priceMonthly}/mo)` : ''}
            </span>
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
            <span>
              Yearly {priceYearly != null ? `($${priceYearly}/yr)` : ''}
            </span>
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
        disabled={loading || paddleStatus === 'loading'}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-brand-900/20 transition-colors hover:bg-brand-600 disabled:opacity-60"
      >
        {loading
          ? 'Loading…'
          : paddleStatus === 'loading'
            ? 'Loading payment system…'
            : 'Proceed to checkout'}
      </button>

      {paddleStatus === 'error' ? (
        <p className="text-sm text-amber-600 dark:text-amber-400">
          Payment system could not be loaded. Please refresh or try a
          different browser.
        </p>
      ) : null}

      {error ? (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </form>
  );
}
