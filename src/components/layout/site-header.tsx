import Link from "next/link";

import { mainNav, site } from "@/config/site";
import { HeaderActions } from "@/components/layout/header-actions";
import { MobileNav } from "@/components/layout/mobile-nav";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import type { AuthUser } from "@/lib/rbac";

/**
 * Site header — navy bar with logo, main navigation and
 * auth actions (spec §5).
 */
export function SiteHeader({ user }: { user: AuthUser | null }) {
  return (
    <header className="sticky top-0 z-40 w-full bg-primary-700/95 text-white shadow-header backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        {/* Mobile hamburger */}
        <MobileNav user={user} />

        {/* Logo */}
        <Link
          href="/"
          className="flex items-center gap-2 shrink-0"
          aria-label={`${site.name} — صفحه اصلی`}
        >
          <span className="flex size-9 items-center justify-center rounded-lg bg-white/10">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-5"
              aria-hidden="true"
            >
              <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </span>
          <span className="leading-tight">
            <span className="block text-base font-extrabold">{site.name}</span>
            <span className="hidden text-[11px] text-white/70 sm:block">
              {site.tagline}
            </span>
          </span>
        </Link>

        {/* Main navigation */}
        <nav
          className="hidden items-center gap-1 lg:flex"
          aria-label="منوی اصلی"
        >
          {mainNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ms-auto flex items-center gap-1">
          <ThemeToggle className="flex size-9 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/10 hover:text-white" />
          <NotificationBell user={user} />
          <HeaderActions user={user} />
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
          جستجو در بین آگهی‌ها
        </label>
        <input
          id="mobile-q"
          name="q"
          type="search"
          placeholder="جستجو در بین آگهی‌ها..."
          className="h-9 flex-1 rounded-input border border-border-soft bg-surface px-3 text-sm"
        />
        <button
          type="submit"
          className="flex size-9 items-center justify-center rounded-input bg-accent-600 text-white"
          aria-label="جستجو"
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


