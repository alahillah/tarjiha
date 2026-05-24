"use client";

import { BellIcon } from "./icons";

const times = [
  { name: "Fajr", azan: "5:12 AM", iqamah: "5:35 AM" },
  { name: "Dhuhr", azan: "12:45 PM", iqamah: "1:15 PM" },
  { name: "Asr", azan: "4:30 PM", iqamah: "4:50 PM" },
  { name: "Maghrib", azan: "6:48 PM", iqamah: "6:53 PM" },
  { name: "Isha", azan: "8:10 PM", iqamah: "8:30 PM" },
];

export function ProductPreview() {
  return (
    <div className="relative mx-auto mt-16 w-full max-w-5xl">
      <div
        aria-hidden
        className="absolute -inset-x-10 -top-10 -bottom-10 -z-10 rounded-[2.5rem] bg-gradient-to-b from-emerald-500/10 to-transparent blur-3xl"
      />
      <div className="overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-2xl shadow-emerald-900/10 ring-1 ring-black/5 dark:border-white/10 dark:bg-neutral-900 dark:shadow-black/40">
        {/* Window chrome */}
        <div className="flex items-center gap-2 border-b border-neutral-200/80 bg-neutral-50 px-4 py-3 dark:border-white/10 dark:bg-neutral-950/60">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-yellow-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
          <div className="ml-4 hidden flex-1 items-center sm:flex">
            <div className="mx-auto rounded-md bg-white px-3 py-1 text-xs text-neutral-500 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-white/10">
              app.tarjiha.com/dashboard
            </div>
          </div>
        </div>

        <div className="grid gap-0 md:grid-cols-[220px_1fr]">
          {/* Sidebar */}
          <aside className="hidden border-r border-neutral-200/80 bg-neutral-50/60 p-4 text-sm dark:border-white/10 dark:bg-neutral-950/40 md:block">
            <p className="px-2 text-xs font-medium uppercase tracking-wider text-neutral-500">
              Masjid
            </p>
            <div className="mt-3 rounded-lg bg-white p-3 text-xs ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-white/10">
              <p className="font-semibold">Masjid An-Noor</p>
              <p className="text-neutral-500">Bengaluru, IN</p>
            </div>
            <nav className="mt-6 space-y-1">
              {[
                ["Dashboard", true],
                ["Prayer times", false],
                ["Events", false],
                ["Notifications", false],
                ["Committee", false],
                ["Donations", false],
                ["Settings", false],
              ].map(([label, active]) => (
                <div
                  key={String(label)}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm ${
                    active
                      ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                      : "text-neutral-600 dark:text-neutral-400"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? "bg-emerald-500" : "bg-neutral-300 dark:bg-neutral-700"
                    }`}
                  />
                  {label}
                </div>
              ))}
            </nav>
          </aside>

          {/* Content */}
          <div className="p-6 md:p-8">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider text-neutral-500">
                  Today · 10 Dhul-Qa&apos;dah 1447
                </p>
                <h3 className="mt-1 text-lg font-semibold">Prayer & Iqamah</h3>
              </div>
              <button className="hidden items-center gap-2 rounded-full border border-neutral-200 px-3 py-1.5 text-xs text-neutral-700 hover:bg-neutral-50 dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/5 sm:inline-flex">
                <BellIcon className="h-3.5 w-3.5" />
                Notify community
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {times.map((t, i) => (
                <div
                  key={t.name}
                  className={`rounded-xl border p-3 text-sm ${
                    i === 1
                      ? "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40"
                      : "border-neutral-200 bg-white dark:border-white/10 dark:bg-neutral-900"
                  }`}
                >
                  <p className="text-xs font-medium text-neutral-500">{t.name}</p>
                  <p className="mt-1 font-semibold text-neutral-900 dark:text-neutral-50">
                    {t.azan}
                  </p>
                  <p className="text-xs text-neutral-500">Iqamah {t.iqamah}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-neutral-200 p-4 dark:border-white/10">
                <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
                  Next event
                </p>
                <p className="mt-2 text-sm font-semibold">Jumu&apos;ah Khutbah</p>
                <p className="text-xs text-neutral-500">Friday · 1:30 PM</p>
                <p className="mt-3 text-xs text-neutral-600 dark:text-neutral-400">
                  Speaker: Shaykh Ibrahim · 138 RSVPs
                </p>
              </div>
              <div className="rounded-xl border border-neutral-200 p-4 dark:border-white/10">
                <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
                  Community
                </p>
                <p className="mt-2 text-sm font-semibold">1,284 followers</p>
                <p className="text-xs text-neutral-500">+42 this week</p>
                <div className="mt-3 flex -space-x-2">
                  {["#34D399", "#60A5FA", "#F472B6", "#FBBF24", "#A78BFA"].map(
                    (c) => (
                      <span
                        key={c}
                        className="h-6 w-6 rounded-full ring-2 ring-white dark:ring-neutral-900"
                        style={{ background: c }}
                      />
                    )
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
