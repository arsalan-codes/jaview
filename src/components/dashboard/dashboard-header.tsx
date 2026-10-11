"use client";

import { Menu, LogOut, LayoutDashboard } from "lucide-react";
import * as React from "react";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { logout } from "@/lib/auth-client";
import { dashboardNav, site } from "@/config/site";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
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
  home: Home,
  list: List,
  plus: Plus,
  heart: Heart,
  mail: Mail,
  user: User,
  settings: Settings,
} as const;

/**
 * Dashboard top bar — mobile (spec §59).
 */
export function DashboardHeader({ user }: { user: AuthUser }) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  return (
    <>
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border-soft bg-surface/95 px-4 backdrop-blur lg:hidden">
        <Button
          variant="ghost"
          size="iconSm"
          onClick={() => setOpen(true)}
          aria-label="باز کردن منوی داشبورد"
        >
          <Menu className="size-5" aria-hidden="true" />
        </Button>
        <span className="text-sm font-extrabold text-primary">
          <Link
            href="/"
            aria-label="بازگشت به صفحهٔ اصلی"
            className="p-2 transition-opacity hover:opacity-80"
          >
            {site.name}
          </Link>
        </span>
        <div className="ms-auto flex items-center gap-1">
          <ThemeToggle
            className="flex size-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-surface-container-high hover:text-foreground"
            aria-label="تغییر ظاهر"
          />
          <Avatar
            src={user.avatarUrl}
            fallback={user.name.slice(0, 1)}
            className="size-8 text-xs"
          />
        </div>
      </header>

      <Sheet side="right" open={open} onOpenChange={setOpen} trigger={null}>
        <div className="flex h-full flex-col">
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
                {user.role === "ADMIN"
                  ? "مدیر"
                  : user.role === "AGENT"
                    ? "مشاور"
                    : "کاربر"}
              </Badge>
            </div>
          </div>

          <nav
            className="mt-2 flex-1 space-y-1 overflow-y-auto p-3"
            aria-label="منوی داشبورد"
          >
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
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium transition-colors",
                    active
                      ? "bg-secondary-container text-secondary"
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
                className="mt-2 flex items-center gap-2.5 rounded-xl border border-border-soft px-3 py-3 text-sm font-medium text-primary"
              >
                <LayoutDashboard className="size-4.5" aria-hidden="true" />
                پنل مدیریت
              </Link>
            ) : null}
          </nav>

          <div className="border-t border-border-soft p-3">
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="mb-1 flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium text-primary transition-colors hover:bg-primary-container"
            >
              <Home className="size-4.5" aria-hidden="true" />
              بازگشت به سایت
            </Link>
            <div className="mb-1 flex items-center justify-between rounded-xl px-3 py-2 text-sm text-muted">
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
