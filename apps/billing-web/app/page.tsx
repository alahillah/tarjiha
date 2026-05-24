import Link from "next/link";
import { ProductPreview } from "@/components/product-preview";
import {
  ArrowRightIcon,
  BellIcon,
  CalendarIcon,
  CheckIcon,
  GlobeIcon,
  HeartIcon,
  MosqueIcon,
  ShieldIcon,
  SparklesIcon,
  UsersIcon,
} from "@/components/icons";

const features = [
  {
    icon: MosqueIcon,
    title: "Accurate prayer & iqamah times",
    body: "Auto-calculated with ISNA, MWL, Umm al-Qura, Karachi and more — fine-tuned per masjid by your imam.",
  },
  {
    icon: BellIcon,
    title: "Reliable notifications",
    body: "Adhan, iqamah, Jumu'ah and custom announcements delivered instantly to phones, displays and websites.",
  },
  {
    icon: CalendarIcon,
    title: "Events & Jumu'ah",
    body: "Publish lectures, classes and khutbah schedules. Members RSVP and receive reminders automatically.",
  },
  {
    icon: UsersIcon,
    title: "Committee & roles",
    body: "Imam, Treasurer, Volunteer and custom roles with granular permissions — without sharing one login.",
  },
  {
    icon: GlobeIcon,
    title: "Multilingual & Hijri",
    body: "English, Arabic and Urdu out of the box, with full RTL support and Hijri calendar dates everywhere.",
  },
  {
    icon: HeartIcon,
    title: "Donations & Zakat",
    body: "Accept Sadaqah, Zakat and project funding with PCI-compliant payments and downloadable receipts.",
  },
];

const stats = [
  { value: "5×", label: "daily prayer notifications" },
  { value: "<1s", label: "delivery latency" },
  { value: "3", label: "languages supported" },
  { value: "100%", label: "free starter tier" },
];

const faqs = [
  {
    q: "Is Tarjiha free for masjids?",
    a: "Yes. The Community plan with prayer timings and basic notifications is free forever. Paid plans unlock committee management, events, donations and custom branding.",
  },
  {
    q: "Who can manage our masjid?",
    a: "The masjid admin invites committee members with roles such as Imam, Treasurer or Volunteer. Each role has scoped permissions, so volunteers never get accidental admin access.",
  },
  {
    q: "Where do prayer times come from?",
    a: "Industry-standard calculation methods (ISNA, MWL, Umm al-Qura, Karachi, Egyptian, and more), configurable per masjid with custom adjustments per prayer.",
  },
  {
    q: "What about privacy?",
    a: "We don't sell data. Notifications are sent on your behalf only. All payments are processed by Stripe; we never store card numbers.",
  },
  {
    q: "When does Tarjiha launch?",
    a: "We're in private beta with selected masjids. Join the waitlist below and we'll invite your masjid as we expand.",
  },
];

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,theme(colors.emerald.100/.7),transparent_70%)] dark:bg-[radial-gradient(60%_50%_at_50%_0%,theme(colors.emerald.950/.6),transparent_70%)]"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-emerald-500/30 to-transparent"
        />
        <div className="mx-auto max-w-6xl px-6 pt-20 pb-16 text-center sm:pt-28">
          <Link
            href="/pricing"
            className="group inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white/80 px-3 py-1 text-xs font-medium text-neutral-700 shadow-sm backdrop-blur transition-colors hover:bg-white dark:border-white/10 dark:bg-neutral-900/60 dark:text-neutral-300"
          >
            <span className="inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Private beta is open — see plans
            <ArrowRightIcon className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5" />
          </Link>

          <h1 className="mx-auto mt-8 max-w-4xl text-balance text-5xl font-semibold tracking-tight text-neutral-950 sm:text-6xl md:text-7xl dark:text-white">
            The operating system for the modern masjid.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-neutral-600 dark:text-neutral-300">
            Tarjiha gives every masjid one place to publish accurate prayer
            timings, notify the community, run events and manage committee
            members — without spreadsheets, group chats or guesswork.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-full bg-neutral-900 px-6 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
            >
              Start free
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link
              href="#waitlist"
              className="inline-flex items-center rounded-full border border-neutral-200 bg-white px-6 py-3 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50 dark:border-white/10 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              Request beta access
            </Link>
          </div>

          <ProductPreview />
        </div>
      </section>

      <section className="border-y border-neutral-200/70 bg-neutral-50/50 dark:border-white/10 dark:bg-neutral-950/40">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-px px-6 py-10 md:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="px-4 text-center">
              <p className="text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl dark:text-white">
                {s.value}
              </p>
              <p className="mt-1 text-xs uppercase tracking-wider text-neutral-500">
                {s.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-6 py-24">
        <div className="mx-auto max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Features
          </p>
          <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl dark:text-white">
            Everything a masjid needs. Nothing it doesn&apos;t.
          </h2>
          <p className="mt-4 text-neutral-600 dark:text-neutral-400">
            Tarjiha replaces the patchwork of WhatsApp groups, printed
            timetables and separate event tools with one calm, focused
            dashboard.
          </p>
        </div>

        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-neutral-200/70 bg-neutral-200/70 dark:border-white/10 dark:bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div
              key={f.title}
              className="flex flex-col gap-3 bg-white p-7 transition-colors hover:bg-neutral-50 dark:bg-neutral-950 dark:hover:bg-neutral-900"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900/40">
                <f.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-1 text-base font-semibold text-neutral-950 dark:text-white">
                {f.title}
              </h3>
              <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                {f.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid items-center gap-12 md:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Notifications
            </p>
            <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl dark:text-white">
              Reach your community at the moment that matters.
            </h2>
            <p className="mt-4 text-neutral-600 dark:text-neutral-400">
              Schedule notifications around adhan and iqamah, broadcast urgent
              announcements, or send Jumu&apos;ah reminders — without ever
              opening a group chat.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                "Per-prayer notification preferences for each member",
                "Quiet hours, language and channel routing built-in",
                "Delivery analytics so you know what reached whom",
              ].map((b) => (
                <li key={b} className="flex items-start gap-2">
                  <CheckIcon className="mt-0.5 h-4 w-4 text-emerald-600" />
                  <span className="text-neutral-700 dark:text-neutral-300">
                    {b}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative">
            <div
              aria-hidden
              className="absolute -inset-6 -z-10 rounded-3xl bg-gradient-to-br from-emerald-100 to-transparent blur-2xl dark:from-emerald-950/40"
            />
            <div className="rounded-2xl border border-neutral-200/70 bg-white p-5 shadow-xl ring-1 ring-black/5 dark:border-white/10 dark:bg-neutral-900">
              {[
                { title: "Maghrib in 10 minutes", body: "Iqamah at 6:53 PM", time: "now" },
                { title: "Jumu'ah khutbah today", body: "Speaker: Shaykh Ibrahim · 1:30 PM", time: "2h" },
                { title: "Ramadan classes start Monday", body: "Register your children by Sunday", time: "1d" },
              ].map((n) => (
                <div
                  key={n.title}
                  className="flex items-start gap-3 border-b border-neutral-100 py-3 last:border-b-0 dark:border-white/10"
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <BellIcon className="h-4 w-4" />
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-neutral-900 dark:text-neutral-50">
                      {n.title}
                    </p>
                    <p className="text-xs text-neutral-500">{n.body}</p>
                  </div>
                  <span className="text-xs text-neutral-400">{n.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid items-center gap-12 md:grid-cols-2">
          <div className="order-2 md:order-1">
            <div className="rounded-2xl border border-neutral-200/70 bg-white p-5 shadow-xl ring-1 ring-black/5 dark:border-white/10 dark:bg-neutral-900">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Committee</p>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                  6 active
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {[
                  { name: "Imam Yusuf", role: "Imam", color: "#34D399" },
                  { name: "Br. Ahmed", role: "Treasurer", color: "#60A5FA" },
                  { name: "Br. Bilal", role: "Volunteer", color: "#F472B6" },
                  { name: "Sr. Aisha", role: "Education", color: "#FBBF24" },
                ].map((m) => (
                  <div
                    key={m.name}
                    className="flex items-center justify-between rounded-lg border border-neutral-200/70 px-3 py-2 dark:border-white/10"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white"
                        style={{ background: m.color }}
                      >
                        {m.name.split(" ").map((p) => p[0]).join("")}
                      </span>
                      <div>
                        <p className="text-sm font-medium">{m.name}</p>
                        <p className="text-xs text-neutral-500">{m.role}</p>
                      </div>
                    </div>
                    <span className="text-xs text-emerald-700 dark:text-emerald-400">
                      Active
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="order-1 md:order-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Committee
            </p>
            <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl dark:text-white">
              Run the masjid as a team — not as one tired admin.
            </h2>
            <p className="mt-4 text-neutral-600 dark:text-neutral-400">
              Invite committee members with the exact permissions they need.
              Treasurers see donations, imams update timings, volunteers help
              with events. Nobody trips over each other.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                "Role-based permissions and full audit log",
                "Two-factor authentication on every account",
                "Automatic onboarding via email invites",
              ].map((b) => (
                <li key={b} className="flex items-start gap-2">
                  <CheckIcon className="mt-0.5 h-4 w-4 text-emerald-600" />
                  <span className="text-neutral-700 dark:text-neutral-300">
                    {b}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid gap-8 rounded-2xl border border-neutral-200/70 bg-neutral-50 p-8 md:grid-cols-3 md:p-12 dark:border-white/10 dark:bg-neutral-950/40">
          {[
            { icon: ShieldIcon, title: "Privacy first", body: "We never sell community data. Your members belong to your masjid." },
            { icon: SparklesIcon, title: "Built for amanah", body: "Designed with imams and trustees to respect Islamic values at every step." },
            { icon: GlobeIcon, title: "Made for everyone", body: "Multilingual, RTL-ready and accessible — for small jama'ats and large markaz alike." },
          ].map((b) => (
            <div key={b.title}>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white text-emerald-700 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-emerald-300 dark:ring-white/10">
                <b.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-semibold">{b.title}</h3>
              <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                {b.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section id="waitlist" className="mx-auto max-w-5xl px-6 py-20">
        <div className="relative overflow-hidden rounded-3xl bg-neutral-950 px-8 py-14 text-center sm:px-12">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_50%_0%,theme(colors.emerald.500/.25),transparent_70%)]"
          />
          <h2 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Bring Tarjiha to your masjid.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-neutral-300">
            Join the private beta. We&apos;ll guide your committee through
            setup and migrate your timings for you.
          </p>
          <form
            action="https://formspree.io/f/xojbqlpz"
            method="POST"
            className="mx-auto mt-8 flex max-w-md flex-col gap-2 sm:flex-row"
          >
            <input
              type="email"
              name="email"
              required
              placeholder="you@masjid.org"
              className="w-full rounded-full bg-white/10 px-5 py-3 text-sm text-white placeholder:text-neutral-400 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-medium text-neutral-900 transition-colors hover:bg-neutral-200"
            >
              Request access
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </form>
          <p className="mt-3 text-xs text-neutral-500">
            No spam. We&apos;ll only email you about your beta invite.
          </p>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl px-6 py-20">
        <p className="text-center text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          FAQ
        </p>
        <h2 className="mt-3 text-center text-balance text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl dark:text-white">
          Questions, answered.
        </h2>
        <div className="mt-10 divide-y divide-neutral-200/70 dark:divide-white/10">
          {faqs.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex cursor-pointer items-center justify-between text-base font-medium text-neutral-900 dark:text-neutral-50">
                {f.q}
                <span className="ml-4 inline-flex h-6 w-6 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 transition-transform group-open:rotate-45 dark:border-white/10">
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
    </>
  );
}
