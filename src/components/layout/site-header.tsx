"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

import { mainNav, site } from "@/config/site";
import { HeaderActions } from "@/components/layout/header-actions";
import { MobileNav } from "@/components/layout/mobile-nav";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { cn } from "@/lib/utils";
import type { AuthUser } from "@/lib/rbac";

/**
 * Site header — solid navy bar with logo, main navigation and auth
 * actions (spec §5). Always solid: the homepage hero is a light
 * surface now, so the floating-transparent variant is gone and the
 * white-on-navy nav stays legible everywhere.
 */
export function SiteHeader({ user }: { user: AuthUser | null }) {
  const pathname = usePathname();

  return (
    <header className="fixed inset-x-0 top-0 z-40 w-full px-3 pt-2 text-white sm:px-4">
      {/* Skip link — skips the header for keyboard users (WCAG 2.4.1). */}
      <a
        href="#main"
        className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:left-1/2 focus-visible:top-3 focus-visible:z-[70] focus-visible:-translate-x-1/2 focus-visible:rounded-full focus-visible:bg-accent-600 focus-visible:px-4 focus-visible:py-2 focus-visible:text-sm focus-visible:font-bold focus-visible:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        پرش به محتوای اصلی
      </a>
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-1.5 rounded-full bg-primary-700/95 ps-2 pe-2 shadow-lg ring-1 ring-white/10 backdrop-blur-md sm:gap-2 sm:ps-3">
        {/* Logo — the reversed (white) calligraphic wordmark sits
            directly on the navy bar: the bar itself is the brand
            container (M3 app-bar logo guidance), so no chip is needed
            for legibility. The link fills the bar height → ≥44px tap. */}
        <Link
          href="/"
          className="flex h-full shrink-0 items-center rounded-full px-1 transition-opacity duration-150 hover:opacity-80 focus-visible:outline-tertiary!"
          aria-label={`${site.name} — صفحه اصلی`}
        >
          <Image
            src="/logo-white.png"
            alt={site.name}
            width={3513}
            height={1115}
            priority
            sizes="(max-width: 639px) 101px, 114px"
            className="h-8 w-auto sm:h-9"
            draggable={false}
          />
        </Link>

        {/* Main navigation */}
        <nav
          className="hidden items-center gap-0.5 lg:flex"
          aria-label="منوی اصلی"
        >
          {mainNav.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-10 items-center rounded-full px-4 text-sm font-medium transition-colors hover:bg-white/10 hover:text-white",
                  active
                    ? "bg-white/15 text-white"
                    : "text-white/85",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ms-auto flex items-center gap-1">
          <ThemeToggle className="flex size-11 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-tertiary!" />
          <NotificationBell user={user} />
          <HeaderActions user={user} />
          {/* Mobile hamburger — sits where «ثبت آگهی» used to, at the
              trailing edge (mobile has no room for both); hidden on
              desktop where the full nav renders. */}
          <MobileNav user={user} />
        </div>
      </div>
    </header>
  );
}
