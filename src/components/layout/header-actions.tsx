"use client";

import { LogIn, Plus, UserRound } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Avatar } from "@/components/ui/avatar";
import { logout } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/rbac";

/**
 * Right-side actions of the header (spec §5).
 * Guest: ورود + ثبت‌نام + ثبت آگهی.
 * Signed-in: avatar menu with dashboard links.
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
            className="text-white/85 hover:bg-white/10 hover:text-white"
          >
            <Link href="/login">
              <UserRound className="size-4" aria-hidden="true" />
              ورود
            </Link>
          </Button>
        </span>
        <span className="hidden sm:inline-flex">
          <Button asChild variant="ghost" size="sm" className="text-white/85 hover:bg-white/10 hover:text-white">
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
          <Button asChild size="sm" className="bg-accent-600 hover:bg-accent-700">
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
    <DropdownMenu
      trigger={
        <button
          type="button"
          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-white/90 transition-colors hover:bg-white/10"
          aria-label="منوی حساب کاربری"
        >
          <Avatar
            src={user.avatarUrl}
            fallback={user.name.slice(0, 1)}
            className="size-7 text-xs"
          />
          <span className="hidden max-w-28 truncate sm:inline">
            {user.name}
          </span>
        </button>
      }
    >
      <DropdownMenuItem asChild>
        <Link href="/dashboard">داشبورد</Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild>
        <Link href="/dashboard/properties">آگهی‌های من</Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild>
        <Link href="/dashboard/favorites">علاقه‌مندی‌ها</Link>
      </DropdownMenuItem>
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
  );
}
