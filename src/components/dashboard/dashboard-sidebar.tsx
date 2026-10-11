"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import {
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

import { dashboardNav } from "@/config/site";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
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
} as const;

const ROLE_LABEL: Record<string, string> = {
  USER: "کاربر",
  AGENT: "مشاور",
  ADMIN: "مدیر",
};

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
            <Badge
              variant="secondary"
              className="shrink-0 text-[10px]"
            >
              {ROLE_LABEL[user.role] ?? "کاربر"}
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
          {dashboardNav.map((item) => {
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
                    ? "bg-secondary-container text-secondary"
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
            <>
              <p className="mb-1.5 mt-4 px-2 text-[10px] font-bold tracking-wide text-muted">
                مدیریت
              </p>
              <Link
                href="/admin"
                className="flex items-center gap-2.5 rounded-xl border border-border-soft px-3 py-3 text-sm font-medium text-primary transition-colors hover:bg-primary-container"
              >
                <LayoutDashboard
                  className="size-4.5 shrink-0"
                  aria-hidden="true"
                />
                پنل مدیریت
              </Link>
            </>
          ) : null}
        </nav>

        {/* Appearance + account actions */}
        <div className="border-t border-border-soft p-3">
          <Link
            href="/"
            className="mb-1 flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium text-primary transition-colors hover:bg-primary-container"
          >
            <Home className="size-4.5 shrink-0" aria-hidden="true" />
            بازگشت به سایت
          </Link>
          <div className="mb-1 flex items-center justify-between rounded-xl px-3 py-2 text-sm text-muted">
            <span>ظاهر سامانه</span>
            <ThemeToggle
              className="flex size-10 items-center justify-center rounded-xl transition-colors hover:bg-primary-container hover:text-foreground"
              aria-label="تغییر ظاهر"
            />
          </div>

          <DropdownMenu
            trigger={
              <button
                type="button"
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium text-muted transition-colors hover:bg-primary-container hover:text-foreground"
              >
                <User className="size-4.5 shrink-0" aria-hidden="true" />
                حساب کاربری
              </button>
            }
          >
            <DropdownMenuItem asChild>
              <Link href="/dashboard/profile">ویرایش پروفایل</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/dashboard/settings">تنظیمات و رمز عبور</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void logout()}>
              خروج
            </DropdownMenuItem>
          </DropdownMenu>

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
