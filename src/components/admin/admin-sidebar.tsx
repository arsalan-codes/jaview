"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Home,
  Users,
  UserCheck,
  List,
  BarChart3,
  Tag,
  Map,
  Mail,
  Settings,
  Activity,
} from "lucide-react";

import { cn } from "@/lib/utils";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  home: Home,
  users: Users,
  agent: UserCheck,
  list: List,
  chart: BarChart3,
  tag: Tag,
  map: Map,
  mail: Mail,
  settings: Settings,
  activity: Activity,
};

/**
 * Admin sidebar (spec §43).
 */
export function AdminSidebar({
  nav,
}: {
  nav: ReadonlyArray<{ href: string; label: string; icon: string }>;
}) {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 shrink-0 lg:block">
      <nav
        aria-label="منوی مدیریت"
        className="sticky top-20 flex flex-col gap-0.5 rounded-card border border-border-soft bg-surface p-3 shadow-card"
      >
        {nav.map((item) => {
          const Icon = ICONS[item.icon] ?? Home;
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-secondary-container text-on-secondary-container"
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
      </nav>
    </aside>
  );
}
