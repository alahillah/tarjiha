import { TarjihaIcon } from "./logo";
import {
  BellIcon,
  CalendarIcon,
  ChartIcon,
  MegaphoneIcon,
} from "./icons";

// The phone mirrors the real Tarjiha Home tab (see app screenshots): a clean
// white screen, dark app-icon tile in the header, "Showing <mosque>" switcher,
// a white prayer-times card with a mint next-prayer pill and Adhan/Iqamah
// columns, mint quick-action tiles, and the Home/Discover/Feed/More tab bar.

type IconProps = React.SVGProps<SVGSVGElement>;
const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  viewBox: "0 0 24 24",
};

const ClockGlyph = (p: IconProps) => (
  <svg {...stroke} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);
const InfoGlyph = (p: IconProps) => (
  <svg {...stroke} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </svg>
);
const ChevronGlyph = (p: IconProps) => (
  <svg {...stroke} {...p}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);
const HomeGlyph = (p: IconProps) => (
  <svg {...stroke} {...p}>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5 9.5V21h14V9.5" />
  </svg>
);
const SearchGlyph = (p: IconProps) => (
  <svg {...stroke} {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);
const ChatGlyph = (p: IconProps) => (
  <svg {...stroke} {...p}>
    <path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5.5A8 8 0 1 1 21 12z" />
  </svg>
);
const DotsGlyph = (p: IconProps) => (
  <svg {...stroke} {...p}>
    <circle cx="5" cy="12" r="1.4" />
    <circle cx="12" cy="12" r="1.4" />
    <circle cx="19" cy="12" r="1.4" />
  </svg>
);
const BookGlyph = (p: IconProps) => (
  <svg {...stroke} {...p}>
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
    <path d="M12 4v13" />
  </svg>
);
const CompassGlyph = (p: IconProps) => (
  <svg {...stroke} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="m15.5 8.5-2 5-5 2 2-5 5-2z" />
  </svg>
);

const times = [
  { name: "Fajr", adhan: "04:42", iqamah: "05:02", next: true },
  { name: "Sunrise", adhan: "06:01", iqamah: "—", muted: true },
  { name: "Dhuhr", adhan: "12:30", iqamah: "13:00" },
  { name: "Asr", adhan: "15:55", iqamah: "16:10" },
  { name: "Maghrib", adhan: "18:57", iqamah: "19:02" },
  { name: "Isha", adhan: "20:12", iqamah: "20:30" },
];

const quickActions = [
  { label: "Quran", icon: BookGlyph },
  { label: "Adhkar", icon: BookGlyph },
  { label: "Qibla", icon: CompassGlyph },
];

const tabs = [
  { label: "Home", icon: HomeGlyph, active: true },
  { label: "Discover", icon: SearchGlyph },
  { label: "Feed", icon: ChatGlyph },
  { label: "More", icon: DotsGlyph },
];

function PhoneFrame() {
  return (
    <div className="relative mx-auto w-[290px] shrink-0 sm:w-[310px]">
      <div className="rounded-[2.7rem] border border-neutral-300/70 bg-neutral-900 p-2 shadow-2xl shadow-brand-900/20 dark:border-white/15">
        <div className="overflow-hidden rounded-[2.2rem] bg-white text-neutral-900">
          {/* Status bar */}
          <div className="flex items-center justify-between px-6 pt-2.5 pb-1 text-[10px] font-semibold text-neutral-700">
            <span>9:41</span>
            <span className="flex items-center gap-1 text-neutral-500">
              <span>▮▮▯</span>
              <span>5G</span>
              <span className="ml-0.5 inline-block h-2.5 w-5 rounded-[3px] border border-neutral-400" />
            </span>
          </div>

          {/* App header */}
          <div className="flex items-center gap-2.5 px-4 pt-2">
            <TarjihaIcon className="h-9 w-9 rounded-[11px]" />
            <div className="flex-1 leading-tight">
              <p className="text-[15px] font-bold tracking-tight">Tarjiha</p>
              <p className="text-[10px] text-neutral-500">Assalāmu ʿalaykum</p>
            </div>
            <BellIcon className="h-[18px] w-[18px] text-neutral-700" />
          </div>

          {/* Mosque switcher */}
          <div className="flex items-center gap-1.5 px-4 pt-3 text-[11px]">
            <span className="text-neutral-500">Showing</span>
            <span className="font-bold text-brand">Mohiddeen Jumma Masjid</span>
            <ChevronGlyph className="h-3.5 w-3.5 text-brand" />
          </div>

          {/* Prayer-times card */}
          <div className="mx-3 mt-2.5 rounded-2xl border border-neutral-200/80 p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-[14px] font-bold tracking-tight">
                Today&apos;s prayer times
              </p>
              <InfoGlyph className="h-4 w-4 text-neutral-400" />
            </div>

            {/* Next-prayer mint pill */}
            <div className="mt-2.5 flex items-center gap-2.5 rounded-2xl bg-brand-100/70 px-3 py-2.5">
              <ClockGlyph className="h-4 w-4 shrink-0 text-brand-700" />
              <div className="flex-1 leading-tight">
                <p className="text-[9.5px] text-brand-800/70">
                  Next prayer · Tomorrow
                </p>
                <p className="text-[14px] font-bold text-brand-700">
                  Fajr in 5h 28m
                </p>
                <p className="text-[9.5px] font-medium text-brand-700/80">
                  Iqamah · 05:02
                </p>
              </div>
              <span className="text-[16px] font-bold text-brand-700">
                04:42
              </span>
            </div>

            {/* Column headers */}
            <div className="mt-3 flex items-center px-0.5 text-[9.5px] font-medium text-neutral-400">
              <span className="flex-1" />
              <span className="w-12 text-right">Adhan</span>
              <span className="w-12 text-right">Iqamah</span>
            </div>

            {/* Rows */}
            <div className="mt-1 divide-y divide-neutral-100">
              {times.map((t) => (
                <div
                  key={t.name}
                  className="flex items-center px-0.5 py-[7px] text-[12.5px]"
                >
                  <span
                    className={`flex-1 font-semibold ${
                      t.next ? "text-brand-700" : "text-neutral-800"
                    }`}
                  >
                    {t.name}
                  </span>
                  <span className="w-12 text-right font-semibold tabular-nums">
                    {t.adhan}
                  </span>
                  <span className="w-12 text-right tabular-nums text-neutral-400">
                    {t.iqamah}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Quick actions */}
          <p className="px-4 pt-3 text-[13px] font-bold tracking-tight">
            Quick actions
          </p>
          <div className="grid grid-cols-3 gap-2 px-3 pt-2">
            {quickActions.map((q) => (
              <div
                key={q.label}
                className="flex flex-col items-center gap-1.5 rounded-2xl border border-neutral-200/80 py-3"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100/70 text-brand-700">
                  <q.icon className="h-[18px] w-[18px]" />
                </span>
                <span className="text-[10.5px] font-medium text-neutral-700">
                  {q.label}
                </span>
              </div>
            ))}
          </div>

          {/* Tab bar */}
          <div className="mt-3 flex items-center justify-around border-t border-neutral-200/80 px-2 py-2 text-[9px] font-medium">
            {tabs.map((tab) => (
              <span
                key={tab.label}
                className={`flex flex-col items-center gap-0.5 ${
                  tab.active ? "text-brand" : "text-neutral-400"
                }`}
              >
                <tab.icon className="h-[18px] w-[18px]" />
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
    <div className="relative mx-auto mt-14 w-full max-w-5xl animate-rise-delayed sm:mt-16">
      <div
        aria-hidden
        className="absolute -inset-x-10 -top-10 -bottom-10 -z-10 rounded-[2.5rem] bg-gradient-to-b from-brand-500/10 to-transparent blur-3xl"
      />
      <div className="flex flex-col items-center gap-10 md:flex-row md:items-stretch md:justify-center">
        <PhoneFrame />

        {/* Committee side: what Masjid Pro admins see, as floating cards */}
        <div className="flex w-full max-w-sm flex-col justify-center gap-3 text-left">
          <p className="px-1 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">
            And for the committee
          </p>
          {committeeCards.map((c) => (
            <div
              key={c.title}
              className="flex items-start gap-3 rounded-2xl border border-neutral-200/80 bg-white/90 p-4 shadow-lg shadow-brand-900/[0.06] backdrop-blur dark:border-white/10 dark:bg-neutral-900/90"
            >
              <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-100/70 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                <c.icon className="h-[18px] w-[18px]" />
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
