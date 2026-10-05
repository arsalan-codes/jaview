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
} from "lucide-react";

import { dashboardNav } from "@/config/site";
import { Avatar } from "@/components/ui/avatar";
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

/**
 * Dashboard sidebar — desktop (spec §33).
 */
export function DashboardSidebar({ user }: { user: AuthUser }) {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 shrink-0 lg:block">
      <div className="sticky top-20 rounded-card border border-border-soft bg-surface p-3 shadow-card">
        <div className="mb-3 flex items-center gap-3 px-1">
          <Avatar
            src={user.avatarUrl}
            fallback={user.name.slice(0, 1)}
          />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-bold text-foreground">
              {user.name}
            </p>
            <p className="truncate text-[11px] text-muted">
              {user.email}
            </p>
          </div>
        </div>

        <nav aria-label="منوی داشبورد" className="flex flex-col gap-0.5">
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
                  "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-secondary-container text-secondary"
                    : "text-foreground/80 hover:bg-primary-container",
                )}
              >
                <Icon
                  className={cn(
                    "size-4.5",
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
              className="mt-2 flex items-center gap-2.5 rounded-lg border border-border-soft px-3 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-primary-container"
            >
              <Home className="size-4.5 text-primary" aria-hidden="true" />
              پنل مدیریت
            </Link>
          ) : null}
        </nav>

        <DropdownMenuSeparator className="my-3" />

        <DropdownMenu
          trigger={
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-primary-container hover:text-foreground"
            >
              <User className="size-4" aria-hidden="true" />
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

        <div className="mt-1 flex items-center justify-between rounded-lg px-3 py-2 text-sm text-muted">
          <span>ظاهر سامانه</span>
          <ThemeToggle className="flex size-8 items-center justify-center rounded-lg transition-colors hover:bg-primary-container hover:text-foreground" />
        </div>
      </div>
    </aside>
  );
}
