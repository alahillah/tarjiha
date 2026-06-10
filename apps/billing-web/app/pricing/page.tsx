import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRightIcon, CheckIcon } from "@/components/icons";
import { PLANS, type PlanTier } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Pricing — Mosque Management System Plans",
  description:
    "Simple, transparent pricing for masjids of every size. The Community mosque app is free forever; Masjid Pro adds events, announcements, team roles, insights and branding from $19/month.",
  alternates: { canonical: "/pricing" },
};

const marketing: Record<PlanTier, { displayName: string; period?: string; href: string }> = {
  free: { displayName: "Community", href: "/download" },
  pro: { displayName: "Masjid Pro", period: "/ month", href: "/checkout/pro" },
  custom: { displayName: "Enterprise", href: "/contact" },
};

type CellValue = boolean | string;
const compareRows: ReadonlyArray<readonly [string, CellValue, CellValue, CellValue]> = [
  ["Prayer & iqamah timings", true, true, true],
  ["Per-prayer adhan notifications", true, true, true],
  ["Qibla compass + Hijri calendar", true, true, true],
  ["Q&A with verified scholars", true, true, true],
  ["Multilingual (EN · AR · UR, RTL)", true, true, true],
  ["Team roles & invitations", "Owner only", true, true],
  ["Special-day iqamah overrides", false, true, true],
  ["Events with RSVPs & reminders", false, true, true],
  ["Announcements + push", false, true, true],
  ["Member insights & engagement", false, true, true],
  ["Custom branding (logo, banner, accent)", false, true, true],
  ["Multi-mosque organisations", false, false, true],
  ["Hifz / class management", false, false, true],
  ["Custom forms (Nikah, Janazah, donations)", false, false, true],
  ["API & webhooks", false, false, true],
  ["Priority support & SLA", false, false, true],
];

function Cell({ v }: { v: CellValue }) {
  if (v === true)
    return <CheckIcon className="mx-auto h-4 w-4 text-emerald-600" />;
  if (v === false)
    return <span className="text-neutral-300 dark:text-neutral-700">—</span>;
  return (
    <span className="text-sm text-neutral-700 dark:text-neutral-300">{v}</span>
  );
}

function priceLabel(p: (typeof PLANS)[number]) {
  if (p.priceMonthly == null) return "Custom";
  if (p.priceMonthly === 0) return "Free";
  return `$${p.priceMonthly}`;
}

export default function PricingPage() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-6 pt-20 pb-12 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          Pricing
        </p>
        <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
          Simple pricing for every masjid.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-neutral-600 dark:text-neutral-300">
          Start free. Upgrade only when your community grows. Cancel anytime.
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-20">
        <div className="grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan) => {
            const m = marketing[plan.tier];
            return (
              <div
                key={plan.tier}
                className={`relative flex flex-col rounded-2xl border p-8 ${
                  plan.highlight
                    ? "border-neutral-900 bg-neutral-950 text-white shadow-2xl shadow-emerald-900/10 dark:border-white"
                    : "border-neutral-200/80 bg-white dark:border-white/10 dark:bg-neutral-900"
                }`}
              >
                {plan.highlight && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-emerald-500 px-3 py-1 text-xs font-medium text-white shadow">
                    Most popular
                  </span>
                )}
                <h3 className={`text-base font-semibold ${plan.highlight ? "text-white" : ""}`}>
                  {m.displayName}
                </h3>
                <p className={`mt-1 text-sm ${plan.highlight ? "text-neutral-400" : "text-neutral-600 dark:text-neutral-400"}`}>
                  {plan.tagline}
                </p>
                <div className="mt-6 flex items-baseline gap-1">
                  <span className="text-4xl font-semibold tracking-tight">
                    {priceLabel(plan)}
                  </span>
                  {m.period && (
                    <span className={`text-sm ${plan.highlight ? "text-neutral-400" : "text-neutral-500"}`}>
                      {m.period}
                    </span>
                  )}
                </div>
                {plan.priceYearly && plan.priceYearly > 0 ? (
                  <p className={`mt-1 text-xs ${plan.highlight ? "text-neutral-400" : "text-neutral-500"}`}>
                    or ${plan.priceYearly}/year
                  </p>
                ) : null}
                <Link
                  href={m.href}
                  className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-medium transition-colors ${
                    plan.highlight
                      ? "bg-white text-neutral-900 hover:bg-neutral-200"
                      : "bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
                  }`}
                >
                  {plan.cta}
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
                <ul className="mt-8 flex-1 space-y-3 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <CheckIcon className={`mt-0.5 h-4 w-4 ${plan.highlight ? "text-emerald-400" : "text-emerald-600"}`} />
                      <span className={plan.highlight ? "text-neutral-200" : "text-neutral-700 dark:text-neutral-300"}>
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
          Annual billing saves ~17%. Prices in USD. Subject to local taxes.
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="overflow-hidden rounded-2xl border border-neutral-200/70 dark:border-white/10">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left dark:bg-neutral-950/40">
              <tr>
                <th className="px-6 py-4 font-semibold">Compare plans</th>
                <th className="px-6 py-4 text-center font-semibold">Community</th>
                <th className="px-6 py-4 text-center font-semibold">Pro</th>
                <th className="px-6 py-4 text-center font-semibold">Enterprise</th>
              </tr>
            </thead>
            <tbody>
              {compareRows.map(([label, a, b, c], i) => (
                <tr
                  key={label}
                  className={i % 2 === 1 ? "bg-neutral-50/50 dark:bg-neutral-950/30" : ""}
                >
                  <td className="px-6 py-3 text-neutral-700 dark:text-neutral-300">
                    {label}
                  </td>
                  <td className="px-6 py-3 text-center"><Cell v={a} /></td>
                  <td className="px-6 py-3 text-center"><Cell v={b} /></td>
                  <td className="px-6 py-3 text-center"><Cell v={c} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
