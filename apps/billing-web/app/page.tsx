import Link from 'next/link';
import { PLANS } from '@/lib/plans';

export default function HomePage() {
  return (
    <main>
      <section
        style={{
          padding: '96px 24px 64px',
          textAlign: 'center',
          background: 'linear-gradient(180deg, #ecfdf5 0%, var(--bg) 100%)',
        }}
      >
        <h1 style={{ fontSize: 56, margin: 0, letterSpacing: -1 }}>Tarjiha</h1>
        <p style={{ fontSize: 20, color: 'var(--muted)', margin: '12px auto 0', maxWidth: 640 }}>
          One platform connecting every Muslim to their local mosque — accurate prayer times,
          announcements, and events. Free for everyone. Powerful for mosques.
        </p>
        <div style={{ marginTop: 32, display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link
            href="#pricing"
            style={btnPrimary}
          >
            See pricing
          </Link>
          <a href="https://apps.apple.com/" style={btnSecondary}>Get the app</a>
        </div>
      </section>

      <section id="pricing" style={{ padding: '64px 24px', maxWidth: 1100, margin: '0 auto' }}>
        <h2 style={{ fontSize: 36, textAlign: 'center', marginTop: 0 }}>Pricing</h2>
        <p style={{ textAlign: 'center', color: 'var(--muted)', marginTop: 0 }}>
          Free forever for users and mosques. Pay only when you need management tools.
        </p>

        <div
          style={{
            marginTop: 48,
            display: 'grid',
            gap: 24,
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          }}
        >
          {PLANS.map((plan) => (
            <article
              key={plan.tier}
              style={{
                background: 'var(--surface)',
                border: `1px solid ${plan.highlight ? 'var(--brand)' : 'var(--border)'}`,
                borderRadius: 16,
                padding: 28,
                boxShadow: plan.highlight ? '0 8px 32px rgba(15,118,110,0.15)' : 'none',
                position: 'relative',
              }}
            >
              {plan.highlight ? (
                <span
                  style={{
                    position: 'absolute',
                    top: -12,
                    right: 20,
                    background: 'var(--brand)',
                    color: '#fff',
                    fontSize: 12,
                    fontWeight: 600,
                    padding: '4px 12px',
                    borderRadius: 999,
                  }}
                >
                  Most popular
                </span>
              ) : null}
              <h3 style={{ margin: 0, fontSize: 24 }}>{plan.name}</h3>
              <p style={{ color: 'var(--muted)', marginTop: 4 }}>{plan.tagline}</p>
              <div style={{ marginTop: 20, fontSize: 32, fontWeight: 700 }}>
                {plan.priceMonthly == null
                  ? 'Custom'
                  : plan.priceMonthly === 0
                  ? 'Free'
                  : `$${plan.priceMonthly}`}
                {plan.priceMonthly && plan.priceMonthly > 0 ? (
                  <span style={{ fontSize: 14, color: 'var(--muted)', fontWeight: 400 }}> / month</span>
                ) : null}
              </div>
              {plan.priceYearly && plan.priceYearly > 0 ? (
                <p style={{ color: 'var(--muted)', fontSize: 13, margin: '4px 0 0' }}>
                  or ${plan.priceYearly}/year
                </p>
              ) : null}

              <ul style={{ marginTop: 24, paddingLeft: 18, lineHeight: 1.8 }}>
                {plan.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>

              <Link
                href={plan.tier === 'custom' ? '/contact' : `/checkout/${plan.tier}`}
                style={{ ...btnPrimary, marginTop: 20, display: 'block', textAlign: 'center' }}
              >
                {plan.cta}
              </Link>
            </article>
          ))}
        </div>
      </section>

      <footer style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--muted)', fontSize: 14 }}>
        <p>© {new Date().getFullYear()} Tarjiha. Built for the Ummah.</p>
      </footer>
    </main>
  );
}

const btnPrimary: React.CSSProperties = {
  background: 'var(--brand)',
  color: '#fff',
  padding: '12px 24px',
  borderRadius: 10,
  fontWeight: 600,
  border: 'none',
  cursor: 'pointer',
  display: 'inline-block',
};

const btnSecondary: React.CSSProperties = {
  background: 'var(--surface)',
  color: 'var(--text)',
  padding: '12px 24px',
  borderRadius: 10,
  fontWeight: 600,
  border: '1px solid var(--border)',
  display: 'inline-block',
};
