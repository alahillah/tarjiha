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
      { href: "/mosque-management-system", label: "Mosque management system guide" },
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
    <footer className="border-t border-neutral-200/70 bg-white dark:border-white/10 dark:bg-neutral-950">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 sm:grid-cols-2 md:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-neutral-600 dark:text-neutral-400">
            Tarjiha is the mosque management system and masjid app in one —
            accurate prayer &amp; iqamah times, scholar-answered Q&amp;A, and
            the tools committees use to run the mosque.
          </p>
          <p className="mt-4 text-xs text-neutral-500">
            Available for iOS and Android.
          </p>
        </div>
        {groups.map((g) => (
          <div key={g.title}>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              {g.title}
            </h4>
            <ul className="mt-4 space-y-3 text-sm">
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="text-neutral-700 transition-colors hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-neutral-200/70 dark:border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-6 py-5 text-xs text-neutral-500 sm:flex-row">
          <p>© {new Date().getFullYear()} Tarjiha. All rights reserved.</p>
          <p>Built with care for masjids worldwide.</p>
        </div>
      </div>
    </footer>
  );
}
