export default function CheckoutSuccess() {
  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '64px 24px', textAlign: 'center' }}>
      <h1>JazakAllahu khairan! 🎉</h1>
      <p style={{ color: 'var(--muted)' }}>
        Your subscription is active. The Pro features will unlock in the Tarjiha app the next time
        you open it. You can manage your billing anytime from the customer portal link in the app.
      </p>
      <p style={{ marginTop: 24 }}>
        <a href="/">← Back to Tarjiha</a>
      </p>
    </main>
  );
}
