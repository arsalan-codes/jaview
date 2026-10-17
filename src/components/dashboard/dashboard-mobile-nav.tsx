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
} from "lucide-react";

import { dashboardNavFor } from "@/config/dashboard";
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

/**
 * Dashboard bottom navigation — mobile (spec §59).
 * Adapts to the account role the same way the desktop sidebar does.
 */
export function DashboardMobileNav({ user }: { user: AuthUser }) {
  const pathname = usePathname();

  const items = dashboardNavFor(user.role);

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border-soft bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      aria-label="منوی داشبورد"
    >
      <div className="mx-auto flex max-w-md items-stretch justify-between px-2">
        {items.map((item) => {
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
                "flex min-w-0 flex-1 flex-col items-center gap-0.5 overflow-hidden px-1 py-2.5 text-[10px] font-medium transition-colors",
                active
                  ? "text-secondary"
                  : "text-muted hover:text-foreground",
              )}
            >
              <Icon className="size-5" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
