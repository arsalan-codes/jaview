"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Avatar } from "@/components/ui/avatar";
import { mainNav, site } from "@/config/site";
import { dashboardNav } from "@/config/site";
import { logout } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/rbac";

/**
 * Mobile navigation — hamburger + slide-over drawer
 * (spec §5, §25, §59).
 */
export function MobileNav({ user }: { user: AuthUser | null }) {
  const [open, setOpen] = React.useState(false);

  return (
    <Sheet
      side="right"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          variant="ghost"
          size="iconSm"
          className="size-10 text-white hover:bg-white/10 lg:hidden"
          aria-label="باز کردن منو"
        >
          {open ? (
            <X className="size-5" aria-hidden="true" />
          ) : (
            <Menu className="size-5" aria-hidden="true" />
          )}
        </Button>
      }
    >
      <nav className="mt-2 flex flex-col gap-1" aria-label="منوی موبایل">
        {mainNav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-primary-container"
          >
            {item.label}
          </Link>
        ))}

        <div className="my-3 border-t border-border-soft" />

        {user ? (
          <>
            <div className="mb-2 flex items-center gap-3 px-1">
              <Avatar
                src={user.avatarUrl}
                fallback={user.name.slice(0, 1)}
              />
              <div className="leading-tight">
                <p className="text-sm font-bold">{user.name}</p>
                <p className="text-xs text-muted">{user.email}</p>
              </div>
            </div>
            {dashboardNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-primary-container"
              >
                {item.label}
              </Link>
            ))}
            {user.role === "ADMIN" ? (
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-primary-container"
              >
                پنل مدیریت
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                void logout();
              }}
              className="rounded-lg px-3 py-2.5 text-right text-sm font-medium text-danger hover:bg-danger-container"
            >
              خروج
            </button>
          </>
        ) : (
          <>
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-primary-container"
            >
              ورود
            </Link>
            <Link
              href="/register"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-primary-container"
            >
              ثبت‌نام
            </Link>
            <Link
              href="/dashboard/properties/new"
              onClick={() => setOpen(false)}
              className="m-2 inline-flex items-center justify-center gap-2 rounded-lg bg-accent-600 px-3 py-2.5 text-sm font-medium text-white"
            >
              ثبت آگهی
            </Link>
          </>
        )}
      </nav>
    </Sheet>
  );
}

export function MobileBrand() {
  return (
    <div className="flex items-center justify-center gap-2 lg:hidden">
      <span className="text-sm font-extrabold text-primary">
        {site.name}
      </span>
    </div>
  );
}
