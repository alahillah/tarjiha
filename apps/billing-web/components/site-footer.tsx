import Link from "next/link";
import { Logo } from "@/components/logo";

const groups = [
  {
    title: "Product",
    links: [
      { href: "/features", label: "All features" },
      { href: "/pricing", label: "Pricing" },
      { href: "/download", label: "Download the app" },
      { href: "/portal", label: "Manage billing" },
    ],
  },
  {
    title: "Learn",
    links: [
      {
        href: "/mosque-management-system",
        label: "Mosque management guide",
      },
      { href: "/#faq", label: "FAQ" },
      { href: "/about", label: "About Tarjiha" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
      { href: "/refunds", label: "Refund policy" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-neutral-200/80 bg-[--surface] dark:border-white/10">
      {/* Brand-to-gold hairline echoing the app's accent pairing. */}
      <div
        aria-hidden
        className="h-px w-full bg-gradient-to-r from-transparent via-brand/40 to-transparent"
      />
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-2 sm:px-6 md:grid-cols-4 md:py-14">
        <div className="sm:col-span-2 md:col-span-1">
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
            The mosque management system and masjid app in one — accurate
            prayer &amp; iqamah times, scholar-answered Q&amp;A, and the tools
            committees use to run the mosque.
          </p>
          <p className="mt-4 text-xs text-neutral-500">
            Available for iOS and Android.
          </p>
        </div>
        {groups.map((g) => (
          <div key={g.title}>
            <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">
              {g.title}
            </h4>
            <ul className="mt-4 space-y-3 text-sm">
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="text-neutral-600 transition-colors hover:text-brand dark:text-neutral-400 dark:hover:text-white"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-neutral-200/80 dark:border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-5 py-5 text-xs text-neutral-500 sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} Tarjiha. All rights reserved.</p>
          <p>Built with care for masjids worldwide.</p>
        </div>
      </div>
    </footer>
  );
}
