import type { Metadata } from "next";
import Link from "next/link";

import { getSessionUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { getAdminStats } from "@/services/stats.service";
import { listActivityLogs } from "@/services/admin.service";
import { toPersianDigits, formatNumber, formatJalaliShort } from "@/lib/format";
import {
  TrendChart,
  DonutChart,
} from "@/components/admin/charts";
import { PROPERTY_TYPES, activityActionLabel } from "@/config/catalog";
import { prisma } from "@/lib/prisma";
import {
  Users,
  UserCheck,
  Home,
  Eye,
  MessageSquare,
  Clock,
  CheckCircle2,
  ArrowLeft,
} from "lucide-react";

export const metadata: Metadata = {
  title: "داشبورد مدیریت",
};

/**
 * /admin — admin overview (spec §44).
 */
export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return null;

  const [stats, recentActivity, typeBreakdown, cityBreakdown] =
    await Promise.all([
      getAdminStats(),
      listActivityLogs(user, { page: 1, limit: 6 }),
      prisma.property.groupBy({
        by: ["propertyType"],
        where: { status: "PUBLISHED" },
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
      }),
      prisma.property.groupBy({
        by: ["cityId"],
        where: { status: "PUBLISHED" },
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
        take: 6,
      }),
    ]);

  const cityNames = await prisma.city.findMany({
    where: { id: { in: cityBreakdown.map((c) => c.cityId) } },
    select: { id: true, name: true },
  });

  const kpis = [
    { label: "کاربران", value: stats.totalUsers, icon: Users, href: "/admin/users" },
    { label: "مشاوران", value: stats.totalAgents, icon: UserCheck, href: "/admin/users?role=AGENT" },
    { label: "آگهی‌های فعال", value: stats.publishedProperties, icon: Home, href: "/admin/properties" },
    { label: "در انتظار تأیید", value: stats.pendingProperties, icon: Clock, href: "/admin/properties?status=PENDING" },
    { label: "بازدیدهای کل", value: stats.totalViews, icon: Eye, href: "/admin/properties" },
    { label: "پیام‌ها", value: stats.totalMessages, icon: MessageSquare, href: "/admin/messages" },
  ];

  const trendData = stats.propertiesPerDay
    .slice(-14)
    .map((item) => ({ date: item.date, count: item.count }));

  const typeData = typeBreakdown.map((item) => ({
    name:
      PROPERTY_TYPES.find((option) => option.value === item.propertyType)
        ?.label ?? item.propertyType,
    value: item._count.id,
  }));

  const cityData = cityBreakdown.map((item) => ({
    name: cityNames.find((c) => c.id === item.cityId)?.name ?? "—",
    value: item._count.id,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
          داشبورد مدیریت
        </h1>
        <p className="mt-1 text-sm text-muted">
          خلاصه وضعیت پلتفرم به‌صورت لحظه‌ای
        </p>
      </div>

      {/* KPI cards (spec §44) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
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

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5 shadow-card">
          <h2 className="mb-4 text-sm font-bold text-foreground">
            آگهی‌های ثبت‌شده — ۱۴ روز گذشته
          </h2>
          {trendData.length > 0 ? (
            <TrendChart data={trendData} />
          ) : (
            <p className="flex h-40 items-center justify-center text-sm text-muted">
              هنوز داده‌ای ثبت نشده است.
            </p>
          )}
        </Card>

        <Card className="p-5 shadow-card">
          <h2 className="mb-4 text-sm font-bold text-foreground">
            آگهی‌ها بر اساس نوع ملک
          </h2>
          {typeData.length > 0 ? (
            <DonutChart data={typeData} />
          ) : (
            <p className="flex h-40 items-center justify-center text-sm text-muted">
              هنوز داده‌ای ثبت نشده است.
            </p>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5 shadow-card">
          <h2 className="mb-4 text-sm font-bold text-foreground">
            پرمخاطب‌ترین شهرها
          </h2>
          {cityData.length > 0 ? (
            <DonutChart data={cityData} />
          ) : (
            <p className="flex h-40 items-center justify-center text-sm text-muted">
              هنوز داده‌ای ثبت نشده است.
            </p>
          )}
        </Card>

        <Card className="p-5 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-foreground">
              آخرین فعالیت‌ها
            </h2>
            <Link
              href="/admin/activity"
              className="inline-flex items-center gap-1 text-xs font-medium text-secondary hover:underline"
            >
              مشاهده همه
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          <ul className="space-y-2">
            {recentActivity.items.map((log) => (
              <li
                key={log.id}
                className="flex items-center gap-2.5 rounded-lg border border-border-soft px-3 py-2 text-xs"
              >
                <CheckCircle2
                  className="size-4 shrink-0 text-success"
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-bold text-foreground">
                    {log.actor?.name ?? "سیستم"}
                  </span>{" "}
                  — {activityActionLabel(log.action)}
                </span>
                <span className="shrink-0 text-[10px] text-muted">
                  {formatJalaliShort(log.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
