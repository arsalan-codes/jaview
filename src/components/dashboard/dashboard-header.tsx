"use client";

import { Menu } from "lucide-react";
import * as React from "react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { logout } from "@/lib/auth-client";
import { dashboardNav } from "@/config/site";
import { site } from "@/config/site";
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
          {site.name}
        </span>
        <div className="ms-auto flex items-center gap-1">
          <ThemeToggle className="flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-container-high hover:text-foreground" />
          <Avatar
            src={user.avatarUrl}
            fallback={user.name.slice(0, 1)}
            className="size-8 text-xs"
          />
        </div>
      </header>

      <Sheet
        side="right"
        open={open}
        onOpenChange={setOpen}
        trigger={null}
      >
        <nav
          className="mt-2 flex flex-col gap-1"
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
                  "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium",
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
              className="mt-2 flex items-center gap-2.5 rounded-lg border border-border-soft px-3 py-2.5 text-sm font-medium text-primary"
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
            className="mt-3 rounded-lg px-3 py-2.5 text-right text-sm font-medium text-danger hover:bg-danger-container"
          >
            خروج
          </button>
        </nav>
      </Sheet>
    </>
  );
}
