export default function CheckoutCancelled() {
  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '64px 24px', textAlign: 'center' }}>
      <h1>Checkout cancelled</h1>
      <p style={{ color: 'var(--muted)' }}>
        No charge was made. You can come back anytime.
      </p>
      <p style={{ marginTop: 24 }}>
        <a href="/#pricing">← Back to pricing</a>
      </p>
    </main>
  );
}
