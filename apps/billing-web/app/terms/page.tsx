import type { Metadata } from 'next';
import Link from 'next/link';
import { breadcrumbJsonLd, JsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Terms of Service — Tarjiha Mosque Management App',
  description:
    'Terms of service for the Tarjiha mosque management system and masjid app. Covers account usage, subscriptions, acceptable use, intellectual property, liability and cancellation for Community and Masjid Pro plans.',
  alternates: { canonical: '/terms' },
  openGraph: {
    title: 'Terms of Service — Tarjiha',
    description:
      'Read the terms governing use of the Tarjiha mosque management system, Community plan and Masjid Pro subscription.',
  },
};

export default function TermsPage() {
  return (
    <>
      <section className="mx-auto max-w-3xl px-6 py-20">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          Legal
        </p>
        <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
          Terms of service
        </h1>
        <p className="mt-4 text-sm text-neutral-500">
          Last updated: 14 June 2025
        </p>

        <div className="mt-10 space-y-8 text-[15px] leading-relaxed text-neutral-600 dark:text-neutral-400">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              1. Agreement to terms
            </h2>
            <p className="mt-3">
              By downloading, accessing or using the Tarjiha mobile application
              or the tarjiha.com website (together, the &ldquo;Service&rdquo;),
              you agree to be bound by these Terms of Service
              (&ldquo;Terms&rdquo;). If you are accepting on behalf of a mosque,
              organisation or other entity, you represent that you have the
              authority to bind that entity.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              2. Eligibility
            </h2>
            <p className="mt-3">
              You must be at least 13 years old (or the minimum age of digital
              consent in your jurisdiction) to use the Service. If you are under
              18, you confirm that a parent or guardian has reviewed and agrees
              to these Terms on your behalf.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              3. Accounts
            </h2>
            <p className="mt-3">
              You are responsible for maintaining the confidentiality of your
              account credentials and for all activity under your account.
              Notify us immediately at{' '}
              <a
                href="mailto:hello@tarjiha.com"
                className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
              >
                hello@tarjiha.com
              </a>{' '}
              if you suspect unauthorised access. We may suspend or terminate
              accounts that violate these Terms.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              4. Service plans &amp; subscriptions
            </h2>
            <p className="mt-3">
              Tarjiha offers a free Community plan and a paid Masjid Pro plan.
              Details of features and pricing are available on the{' '}
              <Link
                href="/pricing"
                className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
              >
                pricing page
              </Link>
              .
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Community (free):
                </strong>{' '}
                Prayer &amp; iqamah times, adhan notifications, qibla, adhkar
                and scholar Q&amp;A — free forever for every Muslim and every
                mosque.
              </li>
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Masjid Pro ($19/month or $190/year per mosque):
                </strong>{' '}
                Committee roles, special-day overrides, events with RSVPs,
                multilingual announcements, member insights and custom branding.
              </li>
            </ul>
            <p className="mt-3">
              Subscriptions renew automatically at the end of each billing
              period unless cancelled. You may cancel at any time from the{' '}
              <Link
                href="/portal"
                className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
              >
                billing portal
              </Link>
              ; Pro features remain active until the end of the current paid
              period.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              5. Payments &amp; refunds
            </h2>
            <p className="mt-3">
              Payments are processed by our PCI-compliant payment partner. Card
              details are handled entirely by the payment processor and never
              touch Tarjiha&apos;s servers. All prices are in US Dollars and
              subject to applicable taxes. For refund eligibility, see our{' '}
              <Link
                href="/refunds"
                className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
              >
                refund policy
              </Link>
              .
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              6. Acceptable use
            </h2>
            <p className="mt-3">You agree not to:</p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>Use the Service for any unlawful or fraudulent purpose.</li>
              <li>
                Post content that is defamatory, obscene, hateful or infringes
                the rights of others.
              </li>
              <li>
                Impersonate another person, mosque or organisation.
              </li>
              <li>
                Attempt to gain unauthorised access to any part of the Service
                or its infrastructure.
              </li>
              <li>
                Reverse-engineer, decompile or create derivative works from the
                Service except as permitted by law.
              </li>
              <li>
                Scrape, data-mine or extract information from the Service using
                automated means without our prior written consent.
              </li>
            </ul>
            <p className="mt-3">
              We may remove content or suspend accounts that breach this section
              at our sole discretion.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              7. User-generated content
            </h2>
            <p className="mt-3">
              You retain ownership of content you submit (questions, events,
              announcements, mosque details). By posting, you grant Tarjiha a
              worldwide, non-exclusive, royalty-free licence to host, display
              and distribute that content through the Service for the purpose
              of operating and improving the platform.
            </p>
            <p className="mt-3">
              You are solely responsible for content you publish and represent
              that you have the necessary rights to do so.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              8. Intellectual property
            </h2>
            <p className="mt-3">
              The Tarjiha name, logo, designs, code and documentation are
              protected by copyright and other intellectual property laws. These
              Terms do not grant you any right to use our branding except as
              needed to use the Service as intended.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              9. Privacy
            </h2>
            <p className="mt-3">
              Your use of the Service is also governed by our{' '}
              <Link
                href="/privacy"
                className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
              >
                Privacy Policy
              </Link>
              , which explains what data we collect, how we use it and your
              rights.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              10. Disclaimers
            </h2>
            <p className="mt-3">
              The Service is provided &ldquo;as is&rdquo; and &ldquo;as
              available&rdquo; without warranties of any kind. While we strive
              for accuracy in prayer-time calculations and notifications, we do
              not guarantee that timing data will be error-free. We encourage
              mosques to verify their schedules before publishing.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              11. Limitation of liability
            </h2>
            <p className="mt-3">
              To the maximum extent permitted by law, Tarjiha and its officers,
              employees and partners shall not be liable for any indirect,
              incidental, special, consequential or punitive damages arising out
              of your use of or inability to use the Service. Our aggregate
              liability for any claim shall not exceed the amount you paid us in
              the twelve months preceding the claim.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              12. Termination
            </h2>
            <p className="mt-3">
              We may suspend or terminate your access if you breach these Terms.
              You may delete your account at any time from within the app. On
              termination, your right to use the Service ceases, but provisions
              that by nature should survive (intellectual property, limitation
              of liability, disputes) will continue to apply.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              13. Changes to these terms
            </h2>
            <p className="mt-3">
              We may update these Terms from time to time. Material changes will
              be communicated via in-app notification or email at least 14 days
              before they take effect. Continued use of the Service after the
              effective date constitutes acceptance.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              14. Governing law
            </h2>
            <p className="mt-3">
              These Terms are governed by the laws of Singapore. Any dispute
              arising from these Terms or the Service shall be resolved in the
              courts of Singapore, without prejudice to any mandatory
              consumer-protection rights in your country of residence.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              15. Contact
            </h2>
            <p className="mt-3">
              Questions about these Terms? Email{' '}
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
            href="/privacy"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
          >
            Privacy Policy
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
        data={breadcrumbJsonLd([{ name: 'Terms of Service', path: '/terms' }])}
      />
    </>
  );
}
