import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRightIcon,
  BellIcon,
  CalendarIcon,
  ChartIcon,
  CheckIcon,
  ClockIcon,
  MegaphoneIcon,
  UsersIcon,
} from "@/components/icons";
import { breadcrumbJsonLd, faqJsonLd, JsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "What Is a Mosque Management System? The Complete Guide",
  description:
    "A mosque management system centralises prayer timetables, notifications, events, announcements and committee roles in one place. Learn what masjid management software should include, what it costs, and how Tarjiha approaches it mobile-first.",
  alternates: { canonical: "/mosque-management-system" },
  openGraph: {
    title: "Mosque Management System — The Complete Guide",
    description:
      "What masjid management software should include, what it costs, and why a mobile-first approach reaches your community better.",
  },
};

const checklist = [
  {
    icon: ClockIcon,
    title: "Accurate prayer & iqamah timetables",
    body: "The core of any masjid software. It should support your calculation method (ISNA, MWL, Umm al-Qura, Karachi and others), your Asr school, real iqamah rules — fixed or offset, weekday-specific, seasonal — and one-day overrides for Ramadan and Eid. Tarjiha supports 13 calculation methods and lets the committee express the schedule the mosque actually follows.",
  },
  {
    icon: BellIcon,
    title: "Notifications that reach people",
    body: "A timetable nobody sees changes nothing. Look for per-prayer reminders on members' phones — not just a screen in the lobby. Tarjiha's notifications follow the mosque's real timetable, switch to Jumuʿah on Fridays, and pause automatically when a member travels more than 10 km away.",
  },
  {
    icon: UsersIcon,
    title: "Committee roles, not shared passwords",
    body: "Mosques are run by volunteers with different jobs. Good mosque management software gives the muezzin, moderators and content editors their own scoped access. Tarjiha ships five roles with in-app invitations.",
  },
  {
    icon: CalendarIcon,
    title: "Events with RSVPs",
    body: "Khutbahs, classes, iftars and Eid programmes need more than a poster. Look for RSVPs, capacity limits and multilingual descriptions, published where the community already looks every day.",
  },
  {
    icon: MegaphoneIcon,
    title: "Announcements without group-chat chaos",
    body: "Broadcast in your community's languages, schedule and pin messages, target the right audience, and push to phones — without managing a dozen WhatsApp groups or exposing members' numbers.",
  },
  {
    icon: ChartIcon,
    title: "Insights you can act on",
    body: "Member growth, push delivery rates, upcoming events and active announcements. If you can't measure engagement, you can't improve it.",
  },
];

const comparison: Array<[string, string, string]> = [
  [
    "Prayer timetable updates",
    "Re-print and re-pin the sheet; WhatsApp a photo of it",
    "Committee updates once; every member's app and notifications follow instantly",
  ],
  [
    "Ramadan & Eid changes",
    "Confusion, last-minute messages, wrong turnout",
    "Special-day overrides with a note, visible and notified ahead of time",
  ],
  [
    "Announcements",
    "Multiple WhatsApp groups, members' numbers exposed, messages lost",
    "Multilingual announcements with push, scheduling, pinning and audience targeting",
  ],
  [
    "Events",
    "Posters and forwarded messages; attendance is a guess",
    "RSVPs with capacity — know who's coming before you cater",
  ],
  [
    "Who can edit what",
    "One shared login, or one overloaded volunteer",
    "Five scoped committee roles with in-app invitations",
  ],
  [
    "Religious questions",
    "Unverified forwards and internet rumours",
    "Q&A answered by credential-verified scholars, in text or audio",
  ],
];

const faqs = [
  {
    q: "What is a mosque management system?",
    a: "A mosque management system (also called masjid management software) is software that centralises how a mosque is run: publishing accurate prayer and iqamah timetables, notifying the community, managing events and announcements, organising committee roles and permissions, and measuring engagement. It replaces the patchwork of spreadsheets, printed timetables and group chats most mosques rely on.",
  },
  {
    q: "What features should mosque management software include?",
    a: "At minimum: prayer time calculation with your method and Asr school, real iqamah rules with special-day overrides, push notifications to members' phones, events with RSVPs, multilingual announcements, role-based committee access, and engagement insights. Community features like qibla, Hijri dates, adhkar and scholar Q&A keep members opening the app daily — which is what makes the management side effective.",
  },
  {
    q: "How much does a mosque management system cost?",
    a: "Pricing varies widely — some platforms charge per module or per member. Tarjiha keeps it simple: the Community plan is free forever for every Muslim and every mosque, and Masjid Pro is $19/month (or $190/year) per mosque for the full committee toolkit: roles, overrides, events, push announcements, insights and branding.",
  },
  {
    q: "Why does mobile-first matter for a masjid app?",
    a: "Your community lives on their phones, not on your website. A mobile-first mosque management system means timetable changes, event invitations and announcements arrive as notifications people actually see — and worshippers get daily value (prayer times, qibla, adhkar, Q&A) that keeps them connected to the masjid.",
  },
  {
    q: "Can a small mosque use Tarjiha for free?",
    a: "Yes. Claiming and verifying your mosque, publishing your prayer and iqamah timetable, and reaching members with accurate notifications are all free. Pro adds the committee toolkit — team roles, special-day overrides, events with RSVPs, push announcements, insights and branding — when you're ready.",
  },
];

export default function MosqueManagementSystemPage() {
  return (
    <>
      <article>
        <section className="mx-auto max-w-3xl px-6 pt-20 pb-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Guide
          </p>
          <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl dark:text-white">
            What is a mosque management system?
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-neutral-600 dark:text-neutral-300">
            A <strong>mosque management system</strong> — sometimes called{" "}
            <strong>masjid management software</strong> — is one place where a
            mosque publishes its prayer &amp; iqamah timetable, notifies its
            community, runs events and announcements, and organises the
            committee that makes it all happen. Done well, it replaces the
            spreadsheet, the printed timetable on the noticeboard, and the
            ever-multiplying WhatsApp groups.
          </p>
          <p className="mt-4 leading-relaxed text-neutral-600 dark:text-neutral-400">
            This guide covers what good masjid software should include, how it
            compares to the manual way, and what it should cost — so you can
            evaluate any platform, including ours.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-12">
          <h2 className="text-balance text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Six things mosque management software must do well
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {checklist.map((c) => (
              <div
                key={c.title}
                className="rounded-2xl border border-neutral-200/70 bg-white p-7 dark:border-white/10 dark:bg-neutral-950"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900/40">
                  <c.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-neutral-950 dark:text-white">
                  {c.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {c.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-12">
          <h2 className="text-balance text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            The manual way vs. a mosque management system
          </h2>
          <div className="mt-8 overflow-hidden rounded-2xl border border-neutral-200/70 dark:border-white/10">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 text-left dark:bg-neutral-950/40">
                <tr>
                  <th className="px-6 py-4 font-semibold">Task</th>
                  <th className="px-6 py-4 font-semibold">
                    Spreadsheets, printouts &amp; group chats
                  </th>
                  <th className="px-6 py-4 font-semibold">With Tarjiha</th>
                </tr>
              </thead>
              <tbody>
                {comparison.map(([task, manual, tarjiha], i) => (
                  <tr
                    key={task}
                    className={
                      i % 2 === 1 ? "bg-neutral-50/50 dark:bg-neutral-950/30" : ""
                    }
                  >
                    <td className="px-6 py-4 align-top font-medium text-neutral-900 dark:text-neutral-100">
                      {task}
                    </td>
                    <td className="px-6 py-4 align-top text-neutral-600 dark:text-neutral-400">
                      {manual}
                    </td>
                    <td className="px-6 py-4 align-top text-neutral-700 dark:text-neutral-300">
                      <span className="flex items-start gap-2">
                        <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        {tarjiha}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-6 py-12">
          <h2 className="text-balance text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Why Tarjiha is mobile-first
          </h2>
          <div className="mt-6 space-y-4 leading-relaxed text-neutral-600 dark:text-neutral-400">
            <p>
              Most mosque management systems are web dashboards bolted onto a
              kiosk display. The committee gets software; the community gets a
              screen in the lobby they walk past.
            </p>
            <p>
              Tarjiha flips that. It&apos;s a masjid app worshippers open every
              day — for prayer times, location-aware adhan notifications,
              qibla, adhkar and questions answered by verified scholars. The
              management layer lives in the same app: when the muezzin updates
              an iqamah or the committee posts an Eid announcement, it lands
              directly on the phones of people who already use the app daily.
            </p>
            <p>
              That daily usefulness is the difference between software the
              community actually follows and another login the secretary
              forgets.
            </p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/features"
              className="inline-flex items-center gap-2 rounded-full bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
            >
              Explore all features
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center rounded-full border border-neutral-200 bg-white px-5 py-2.5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50 dark:border-white/10 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              See pricing
            </Link>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-6 py-12">
          <h2 className="text-balance text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Frequently asked questions
          </h2>
          <div className="mt-8 divide-y divide-neutral-200/70 dark:divide-white/10">
            {faqs.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex cursor-pointer items-center justify-between text-base font-medium text-neutral-900 dark:text-neutral-50">
                  {f.q}
                  <span className="ml-4 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 transition-transform group-open:rotate-45 dark:border-white/10">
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
      </article>

      <JsonLd
        data={[
          faqJsonLd(faqs),
          breadcrumbJsonLd([
            {
              name: "Mosque Management System Guide",
              path: "/mosque-management-system",
            },
          ]),
        ]}
      />
    </>
  );
}
