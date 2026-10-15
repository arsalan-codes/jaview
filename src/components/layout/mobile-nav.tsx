"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { mainNav, site } from "@/config/site";
import type { AuthUser } from "@/lib/rbac";
import { cn } from "@/lib/utils";

/**
 * Mobile navigation — hamburger + slide-over drawer
 * (spec §5, §25, §59).
 *
 * Site navigation only: the signed-in user's dashboard
 * destinations live behind the account (avatar) button in
 * the header, not in this drawer.
 */
export function MobileNav({ user }: { user: AuthUser | null }) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  return (
    <Sheet
      side="left"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          variant="ghost"
          size="iconSm"
          className="size-11 rounded-full text-white/85 hover:bg-white/10 hover:text-white lg:hidden focus-visible:outline-tertiary!"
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
        {mainNav.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)}
              aria-current={active ? "page" : undefined}
              className={cn("rounded-xl px-3 py-2.5 text-center text-sm font-medium text-foreground transition-colors hover:bg-primary-container",
                active && "bg-primary-container text-primary")}>
              {item.label}
            </Link>
          );
        })}

        {/* Guests get the auth actions here — signed-in
            users reach their account via the avatar button. */}
        {!user ? (
          <>
            <div className="my-3 border-t border-border-soft" />
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-2.5 text-center text-sm font-medium text-foreground hover:bg-primary-container"
            >
              ورود
            </Link>
            <Link
              href="/register"
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-2.5 text-center text-sm font-medium text-foreground hover:bg-primary-container"
            >
              ثبت‌نام
            </Link>
            <Link
              href="/dashboard/properties/new"
              onClick={() => setOpen(false)}
              className="mx-2 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-accent-600 px-5 text-sm font-semibold text-white shadow-md transition-[color,background-color,box-shadow,transform] duration-[var(--motion-duration-fast)] hover:bg-accent-700 hover:shadow-lg active:scale-[0.97]"
            >
              ثبت آگهی
            </Link>
          </>
        ) : null}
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
