import Link from 'next/link';

export default function CheckoutSuccess() {
  return (
    <section className="mx-auto max-w-2xl px-6 py-24 text-center">
      <h1 className="text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
        JazakAllahu khairan.
      </h1>
      <p className="mx-auto mt-4 max-w-md text-neutral-600 dark:text-neutral-400">
        Your subscription is active. Pro features will unlock in the Tarjiha
        app the next time you open it. You can manage billing anytime from
        the customer portal link in the app.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex items-center gap-2 rounded-full bg-neutral-900 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
      >
        Back to Tarjiha
      </Link>
    </section>
  );
}
