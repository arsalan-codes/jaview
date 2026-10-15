import type { Metadata } from "next";
import Link from "next/link";

import { getSessionUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { PropertyCard } from "@/components/property/property-card";
import { SectionHeading } from "@/components/layout/section-heading";
import { EmptyState } from "@/components/ui/empty-state";
import { getAgentStats, getTopAgentProperties } from "@/services/stats.service";
import { listUserProperties } from "@/services/property.service";
import {
  formatJalaliDate,
  formatNumber,
  getTehranGreeting,
  toPersianDigits,
} from "@/lib/format";
import {
  Eye,
  Heart,
  List,
  Plus,
  Clock,
  ArrowLeft,
  Sparkles,
  TrendingUp,
  LayoutGrid,
} from "lucide-react";

export const metadata: Metadata = {
  title: "داشبورد",
};

/** Accent palette for the KPI cards (navy identity family). */
const KPI_ACCENTS = [
  { chip: "bg-accent-600/10 text-accent-600", ring: "hover:border-accent-600/30" },
  { chip: "bg-primary-container text-primary", ring: "hover:border-primary/30" },
  { chip: "bg-success/10 text-success", ring: "hover:border-success/30" },
  { chip: "bg-warning/10 text-warning", ring: "hover:border-warning/30" },
] as const;

/**
 * /dashboard — user overview (spec §32).
 */
export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) return null;

  const agentId = user.agentProfileId;
  const [stats, recentProperties, topProperties] = await Promise.all([
    agentId ? getAgentStats(agentId) : null,
    listUserProperties(user),
    agentId ? getTopAgentProperties(agentId, 5) : [],
  ]);

  const firstName = user.name.split(" ")[0];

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
      {/* Greeting hero */}
      <section className="relative overflow-hidden rounded-card bg-gradient-to-l from-primary-700 via-primary-800 to-primary-950 p-6 text-white shadow-card sm:p-8">
        <div
          className="pointer-events-none absolute -end-10 -top-16 size-56 rounded-full bg-accent-600/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-20 start-1/3 size-48 rounded-full bg-accent-400/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative">
          <p className="text-sm text-white/70">
            {formatJalaliDate(new Date())}
          </p>
          <h1 className="mt-1 text-xl font-extrabold sm:text-2xl">
            {getTehranGreeting()}، {firstName}
          </h1>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-white/80">
            {recentProperties.length > 0
              ? `امروز ${toPersianDigits(recentProperties.length)} آگهی در داشبورد شماست. وضعیت، بازدیدها و پیام‌ها را از اینجا پیگیری کنید.`
              : "اولین آگهی خود را ثبت کنید و ملک‌تان را در معرض دید هزاران خریدار قرار دهید."}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild className="bg-white text-primary-700 hover:bg-white/90">
              <Link href="/dashboard/properties/new">
                <Plus className="size-4" aria-hidden="true" />
                ثبت آگهی جدید
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="text-white hover:bg-white/10 hover:text-white"
            >
              <Link href="/dashboard/properties">
                مشاهدهٔ آگهی‌ها
                <ArrowLeft className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* KPI cards (spec §32) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((kpi, index) => {
          const accent = KPI_ACCENTS[index % KPI_ACCENTS.length];
          return (
            <Link
              key={kpi.label}
              href={kpi.href}
              className={`group rounded-card border border-border-soft bg-surface p-4 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-pop ${accent.ring}`}
            >
              <span
                className={`flex size-10 items-center justify-center rounded-xl ${accent.chip}`}
              >
                <kpi.icon className="size-5" aria-hidden="true" />
              </span>
              <p className="mt-3 text-2xl font-extrabold text-foreground">
                {toPersianDigits(formatNumber(kpi.value))}
              </p>
              <p className="mt-0.5 text-xs font-medium text-muted">
                {kpi.label}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Quick actions */}
      <section className="grid gap-3 sm:grid-cols-3">
        {[
          {
            icon: Plus,
            title: "ثبت آگهی جدید",
            hint: "ویزارد ۸ مرحله‌ای",
            href: "/dashboard/properties/new",
          },
          {
            icon: LayoutGrid,
            title: "مدیریت آگهی‌ها",
            hint: "ویرایش، حذف و وضعیت",
            href: "/dashboard/properties",
          },
          {
            icon: Heart,
            title: "علاقه‌مندی‌ها",
            hint: "آگهی‌های ذخیره‌شده",
            href: "/dashboard/favorites",
          },
        ].map((action) => (
          <Link
            key={action.title}
            href={action.href}
            className="group flex items-center gap-3 rounded-card border border-border-soft bg-surface p-4 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-pop"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary-container text-secondary transition-colors group-hover:bg-secondary group-hover:text-on-secondary">
              <action.icon className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold text-foreground">
                {action.title}
              </span>
              <span className="block truncate text-[11px] text-muted">
                {action.hint}
              </span>
            </span>
            <ArrowLeft
              className="ms-auto size-4 shrink-0 text-muted transition-transform transition-colors group-hover:-translate-x-0.5 group-hover:text-secondary"
              aria-hidden="true"
            />
          </Link>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent listings */}
        <section className="lg:col-span-2">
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
              <div className="grid gap-4 sm:grid-cols-2">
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

        {/* Top listings (agents) */}
        {topProperties.length > 0 ? (
          <section>
            <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <TrendingUp className="size-4 text-secondary" aria-hidden="true" />
              پربازدیدترین آگهی‌ها
            </h2>
            <ol className="mt-3 space-y-2">
              {topProperties.map((property, index) => (
                <li key={property.id}>
                  <Link
                    href={`/dashboard/properties/${property.slug}/edit`}
                    className="flex items-center gap-3 rounded-card border border-border-soft bg-surface p-3 shadow-card transition-shadow hover:shadow-pop"
                  >
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                        index === 0
                          ? "bg-accent-600 text-white"
                          : "bg-primary-container text-primary"
                      }`}
                    >
                      {toPersianDigits(index + 1)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold text-foreground">
                        {property.title}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                        <Eye className="size-3" aria-hidden="true" />
                        {toPersianDigits(formatNumber(property.viewCount))} بازدید
                        {" · "}
                        <Heart className="size-3" aria-hidden="true" />
                        {toPersianDigits(property._count.favorites)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>

      {/* Tip */}
      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Sparkles className="size-3.5 text-secondary" aria-hidden="true" />
        آگهی‌هایی با تصویر سه‌بعدی، بازدید تا ۲ برابر بیشتری دارند.
      </p>
    </div>
  );
}
