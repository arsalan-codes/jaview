"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { mainNav, site } from "@/config/site";
import { HeaderActions } from "@/components/layout/header-actions";
import { MobileNav } from "@/components/layout/mobile-nav";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { cn } from "@/lib/utils";
import type { AuthUser } from "@/lib/rbac";

/**
 * Site header — navy bar with logo, main navigation and auth actions (spec §5).
 *
 * On the homepage the bar starts transparent, floating over the hero photo,
 * and turns into the solid navy bar once the page is scrolled (reference
 * pattern). Every other route renders solid immediately.
 */
export function SiteHeader({ user }: { user: AuthUser | null }) {
  const pathname = usePathname();
  const canOverlay = pathname === "/";
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!canOverlay) return;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [canOverlay]);

  const overlay = canOverlay && !scrolled;

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 w-full border-b text-white transition-[background-color,box-shadow,border-color,backdrop-filter] duration-300",
        overlay
          ? "border-white/15 bg-transparent shadow-none backdrop-blur-0"
          : "border-transparent bg-primary-700/95 shadow-header backdrop-blur-md",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        {/* Logo — the full lockup (navy wordmark + teal emblem)
            sits on a white chip so it reads on the navy bar */}
        <Link
          href="/"
          className="flex shrink-0 items-center rounded-lg"
          aria-label={`${site.name} — صفحه اصلی`}
        >
          <span className="rounded-lg bg-white px-2 py-1 shadow-sm">
            <Image
              src="/logo.png"
              alt={site.name}
              width={2103}
              height={748}
              className="h-8 w-auto"
              draggable={false}
            />
          </span>
        </Link>

        {/* Main navigation */}
        <nav
          className="hidden items-center gap-1 lg:flex"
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
                  "rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-white/10 hover:text-white",
                  active
                    ? "bg-white/10 text-white"
                    : "text-white/85",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ms-auto flex items-center gap-1">
          <ThemeToggle className="flex size-9 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/10 hover:text-white" />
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

/** Mobile search trigger shown under the header (mockup mobile view). */
export function MobileSearchBar({
  onSearch,
}: {
  onSearch?: (value: string) => void;
}) {
  return (
    <div className="border-b border-border-soft bg-surface lg:hidden">
      <form
        className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 sm:px-6"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const value = new FormData(form).get("q") as string;
          onSearch?.(value);
        }}
      >
        <label className="sr-only" htmlFor="mobile-q">
          جست‌وجو در بین آگهی‌ها
        </label>
        <input
          id="mobile-q"
          name="q"
          type="search"
          placeholder="جست‌وجو در بین آگهی‌ها..."
          className="h-9 flex-1 rounded-input border border-border-soft bg-surface px-3 text-sm text-foreground transition-[color,border-color,box-shadow] duration-[var(--motion-duration-fast)] placeholder:text-muted/70 hover:border-outline focus-visible:border-secondary focus-visible:outline-2 focus-visible:outline-secondary focus-visible:outline-offset-1"
        />
        <button
          type="submit"
          className="flex size-9 items-center justify-center rounded-input bg-accent-600 text-white"
          aria-label="جست‌وجو"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="size-4"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </button>
      </form>
    </div>
  );
}


