import type { Metadata } from "next";
import Link from "next/link";

import { getSessionUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { ColumnChart, TrendChart } from "@/components/admin/charts";
import { getAdminStats } from "@/services/stats.service";
import { prisma } from "@/lib/prisma";
import { toPersianDigits } from "@/lib/format";

export const metadata: Metadata = {
  title: "گزارش‌ها",
};

/**
 * /admin/reports — charts and trends (spec §44).
 */
export default async function AdminReportsPage() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return null;

  const [stats, transactionBreakdown, topProperties] = await Promise.all([
    getAdminStats(),
    prisma.property.groupBy({
      by: ["transactionType"],
      where: { status: "PUBLISHED" },
      _count: { id: true },
    }),
    prisma.property.findMany({
      where: { status: "PUBLISHED" },
      select: {
        id: true,
        slug: true,
        title: true,
        viewCount: true,
        city: { select: { name: true } },
      },
      orderBy: { viewCount: "desc" },
      take: 8,
    }),
  ]);

  const transactionData = transactionBreakdown.map((item) => ({
    name:
      item.transactionType === "SALE"
        ? "فروش"
        : item.transactionType === "RENT"
          ? "اجاره"
          : "رهن",
    value: item._count.id,
  }));

  const viewsByDay = stats.propertiesPerDay.slice(-14).map((item) => ({
    date: item.date,
    count: item.count,
  }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
          گزارش‌ها و آمار
        </h1>
        <p className="mt-1 text-sm text-muted">
          روندها و نمودارهای عملکرد پلتفرم
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5 shadow-card">
          <h2 className="mb-4 text-sm font-bold text-foreground">
            روند ثبت آگهی — ۱۴ روز گذشته
          </h2>
          {viewsByDay.length > 0 ? (
            <TrendChart data={viewsByDay} color="#12314f" />
          ) : (
            <p className="flex h-40 items-center justify-center text-sm text-muted">
              هنوز داده‌ای ثبت نشده است.
            </p>
          )}
        </Card>

        <Card className="p-5 shadow-card">
          <h2 className="mb-4 text-sm font-bold text-foreground">
            توزیع آگهی‌ها بر اساس نوع معامله
          </h2>
          {transactionData.length > 0 ? (
            <ColumnChart data={transactionData} labelKey="name" />
          ) : (
            <p className="flex h-40 items-center justify-center text-sm text-muted">
              هنوز داده‌ای ثبت نشده است.
            </p>
          )}
        </Card>
      </div>

      <Card className="p-5 shadow-card">
        <h2 className="mb-3 text-sm font-bold text-foreground">
          پربازدیدترین آگهی‌ها
        </h2>
        <div className="space-y-2">
          {topProperties.map((property, index) => (
            <div
              key={property.id}
              className="flex items-center gap-3 rounded-lg border border-border-soft px-3 py-2"
            >
              <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-secondary-container text-[11px] font-extrabold text-secondary">
                {toPersianDigits(index + 1)}
              </span>
              <Link
                href={`/properties/${property.slug}`}
                target="_blank"
                className="min-w-0 flex-1 truncate text-sm font-medium text-secondary hover:underline"
              >
                {property.title}
              </Link>
              <span className="shrink-0 text-xs text-muted">
                {property.city?.name ?? "—"}
              </span>
              <span className="shrink-0 text-xs font-bold text-foreground">
                {toPersianDigits(property.viewCount)} بازدید
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
