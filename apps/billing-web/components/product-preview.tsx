"use client";

import { useState } from "react";

// Interactive in-phone prototype: real Tarjiha screenshots wired up so the
// hero behaves like the app. Tap a quick-action (Quran/Adhkar/Qibla) on Home
// to open that screen; tap the back arrow (top-left) to return; tap a bottom
// tab to switch tabs — with push/pop animations.
//
// Screenshots live in apps/billing-web/public/screens/ as <file>-light.png and
// <file>-dark.png (see that folder's README). HOTSPOTS are positioned in % of
// the screen image, so they must be CALIBRATED to the real screenshots: the
// values below are starting estimates — nudge them until each tap lands on the
// matching button.

type ScreenKey = "home" | "quran" | "adhkar" | "qibla" | "feed";

type Hotspot = {
  to: ScreenKey | "back";
  label: string;
  /** All in % of the screen image. */
  left: number;
  top: number;
  width: number;
  height: number;
};

type ScreenDef = { file: string; hotspots: Hotspot[] };

// Bottom tab bar (four equal 25%-wide tabs: Home · Discover · Feed · More).
// Calibrated to the real screenshots — only Home and Feed are wired up.
const tab = (to: ScreenKey, left: number, label: string): Hotspot => ({
  to,
  label,
  left,
  top: 87,
  width: 25,
  height: 10,
});
const HOME_TAB = tab("home", 0, "Home tab");
const FEED_TAB = tab("feed", 50, "Feed tab");

// Circular back chevron in the nav header, top-left on the pushed sub-screens.
const BACK: Hotspot = {
  to: "back",
  label: "Back",
  left: 1,
  top: 5.5,
  width: 14,
  height: 6.5,
};

const SCREENS: Record<ScreenKey, ScreenDef> = {
  home: {
    file: "home",
    hotspots: [
      { to: "quran", label: "Open Quran", left: 4, top: 69, width: 27, height: 13 },
      { to: "adhkar", label: "Open Adhkar", left: 36, top: 69, width: 28, height: 13 },
      { to: "qibla", label: "Open Qibla", left: 69, top: 69, width: 27, height: 13 },
      FEED_TAB,
    ],
  },
  // Quran/Adhkar/Qibla are pushed over the tab bar in the real app, so the
  // only navigation affordance is the header back chevron.
  quran: { file: "quran", hotspots: [BACK] },
  adhkar: { file: "adhkar", hotspots: [BACK] },
  qibla: { file: "qibla", hotspots: [BACK] },
  // Feed is a bottom-tab screen — tap Home in the tab bar to return.
  feed: { file: "feed", hotspots: [HOME_TAB] },
};

export function ProductPreview() {
  const [stack, setStack] = useState<ScreenKey[]>(["home"]);
  const [dir, setDir] = useState<"fwd" | "back">("fwd");
  const [touched, setTouched] = useState(false);

  const current = stack[stack.length - 1] ?? "home";
  const def = SCREENS[current];

  const go = (to: ScreenKey | "back") => {
    setTouched(true);
    if (to === "back") {
      if (stack.length > 1) {
        setDir("back");
        setStack((s) => s.slice(0, -1));
      }
      return;
    }
    if (to === current) return;
    setDir("fwd");
    setStack((s) => [...s, to]);
  };

  return (
    <div className="relative mx-auto mt-14 w-full max-w-5xl animate-rise-delayed sm:mt-16">
      <div className="flex flex-col items-center gap-8 md:flex-row md:items-center md:justify-center md:gap-14">
        {/* Interactive device */}
        <div className="relative w-[260px] shrink-0 sm:w-[290px]">
          <div
            aria-hidden
            className="absolute -inset-6 -z-10 rounded-[3rem] bg-gradient-to-b from-brand-500/15 to-transparent blur-3xl"
          />
          <div className="rounded-[2.9rem] bg-neutral-900 p-2 shadow-2xl shadow-brand-900/25 ring-1 ring-black/10 dark:ring-white/10">
            <div className="relative overflow-hidden rounded-[2.35rem] bg-neutral-100 dark:bg-neutral-950">
              {/* Sizer keeps the real screenshot aspect ratio */}
              {/* eslint-disable @next/next/no-img-element */}
              <img
                src="/screens/home-light.png"
                alt=""
                aria-hidden="true"
                className="invisible block w-full"
              />
              {/* Active screen image (animated on navigation) */}
              <div
                key={`${current}-${stack.length}`}
                className={`absolute inset-0 ${
                  dir === "fwd" ? "screen-in-fwd" : "screen-in-back"
                }`}
              >
                <img
                  src={`/screens/${def.file}-light.png`}
                  alt={`Tarjiha app — ${current} screen`}
                  className="block h-full w-full object-cover object-top dark:hidden"
                />
                <img
                  src={`/screens/${def.file}-dark.png`}
                  alt=""
                  aria-hidden="true"
                  className="hidden h-full w-full object-cover object-top dark:block"
                />
              </div>
              {/* eslint-enable @next/next/no-img-element */}

              {/* Tap hotspots */}
              {def.hotspots.map((h) => (
                <button
                  key={`${h.to}-${h.label}`}
                  type="button"
                  onClick={() => go(h.to)}
                  aria-label={h.label}
                  className={`absolute z-10 rounded-[14px] outline-none transition hover:bg-brand/10 hover:ring-2 hover:ring-brand/40 focus-visible:ring-2 focus-visible:ring-brand ${
                    !touched && h.to !== "back" && current === "home"
                      ? "ring-2 ring-brand/30"
                      : ""
                  }`}
                  style={{
                    left: `${h.left}%`,
                    top: `${h.top}%`,
                    width: `${h.width}%`,
                    height: `${h.height}%`,
                  }}
                />
              ))}

              {/* One-time hint */}
              {!touched && (
                <div className="pointer-events-none absolute inset-x-0 bottom-[15%] flex justify-center">
                  <span className="rounded-full bg-neutral-900/85 px-3 py-1 text-[10px] font-medium text-white shadow-lg backdrop-blur">
                    Tap a tile to explore →
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Supporting copy + committee context */}
        <div className="w-full max-w-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-gold-700 dark:text-gold-400">
            It&apos;s the real app
          </p>
          <h2 className="mt-2 text-balance text-xl font-bold tracking-tight text-neutral-900 dark:text-white">
            Try it right here.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
            Tap <span className="font-semibold text-brand">Quran</span>,{" "}
            <span className="font-semibold text-brand">Adhkar</span> or{" "}
            <span className="font-semibold text-brand">Qibla</span> to open it,
            and the back arrow to return — exactly like the app on your phone.
          </p>
          <ul className="mt-5 space-y-2.5 text-sm">
            {[
              "Accurate adhan & iqamah for your mosque",
              "Location-aware prayer notifications",
              "Quran, adhkar, qibla & scholar Q&A",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2.5">
                <span className="mt-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                <span className="text-neutral-700 dark:text-neutral-300">
                  {t}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
