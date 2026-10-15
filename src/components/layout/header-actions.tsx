"use client";

import * as React from "react";
import {
  Heart,
  Home,
  LayoutDashboard,
  List,
  LogIn,
  LogOut,
  Mail,
  Plus,
  UserRound,
} from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Sheet } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { dashboardNav } from "@/config/site";
import { logout } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/rbac";

const ACCOUNT_ICONS = {
  home: Home,
  list: List,
  plus: Plus,
  heart: Heart,
  mail: Mail,
} as const;

const ROLE_LABEL: Record<string, string> = {
  USER: "کاربر",
  AGENT: "مشاور",
  ADMIN: "مدیر",
};

/**
 * Right-side actions of the header (spec §5).
 * Guest: ورود + ثبت‌نام + ثبت آگهی.
 * Signed-in: the account (avatar) button opens the
 * dashboard destinations — dropdown on desktop,
 * app-style sheet on mobile.
 */
export function HeaderActions({ user }: { user: AuthUser | null }) {
  if (!user) {
    return (
      <>
        {/* The responsive hide lives on a plain wrapper span, not on the
            asChild link: Radix Slot concatenates classNames without
            tailwind-merge, so the Button's base `inline-flex` would win
            the cascade over the link's `hidden` and the button would
            never hide — pushing the header 74px past the phone width. */}
        <span className="hidden sm:inline-flex">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-11 rounded-full px-4 text-sm text-white/85 hover:bg-white/10 hover:text-white focus-visible:outline-tertiary!"
          >
            <Link href="/login">
              <UserRound className="size-4" aria-hidden="true" />
              ورود
            </Link>
          </Button>
        </span>
        <span className="hidden sm:inline-flex">
          <Button asChild variant="ghost" size="sm" className="h-11 rounded-full px-4 text-sm text-white/85 hover:bg-white/10 hover:text-white focus-visible:outline-tertiary!">
            <Link href="/register">
              <LogIn className="size-4" aria-hidden="true" />
              ثبت‌نام
            </Link>
          </Button>
        </span>
        {/* ثبت آگهی is hidden below sm (mobile finds it in the drawer);
            the hide lives on a plain wrapper span, not on the asChild
            link — Radix Slot concatenates classNames without
            tailwind-merge, so the Button's base `inline-flex` would win
            the cascade over the link's `hidden`. */}
        <span className="hidden sm:inline-flex">
          <Button asChild size="sm" className="h-11 rounded-full px-5 text-sm bg-accent-600 shadow-md transition-[color,background-color,box-shadow,transform] hover:bg-accent-700 hover:shadow-lg active:scale-[0.97] focus-visible:outline-tertiary!">
            <Link href="/dashboard/properties/new">
              <Plus className="size-4" aria-hidden="true" />
              ثبت آگهی
            </Link>
          </Button>
        </span>
      </>
    );
  }

  return (
    <>
      {/* Desktop — avatar dropdown */}
      <DropdownMenu
        trigger={
          <button
            type="button"
            className="hidden h-11 items-center gap-2 rounded-full px-2.5 text-sm font-medium text-white/85 transition-colors hover:bg-white/10 lg:flex focus-visible:outline-tertiary!"
            aria-label="منوی حساب کاربری"
          >
            <Avatar
              src={user.avatarUrl}
              fallback={user.name.slice(0, 1)}
              className="size-7 text-xs"
            />
            <span className="max-w-28 truncate">{user.name}</span>
          </button>
        }
      >
        {dashboardNav.map((item) => (
          <DropdownMenuItem key={item.href} asChild>
            <Link href={item.href}>{item.label}</Link>
          </DropdownMenuItem>
        ))}
        {user.role === "ADMIN" ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/admin">پنل مدیریت</Link>
            </DropdownMenuItem>
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void logout()}>
          خروج
        </DropdownMenuItem>
      </DropdownMenu>

      {/* Mobile — avatar opens the account sheet */}
      <MobileAccountSheet user={user} />
    </>
  );
}

/**
 * Account sheet (mobile): the dashboard destinations
 * behind the header avatar — the hamburger drawer stays
 * pure site navigation.
 */
function MobileAccountSheet({ user }: { user: AuthUser }) {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex size-11 items-center justify-center rounded-full transition-colors hover:bg-white/10 lg:hidden focus-visible:outline-tertiary!"
        aria-label="منوی حساب کاربری"
      >
        <Avatar
          src={user.avatarUrl}
          fallback={user.name.slice(0, 1)}
          className="size-7 text-xs ring-2 ring-white/25"
        />
      </button>

      <Sheet
        side="left"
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
            aria-label="منوی حساب کاربری"
          >
            {dashboardNav.map((item) => {
              const Icon =
                ACCOUNT_ICONS[item.icon as keyof typeof ACCOUNT_ICONS] ?? Home;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium text-foreground transition-colors hover:bg-primary-container"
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

          <div className="border-t border-border-soft pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                void logout();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium text-danger transition-colors hover:bg-danger-container hover:text-on-danger-container"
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
