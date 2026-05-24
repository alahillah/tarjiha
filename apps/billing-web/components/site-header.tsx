import Link from "next/link";
import { Logo } from "@/components/logo";

const navItems = [
  { href: "/#features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200/70 bg-white/80 backdrop-blur-md dark:border-white/10 dark:bg-neutral-950/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="flex items-center" aria-label="Tarjiha home">
          <Logo />
        </Link>
        <nav className="hidden gap-8 text-sm md:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-neutral-600 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="https://app.tarjiha.com"
            className="hidden rounded-full px-3 py-1.5 text-sm text-neutral-700 transition-colors hover:text-neutral-900 sm:inline-flex dark:text-neutral-300 dark:hover:text-white"
          >
            Sign in
          </Link>
          <Link
            href="/pricing"
            className="inline-flex items-center rounded-full bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
