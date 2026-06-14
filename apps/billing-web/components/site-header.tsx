"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";
import { CloseIcon, MenuIcon } from "@/components/icons";

const navItems = [
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/mosque-management-system", label: "Why Tarjiha" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-[--background]/85 backdrop-blur-md dark:border-white/10">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-6">
        <Link
          href="/"
          className="flex items-center rounded-lg"
          aria-label="Tarjiha home"
          onClick={() => setOpen(false)}
        >
          <Logo />
        </Link>

        <nav className="hidden gap-7 text-sm md:flex" aria-label="Main">
          {navItems.map((item) => {
            const active = item.href !== "/" && pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`transition-colors ${
                  active
                    ? "font-semibold text-neutral-900 dark:text-white"
                    : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/download"
            className="hidden text-sm font-medium text-neutral-700 transition-colors hover:text-neutral-900 sm:inline-flex dark:text-neutral-300 dark:hover:text-white"
          >
            Get the app
          </Link>
          <Link
            href="/pricing"
            className="hidden rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-brand-900/20 transition-colors hover:bg-brand-600 sm:inline-flex"
          >
            Get started
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-neutral-700 transition-colors hover:bg-neutral-100 md:hidden dark:text-neutral-300 dark:hover:bg-white/10"
          >
            {open ? (
              <CloseIcon className="h-5 w-5" />
            ) : (
              <MenuIcon className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {open && (
        <nav
          aria-label="Mobile"
          className="border-t border-neutral-200/80 bg-[--surface] px-5 py-4 md:hidden dark:border-white/10"
        >
          <ul className="space-y-1">
            {navItems.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-xl px-3 py-2.5 text-base font-medium text-neutral-800 transition-colors hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-white/10"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-neutral-200/80 pt-3 dark:border-white/10">
            <Link
              href="/download"
              onClick={() => setOpen(false)}
              className="tj-btn-secondary"
            >
              Get the app
            </Link>
            <Link
              href="/pricing"
              onClick={() => setOpen(false)}
              className="tj-btn-primary"
            >
              Get started
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
