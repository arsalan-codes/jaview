"use client";

import { Menu, LogOut, LayoutDashboard, Home } from "lucide-react";
import * as React from "react";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { logout } from "@/lib/auth-client";
import { dashboardAccountNav, site } from "@/config/site";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home as HomeIcon,
  List,
  Plus,
  Heart,
  Mail,
  User,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AuthUser } from "@/lib/rbac";

const ICONS = {
  home: HomeIcon,
  list: List,
  plus: Plus,
  heart: Heart,
  mail: Mail,
  user: User,
  settings: Settings,
} as const;

const ACCOUNT_ICONS = {
  user: User,
  settings: Settings,
} as const;

const ROLE_LABEL: Record<string, string> = {
  USER: "کاربر",
  AGENT: "مشاور",
  ADMIN: "مدیر",
};

/**
 * Dashboard top bar — mobile (spec §59).
 */
export function DashboardHeader({ user }: { user: AuthUser }) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  return (
    <>
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-border-soft bg-surface/95 px-3 backdrop-blur lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setOpen(true)}
          aria-label="باز کردن منوی داشبورد"
        >
          <Menu className="size-5" aria-hidden="true" />
        </Button>
        <span className="text-sm font-extrabold text-primary">
          <Link
            href="/"
            aria-label="بازگشت به صفحهٔ اصلی"
            className="flex min-h-11 items-center rounded-full px-2 transition-opacity hover:opacity-80"
          >
            {site.name}
          </Link>
        </span>
        <div className="ms-auto flex items-center gap-1">
          <ThemeToggle
            className="flex size-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-container-high hover:text-foreground"
            aria-label="تغییر ظاهر"
          />
          <Link
            href="/dashboard/profile"
            aria-label="ویرایش پروفایل"
            className="rounded-full transition-opacity hover:opacity-80"
          >
            <Avatar
              src={user.avatarUrl}
              fallback={user.name.slice(0, 1)}
              className="size-9 text-xs ring-2 ring-border-soft"
            />
          </Link>
        </div>
      </header>

      {/*
       * App-style drawer: the five primary destinations live in
       * the always-visible bottom tab bar, so the drawer holds
       * the account, tools and system actions — no duplicates.
       */}
      <Sheet
        side="right"
        open={open}
        onOpenChange={setOpen}
        trigger={null}
        className="gap-0 p-4"
      >
        <div className="flex h-full flex-col">
          {/* Account card — taps through to the profile */}
          <Link
            href="/dashboard/profile"
            onClick={() => setOpen(false)}
            className="mb-2 flex items-center gap-3 rounded-2xl border border-border-soft bg-primary-50 p-4 transition-colors hover:bg-primary-100 dark:bg-primary-950/40 dark:hover:bg-primary-900/40"
          >
            <Avatar
              src={user.avatarUrl}
              fallback={user.name.slice(0, 1)}
              className="size-12 shrink-0 ring-2 ring-surface"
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
              {ROLE_LABEL[user.role] ?? "کاربر"}
            </Badge>
          </Link>

          <nav
            className="flex-1 space-y-1 overflow-y-auto"
            aria-label="منوی داشبورد"
          >
            <p className="mb-1 px-2 text-[10px] font-bold tracking-wide text-muted">
              ابزارها
            </p>
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium text-primary transition-colors hover:bg-primary-container"
            >
              <Home className="size-4.5" aria-hidden="true" />
              بازگشت به سایت
            </Link>
            {dashboardAccountNav.map((item) => {
              const Icon =
                ACCOUNT_ICONS[item.icon as keyof typeof ACCOUNT_ICONS] ?? User;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium transition-colors",
                    active
                      ? "bg-secondary-container text-on-secondary-container"
                      : "text-foreground hover:bg-primary-container",
                  )}
                >
                  <Icon className="size-4.5" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
            {user.role === "ADMIN" ? (
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className="mt-1 flex items-center gap-2.5 rounded-xl border border-border-soft px-3 py-3 text-sm font-medium text-primary transition-colors hover:bg-primary-container"
              >
                <LayoutDashboard className="size-4.5" aria-hidden="true" />
                پنل مدیریت
              </Link>
            ) : null}
          </nav>

          {/* System actions */}
          <div className="border-t border-border-soft pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="mb-1 flex items-center justify-between rounded-xl px-3 py-3 text-sm text-muted">
              <span>ظاهر سامانه</span>
              <ThemeToggle
                className="flex size-10 items-center justify-center rounded-xl transition-colors hover:bg-primary-container hover:text-foreground"
                aria-label="تغییر ظاهر"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                void logout();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium text-danger transition-colors hover:bg-danger-container"
            >
              <LogOut className="size-4.5" aria-hidden="true" />
              خروج از حساب
            </button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
