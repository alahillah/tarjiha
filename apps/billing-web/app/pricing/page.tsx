import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRightIcon, CheckIcon } from "@/components/icons";
import { PLANS, type PlanTier } from "@/lib/plans";
import { breadcrumbJsonLd, faqJsonLd, JsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Pricing — Mosque Management System Plans",
  description:
    "Simple, transparent pricing for masjids of every size. The Community mosque app is free forever; Masjid Pro adds committee roles, events, announcements, insights and branding for $19/month or $190/year per mosque.",
  alternates: { canonical: "/pricing" },
  openGraph: {
    title: "Tarjiha Pricing — Free Community Plan & Masjid Pro",
    description:
      "Free forever for worshippers and mosques. Masjid Pro unlocks the full committee toolkit from $19/month.",
  },
};

const marketing: Record<
  PlanTier,
  { displayName: string; period?: string; href: string }
> = {
  free: { displayName: "Community", href: "/download" },
  pro: { displayName: "Masjid Pro", period: "/ month", href: "/checkout/pro" },
  custom: { displayName: "Enterprise", href: "/contact" },
};

type CellValue = boolean | string;
// Rows mirror the app: free tier features, then the six Pro gates from
// apps/mobile/lib/entitlements.ts, then Enterprise service commitments.
const compareRows: ReadonlyArray<
  readonly [string, CellValue, CellValue, CellValue]
> = [
  ["Prayer & iqamah timetable (13 calculation methods)", true, true, true],
  ["Location-aware adhan notifications", true, true, true],
  ["Qibla compass + Hijri calendar", true, true, true],
  ["Adhkar library with audio & progress", true, true, true],
  ["Q&A with verified scholars", true, true, true],
  ["English, Arabic & Urdu with full RTL", true, true, true],
  ["Mosque claiming & verified badge", true, true, true],
  ["Committee roles & invitations", "Owner only", true, true],
  ["Special-day adhan & iqamah overrides", false, true, true],
  ["Events with RSVPs & capacity", false, true, true],
  ["Multilingual announcements + push", false, true, true],
  ["Member insights & push delivery stats", false, true, true],
  ["Custom branding (logo, banner, accent)", false, true, true],
  ["Volume pricing across multiple masjids", false, false, true],
  ["Hands-on onboarding & timetable migration", false, false, true],
  ["Custom invoicing & procurement", false, false, true],
  ["Priority support with a named contact", false, false, true],
];

const billingFaqs = [
  {
    q: "How is Masjid Pro billed?",
    a: "Per mosque, not per member: $19/month or $190/year (about two months free). Every worshipper in your community uses the app free regardless of your plan.",
  },
  {
    q: "Can we cancel anytime?",
    a: "Yes. Manage or cancel your subscription any time from the subscription management page. Your mosque keeps Pro features until the end of the paid period, then moves to the free Community plan.",
  },
  {
    q: "What happens to our data if we downgrade?",
    a: "Nothing is deleted. Your timetable, members and published content stay; the Pro management tools (team roles, overrides, events, announcements, insights, branding) are simply locked until you re-subscribe.",
  },
  {
    q: "How are payments processed?",
    a: "Through Paddle, our merchant of record. Paddle handles tax, compliance and card details so they never touch Tarjiha's servers.",
  },
  {
    q: "Do you offer refunds?",
    a: "See our refund policy for details — we keep it fair and simple, and you can always reach us at hello@tarjiha.com.",
  },
];

function priceLabel(p: (typeof PLANS)[number]) {
  if (p.priceMonthly == null) return "Custom";
  if (p.priceMonthly === 0) return "Free";
  return `$${p.priceMonthly}`;
}

export default function PricingPage() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-5 pt-16 pb-10 text-center sm:px-6 sm:pt-20 sm:pb-12">
        <p className="tj-eyebrow justify-center">Pricing</p>
        <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
          Simple pricing for every masjid.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-neutral-600 dark:text-neutral-300">
          The app is free forever for every Muslim and every mosque. Upgrade to
          Masjid Pro when your committee wants the full toolkit. Cancel anytime.
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-6 sm:pb-20">
        <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
          {PLANS.map((plan) => {
            const m = marketing[plan.tier];
            const highlight = plan.highlight;
            return (
              <div
                key={plan.tier}
                className={`relative flex flex-col rounded-3xl p-7 sm:p-8 ${
                  highlight
                    ? "bg-brand-900 text-white shadow-2xl shadow-brand-900/25 ring-1 ring-brand-700"
                    : "tj-card"
                }`}
              >
                {highlight && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gold-500 px-3 py-1 text-xs font-semibold text-brand-900 shadow">
                    Most popular
                  </span>
                )}
                <h2
                  className={`text-base font-semibold ${
                    highlight ? "text-white" : ""
                  }`}
                >
                  {m.displayName}
                </h2>
                <p
                  className={`mt-1 text-sm ${
                    highlight
                      ? "text-brand-100"
                      : "text-neutral-600 dark:text-neutral-400"
                  }`}
                >
                  {plan.tagline}
                </p>
                <div className="mt-6 flex items-baseline gap-1">
                  <span className="text-4xl font-semibold tracking-tight">
                    {priceLabel(plan)}
                  </span>
                  {m.period && (
                    <span
                      className={`text-sm ${
                        highlight ? "text-brand-100" : "text-neutral-500"
                      }`}
                    >
                      {m.period}
                    </span>
                  )}
                </div>
                {plan.priceYearly && plan.priceYearly > 0 ? (
                  <p
                    className={`mt-1 text-xs ${
                      highlight ? "text-brand-100" : "text-neutral-500"
                    }`}
                  >
                    or ${plan.priceYearly}/year — two months free
                  </p>
                ) : (
                  <p className="mt-1 h-4 text-xs" aria-hidden />
                )}
                <Link
                  href={m.href}
                  className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${
                    highlight
                      ? "bg-white text-brand-900 hover:bg-gold-50"
                      : "bg-brand text-white shadow-sm shadow-brand-900/20 hover:bg-brand-600"
                  }`}
                >
                  {plan.cta}
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
                <ul className="mt-8 flex-1 space-y-3 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <CheckIcon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          highlight ? "text-gold-300" : "text-brand"
                        }`}
                      />
                      <span
                        className={
                          highlight
                            ? "text-brand-50"
                            : "text-neutral-700 dark:text-neutral-300"
                        }
                      >
                        {f}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <p className="mt-10 text-center text-sm text-neutral-500">
          Billed per mosque, in USD. Subject to local taxes. Manage anytime in
          the{" "}
          <Link
            href="/portal"
            className="font-medium text-brand underline-offset-2 hover:underline"
          >
            billing portal
          </Link>
          .
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-6 sm:pb-20">
        <h2 className="text-center text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white">
          Compare plans in detail
        </h2>
        <div className="mt-8 overflow-x-auto rounded-2xl border border-neutral-200 dark:border-white/10">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-neutral-50 text-left dark:bg-neutral-950/40">
              <tr>
                <th className="px-6 py-4 font-semibold">Feature</th>
                <th className="px-6 py-4 text-center font-semibold">
                  Community
                </th>
                <th className="px-6 py-4 text-center font-semibold text-brand">
                  Masjid Pro
                </th>
                <th className="px-6 py-4 text-center font-semibold">
                  Enterprise
                </th>
              </tr>
            </thead>
            <tbody>
              {compareRows.map(([label, a, b, c], i) => (
                <tr
                  key={label}
                  className={
                    i % 2 === 1 ? "bg-neutral-50/60 dark:bg-neutral-950/30" : ""
                  }
                >
                  <td className="px-6 py-3 text-neutral-700 dark:text-neutral-300">
                    {label}
                  </td>
                  {[a, b, c].map((v, j) => (
                    <td key={j} className="px-6 py-3 text-center">
                      {v === true ? (
                        <CheckIcon className="mx-auto h-4 w-4 text-brand" />
                      ) : v === false ? (
                        <span className="text-neutral-300 dark:text-neutral-700">
                          —
                        </span>
                      ) : (
                        <span className="text-sm text-neutral-700 dark:text-neutral-300">
                          {v}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 pb-20 sm:px-6 sm:pb-24">
        <h2 className="text-center text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white">
          Billing questions
        </h2>
        <div className="mt-8 divide-y divide-neutral-200 dark:divide-white/10">
          {billingFaqs.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex cursor-pointer items-center justify-between gap-4 text-base font-medium text-neutral-900 dark:text-neutral-50">
                {f.q}
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 transition-transform group-open:rotate-45 dark:border-white/10">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                {f.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      <JsonLd
        data={[
          faqJsonLd(billingFaqs),
          breadcrumbJsonLd([{ name: "Pricing", path: "/pricing" }]),
        ]}
      />
    </>
  );
}
