"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Box,
  Home,
  List,
  Plus,
  Heart,
  Mail,
  User,
  Settings,
  LayoutDashboard,
  LogOut,
} from "lucide-react";

import { dashboardAccountNav } from "@/config/site";
import { dashboardNavFor, ROLE_LABELS } from "@/config/dashboard";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { logout } from "@/lib/auth-client";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { cn } from "@/lib/utils";
import type { AuthUser } from "@/lib/rbac";

const ICONS = {
  home: Home,
  list: List,
  plus: Plus,
  heart: Heart,
  mail: Mail,
  user: User,
  settings: Settings,
  box: Box,
} as const;

const ACCOUNT_ICONS = {
  user: User,
  settings: Settings,
} as const;

/**
 * Dashboard sidebar — desktop (spec §33).
 */
export function DashboardSidebar({ user }: { user: AuthUser }) {
  const pathname = usePathname();

  return (
    <aside className="hidden w-64 shrink-0 lg:block">
      <div className="sticky top-20 flex max-h-[calc(100vh-6rem)] flex-col overflow-hidden rounded-card border border-border-soft bg-surface shadow-card">
        {/* Account card */}
        <div className="border-b border-border-soft bg-primary-50 p-4 dark:bg-primary-950/40">
          <div className="flex items-center gap-3">
            <Avatar
              src={user.avatarUrl}
              fallback={user.name.slice(0, 1)}
              className="ring-2 ring-surface"
            />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-bold text-foreground">
                {user.name}
              </p>
              <p className="truncate text-[11px] text-muted" dir="ltr">
                {user.email}
              </p>
            </div>
            <Badge variant="secondary" className="shrink-0 text-[10px]">
              {ROLE_LABELS[user.role]}
            </Badge>
          </div>
        </div>

        {/* Primary navigation */}
        <nav
          aria-label="منوی داشبورد"
          className="flex-1 space-y-0.5 overflow-y-auto p-3"
        >
          <p className="mb-1.5 px-2 text-[10px] font-bold tracking-wide text-muted">
            منوی اصلی
          </p>
          {/* Primary navigation — adapts to the account role. */}
          {dashboardNavFor(user.role).map((item) => {
            const Icon = ICONS[item.icon as keyof typeof ICONS] ?? Home;
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium transition-colors",
                  active
                    ? "bg-secondary-container text-on-secondary-container"
                    : "text-foreground/80 hover:bg-primary-container hover:text-foreground",
                )}
              >
                {active ? (
                  <span
                    className="absolute inset-y-1 start-0 w-1 rounded-full bg-secondary"
                    aria-hidden="true"
                  />
                ) : null}
                <Icon
                  className={cn(
                    "size-4.5 shrink-0",
                    active ? "text-secondary" : "text-muted",
                  )}
                  aria-hidden="true"
                />
                {item.label}
              </Link>
            );
          })}

          {user.role === "ADMIN" ? (
            <Link
              href="/admin"
              className="mt-1 flex items-center gap-2.5 rounded-xl border border-border-soft px-3 py-3 text-sm font-medium text-primary transition-colors hover:bg-primary-container"
            >
              <LayoutDashboard className="size-4.5 shrink-0" aria-hidden="true" />
              پنل مدیریت
            </Link>
          ) : null}
        </nav>

        {/* Account + system actions */}
        <div className="border-t border-border-soft p-3">
          <p className="mb-1.5 px-2 text-[10px] font-bold tracking-wide text-muted">
            حساب کاربری
          </p>
          {dashboardAccountNav.map((item) => {
            const Icon =
              ACCOUNT_ICONS[item.icon as keyof typeof ACCOUNT_ICONS] ?? User;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium transition-colors",
                  active
                    ? "bg-secondary-container text-on-secondary-container"
                    : "text-foreground/80 hover:bg-primary-container hover:text-foreground",
                )}
              >
                <Icon
                  className={cn(
                    "size-4.5 shrink-0",
                    active ? "text-secondary" : "text-muted",
                  )}
                  aria-hidden="true"
                />
                {item.label}
              </Link>
            );
          })}

          <div className="my-1 flex items-center justify-between rounded-xl px-3 py-2 text-sm text-muted">
            <span>ظاهر سامانه</span>
            <ThemeToggle
              className="flex size-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-container-high hover:text-foreground"
              aria-label="تغییر ظاهر"
            />
          </div>

          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium text-primary transition-colors hover:bg-primary-container"
          >
            <Home className="size-4.5 shrink-0" aria-hidden="true" />
            بازگشت به سایت
          </Link>

          <button
            type="button"
            onClick={() => void logout()}
            className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium text-danger transition-colors hover:bg-danger-container"
          >
            <LogOut className="size-4.5 shrink-0" aria-hidden="true" />
            خروج از حساب
          </button>
        </div>
      </div>
    </aside>
  );
}
