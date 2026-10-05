import type { Metadata } from "next";
import Link from "next/link";

import { getSessionUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PropertyCard } from "@/components/property/property-card";
import { SectionHeading } from "@/components/layout/section-heading";
import { EmptyState } from "@/components/ui/empty-state";
import { getAgentStats } from "@/services/stats.service";
import { listUserProperties } from "@/services/property.service";
import { toPersianDigits, formatNumber } from "@/lib/format";
import {
  Eye,
  Heart,
  List,
  Plus,
  Clock,
  TrendingUp,
} from "lucide-react";

export const metadata: Metadata = {
  title: "داشبورد",
};

/**
 * /dashboard — user overview (spec §32).
 */
export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) return null;

  const agentId = user.agentProfileId;
  const [stats, recentProperties] = await Promise.all([
    agentId ? getAgentStats(agentId) : null,
    listUserProperties(user),
  ]);

  const kpis = [
    {
      label: "آگهی‌های من",
      value: recentProperties.length,
      icon: List,
      href: "/dashboard/properties",
    },
    {
      label: "بازدید کل",
      value: stats?.views ?? 0,
      icon: Eye,
      href: "/dashboard/properties",
    },
    {
      label: "علاقه‌مندی‌ها",
      value: stats?.favorites ?? 0,
      icon: Heart,
      href: "/dashboard/favorites",
    },
    {
      label: "در انتظار تأیید",
      value: stats?.pending ?? 0,
      icon: Clock,
      href: "/dashboard/properties",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
            سلام، {user.name.split(" ")[0]} 👋
          </h1>
          <p className="mt-1 text-sm text-muted">
            این خلاصه فعالیت‌های املاکی شماست.
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/properties/new">
            <Plus className="size-4" aria-hidden="true" />
            ثبت آگهی جدید
          </Link>
        </Button>
      </div>

      {/* KPI cards (spec §32) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            href={kpi.href}
            className="group rounded-card border border-border-soft bg-surface p-4 shadow-card transition-shadow hover:shadow-pop"
          >
            <span className="flex size-10 items-center justify-center rounded-lg bg-secondary-container text-secondary transition-colors group-hover:bg-secondary-container">
              <kpi.icon className="size-5" aria-hidden="true" />
            </span>
            <p className="mt-3 text-2xl font-extrabold text-foreground">
              {toPersianDigits(formatNumber(kpi.value))}
            </p>
            <p className="mt-0.5 text-xs text-muted">{kpi.label}</p>
          </Link>
        ))}
      </div>

      {/* Quick actions */}
      <Card className="p-4 shadow-card">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
          <TrendingUp className="size-4 text-secondary" aria-hidden="true" />
          دسترسی سریع
        </h2>
        <div className="grid gap-2 sm:grid-cols-3">
          <Button asChild variant="secondary" size="sm">
            <Link href="/dashboard/properties/new">ثبت آگهی جدید</Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href="/dashboard/favorites">علاقه‌مندی‌ها</Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href="/dashboard/profile">ویرایش پروفایل</Link>
          </Button>
        </div>
      </Card>

      {/* Recent listings */}
      <section>
        <SectionHeading
          title="آخرین آگهی‌های شما"
          actionHref="/dashboard/properties"
          actionLabel="مشاهده همه"
        />
        <div className="mt-6">
          {recentProperties.length === 0 ? (
            <EmptyState
              title="هنوز آگهی‌ای ثبت نکرده‌اید"
              description="اولین آگهی خود را ثبت کنید و در دسترس خریداران قرار دهید."
              action={{
                href: "/dashboard/properties/new",
                label: "ثبت آگهی جدید",
              }}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recentProperties.slice(0, 6).map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  showFavorite={false}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
