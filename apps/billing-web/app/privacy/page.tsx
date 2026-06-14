import type { Metadata } from 'next';
import Link from 'next/link';
import { breadcrumbJsonLd, JsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Privacy Policy — Tarjiha Mosque Management App',
  description:
    'Tarjiha privacy policy: what data the mosque management app collects, how it is used, third-party processors, data retention, your rights and how to contact us. We never sell community data.',
  alternates: { canonical: '/privacy' },
  openGraph: {
    title: 'Privacy Policy — Tarjiha',
    description:
      'How Tarjiha handles your data: collection, usage, third parties, retention and your rights. We never sell community data.',
  },
};

export default function PrivacyPage() {
  return (
    <>
      <section className="mx-auto max-w-3xl px-6 py-20">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          Legal
        </p>
        <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
          Privacy policy
        </h1>
        <p className="mt-4 text-sm text-neutral-500">
          Last updated: 14 June 2025
        </p>

        <div className="mt-10 space-y-8 text-[15px] leading-relaxed text-neutral-600 dark:text-neutral-400">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              1. Who we are
            </h2>
            <p className="mt-3">
              Tarjiha (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;)
              operates the Tarjiha mobile application and the tarjiha.com
              website — a mosque management system and masjid community app. For
              privacy enquiries, email{' '}
              <a
                href="mailto:privacy@tarjiha.com"
                className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
              >
                privacy@tarjiha.com
              </a>
              .
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              2. Data we collect
            </h2>
            <p className="mt-3">
              We collect only what is necessary to provide and improve the
              Service:
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Account information:
                </strong>{' '}
                Name, email address, preferred language and authentication
                credentials when you create an account.
              </li>
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Mosque membership:
                </strong>{' '}
                Which mosques you follow or manage, your role within a mosque
                committee, and preferences for prayer notifications.
              </li>
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Location data:
                </strong>{' '}
                Used only for location-aware adhan notifications (geo-fence at
                10 km), finding nearby mosques, and the qibla compass.
                Location is processed on-device where possible and is never
                sold or shared with advertisers.
              </li>
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Content you create:
                </strong>{' '}
                Questions submitted to scholars, event details, announcements
                and mosque profile information.
              </li>
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Usage and device data:
                </strong>{' '}
                App version, device model, operating system, crash logs and
                anonymised usage analytics to help us fix bugs and improve
                performance.
              </li>
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Payment data:
                </strong>{' '}
                Processed entirely by our PCI-compliant payment partner. We
                receive only a transaction reference and billing email — card
                numbers never touch our servers.
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              3. How we use your data
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>Provide and personalise the Service (prayer times, notifications, Q&amp;A).</li>
              <li>Process subscriptions and payments.</li>
              <li>Send transactional emails (receipts, password resets, security alerts).</li>
              <li>Deliver push notifications you have opted into (adhan, iqamah, announcements).</li>
              <li>Generate anonymised, aggregated insights for mosque committees (member growth, push delivery rates).</li>
              <li>Detect and prevent fraud, abuse and security threats.</li>
              <li>Improve reliability, fix bugs and develop new features.</li>
            </ul>
            <p className="mt-3">
              We do <strong className="text-neutral-900 dark:text-neutral-100">not</strong> sell
              personal data, serve advertisements, or share identifiable data
              with third parties for their marketing purposes.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              4. Third-party processors
            </h2>
            <p className="mt-3">
              We use a limited number of trusted sub-processors to operate the
              Service:
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">Hosting &amp; database:</strong>{' '}
                Cloud infrastructure hosted in secure, SOC 2-certified data centres.
              </li>
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">Payments:</strong>{' '}
                PCI DSS Level 1-compliant payment processor for subscription billing.
              </li>
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">Push notifications:</strong>{' '}
                Apple Push Notification Service (APNs) and Firebase Cloud Messaging (FCM).
              </li>
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">Analytics:</strong>{' '}
                Privacy-focused, anonymised analytics — no cross-site tracking, no ad profiles.
              </li>
            </ul>
            <p className="mt-3">
              Each processor is bound by a data processing agreement and may
              only use data to fulfil their service to us.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              5. Data retention
            </h2>
            <p className="mt-3">
              We retain your data for as long as your account is active. If you
              delete your account, personal data is removed within 30 days,
              except where retention is required by law (e.g. financial records).
              Anonymised, aggregated analytics may be retained indefinitely.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              6. Your rights
            </h2>
            <p className="mt-3">
              Depending on your jurisdiction, you may have the right to:
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>Access a copy of the personal data we hold about you.</li>
              <li>Correct inaccurate data.</li>
              <li>Delete your account and associated data.</li>
              <li>Export your data in a portable format.</li>
              <li>Object to or restrict certain processing.</li>
              <li>Withdraw consent for optional data uses at any time.</li>
            </ul>
            <p className="mt-3">
              To exercise any of these rights, email{' '}
              <a
                href="mailto:privacy@tarjiha.com"
                className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
              >
                privacy@tarjiha.com
              </a>
              . We will respond within 30 days.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              7. Children&apos;s privacy
            </h2>
            <p className="mt-3">
              The Service is not directed at children under 13. We do not
              knowingly collect personal data from children under 13. If you
              believe a child under 13 has provided data to us, please contact
              us and we will delete it promptly.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              8. Security
            </h2>
            <p className="mt-3">
              We implement industry-standard technical and organisational
              measures to protect your data, including encryption in transit
              (TLS), encryption at rest, access controls, and regular security
              reviews. No system is perfectly secure — if you discover a
              vulnerability, please report it to{' '}
              <a
                href="mailto:security@tarjiha.com"
                className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
              >
                security@tarjiha.com
              </a>
              .
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              9. International transfers
            </h2>
            <p className="mt-3">
              Data may be processed in countries other than your own. Where
              transfers occur, we ensure appropriate safeguards are in place
              (such as standard contractual clauses) to protect your data in
              compliance with applicable data protection laws.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              10. Changes to this policy
            </h2>
            <p className="mt-3">
              We may update this Privacy Policy from time to time. Material
              changes will be communicated via in-app notification or email at
              least 14 days before they take effect. The &ldquo;Last
              updated&rdquo; date at the top reflects the latest revision.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              11. Contact
            </h2>
            <p className="mt-3">
              For privacy-related questions or requests, email{' '}
              <a
                href="mailto:privacy@tarjiha.com"
                className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
              >
                privacy@tarjiha.com
              </a>
              . For general enquiries, reach us at{' '}
              <a
                href="mailto:hello@tarjiha.com"
                className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
              >
                hello@tarjiha.com
              </a>
              .
            </p>
          </div>
        </div>

        <nav className="mt-12 flex flex-wrap gap-4 border-t border-neutral-200/70 pt-8 text-sm dark:border-white/10">
          <Link
            href="/terms"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
          >
            Terms of Service
          </Link>
          <Link
            href="/refunds"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
          >
            Refund Policy
          </Link>
          <Link
            href="/pricing"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
          >
            Pricing
          </Link>
          <Link
            href="/contact"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
          >
            Contact
          </Link>
        </nav>
      </section>

      <JsonLd
        data={breadcrumbJsonLd([{ name: 'Privacy Policy', path: '/privacy' }])}
      />
    </>
  );
}
