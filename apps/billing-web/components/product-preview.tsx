import {
  BadgeCheckIcon,
  BellIcon,
  CalendarIcon,
  ChartIcon,
  CompassIcon,
  MegaphoneIcon,
  MoonIcon,
  MosqueIcon,
} from "./icons";

// Everything shown here mirrors real app screens: the Home tab's next-prayer
// card and timetable, and the Pro committee tools (announcements, events,
// insights, overrides). No invented surfaces — Tarjiha has no web dashboard.

const times = [
  { name: "Fajr", adhan: "5:12 AM", iqamah: "5:35 AM", done: true },
  { name: "Dhuhr", adhan: "12:45 PM", iqamah: "1:15 PM", done: true },
  { name: "Asr", adhan: "4:30 PM", iqamah: "4:50 PM", done: true },
  { name: "Maghrib", adhan: "6:48 PM", iqamah: "6:53 PM", next: true },
  { name: "Isha", adhan: "8:10 PM", iqamah: "8:30 PM" },
];

function PhoneFrame() {
  return (
    <div className="relative mx-auto w-[300px] shrink-0 sm:w-[320px]">
      <div className="rounded-[2.6rem] border border-neutral-300/80 bg-neutral-950 p-2 shadow-2xl shadow-emerald-900/20 dark:border-white/15">
        <div className="overflow-hidden rounded-[2.1rem] bg-white dark:bg-neutral-900">
          {/* Status bar */}
          <div className="flex items-center justify-between bg-emerald-700 px-6 pt-3 pb-1 text-[10px] font-medium text-white/90">
            <span>9:41</span>
            <span className="inline-flex h-4 w-16 items-center justify-center rounded-full bg-black/30" />
            <span>5G ▮▮▮</span>
          </div>

          {/* Mosque header */}
          <div className="bg-emerald-700 px-5 pb-5 pt-2 text-white">
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-100">
              <MosqueIcon className="h-3.5 w-3.5" />
              Masjid An-Noor
              <BadgeCheckIcon className="h-3.5 w-3.5 text-emerald-200" />
            </div>
            <p className="mt-2 text-[11px] uppercase tracking-wider text-emerald-200">
              Next prayer · in 24 min
            </p>
            <div className="mt-1 flex items-baseline justify-between">
              <p className="text-2xl font-semibold">Maghrib</p>
              <div className="text-right text-xs text-emerald-100">
                <p>Adhan 6:48 PM</p>
                <p>Iqamah 6:53 PM</p>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-emerald-200">
              Tuesday · 10 Dhul-Qaʿdah 1447
            </p>
          </div>

          {/* Timetable */}
          <div className="px-4 py-3">
            {times.map((t) => (
              <div
                key={t.name}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm ${
                  t.next
                    ? "bg-emerald-50 ring-1 ring-emerald-200 dark:bg-emerald-950/40 dark:ring-emerald-900"
                    : ""
                }`}
              >
                <span
                  className={`font-medium ${
                    t.done
                      ? "text-neutral-400 dark:text-neutral-500"
                      : "text-neutral-900 dark:text-neutral-100"
                  }`}
                >
                  {t.name}
                </span>
                <span className="flex items-center gap-3 text-xs text-neutral-500 dark:text-neutral-400">
                  <span>{t.adhan}</span>
                  <span className="text-neutral-400">·</span>
                  <span>{t.iqamah}</span>
                  <BellIcon
                    className={`h-3.5 w-3.5 ${
                      t.next ? "text-emerald-600" : "text-neutral-300 dark:text-neutral-600"
                    }`}
                  />
                </span>
              </div>
            ))}
            <div className="mt-2 flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2 text-xs text-neutral-600 ring-1 ring-neutral-200/70 dark:bg-neutral-950/40 dark:text-neutral-400 dark:ring-white/10">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <MoonIcon className="h-3.5 w-3.5 text-emerald-600" />
                Jumuʿah this Friday
              </span>
              <span>Khutbah 1:30 PM</span>
            </div>
          </div>

          {/* Tab bar */}
          <div className="flex items-center justify-around border-t border-neutral-200/70 px-2 py-2.5 text-[10px] text-neutral-400 dark:border-white/10">
            {[
              { label: "Home", icon: MosqueIcon, active: true },
              { label: "Explore", icon: CompassIcon },
              { label: "Feed", icon: MegaphoneIcon },
              { label: "More", icon: ChartIcon },
            ].map((tab) => (
              <span
                key={tab.label}
                className={`flex flex-col items-center gap-0.5 ${
                  tab.active ? "text-emerald-700 dark:text-emerald-400" : ""
                }`}
              >
                <tab.icon className="h-4.5 w-4.5" />
                {tab.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const committeeCards = [
  {
    icon: MegaphoneIcon,
    title: "Announcement delivered",
    body: "“Ramadan timetable updated” · push sent to 1,284 members in English, Arabic & Urdu",
    meta: "Just now",
  },
  {
    icon: CalendarIcon,
    title: "Jumuʿah Khutbah — Friday 1:30 PM",
    body: "Speaker: Shaykh Ibrahim · 138 going · 24 maybe",
    meta: "Event",
  },
  {
    icon: BellIcon,
    title: "Eid al-Fitr override",
    body: "Special adhan 7:00 AM · iqamah 7:30 AM, just for the day",
    meta: "Override",
  },
  {
    icon: ChartIcon,
    title: "This month",
    body: "+42 new members · 96% push delivery · 3 upcoming events",
    meta: "Insights",
  },
];

export function ProductPreview() {
  return (
    <div className="relative mx-auto mt-16 w-full max-w-5xl animate-rise-delayed">
      <div
        aria-hidden
        className="absolute -inset-x-10 -top-10 -bottom-10 -z-10 rounded-[2.5rem] bg-gradient-to-b from-emerald-500/10 to-transparent blur-3xl"
      />
      <div className="flex flex-col items-center gap-10 md:flex-row md:items-stretch md:justify-center">
        <PhoneFrame />

        {/* Committee side: what Masjid Pro admins see, as floating cards */}
        <div className="flex w-full max-w-sm flex-col justify-center gap-3 text-left">
          <p className="px-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">
            And for the committee
          </p>
          {committeeCards.map((c) => (
            <div
              key={c.title}
              className="flex items-start gap-3 rounded-2xl border border-neutral-200/80 bg-white/90 p-4 shadow-lg shadow-emerald-900/5 backdrop-blur dark:border-white/10 dark:bg-neutral-900/90"
            >
              <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900/40">
                <c.icon className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-50">
                    {c.title}
                  </p>
                  <span className="shrink-0 text-[10px] uppercase tracking-wider text-neutral-400">
                    {c.meta}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                  {c.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
