import type { Metadata } from "next";
import Link from "next/link";

import { getSessionUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { PropertyCard } from "@/components/property/property-card";
import { SectionHeading } from "@/components/layout/section-heading";
import { EmptyState } from "@/components/ui/empty-state";
import {
  dashboardGroupFor,
  MODEL_STATUS,
  ROLE_LABELS,
  type DashboardGroup,
} from "@/config/dashboard";
import {
  getAgentStats,
  getPublicStats,
  getTopAgentProperties,
} from "@/services/stats.service";
import {
  getFeaturedProperties,
  listUserProperties,
} from "@/services/property.service";
import { listFavorites } from "@/services/favorite.service";
import { listMyConversations } from "@/services/message.service";
import { listUserModels } from "@/services/model.service";
import {
  formatFileSize,
  formatJalaliDate,
  formatNumber,
  getTehranGreeting,
  toPersianDigits,
} from "@/lib/format";
import {
  ArrowLeft,
  Box,
  Clock,
  Eye,
  Heart,
  LayoutGrid,
  List,
  Mail,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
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

type Kpi = { label: string; value: number; icon: typeof Eye; href: string };
type QuickAction = {
  icon: typeof Eye;
  title: string;
  hint: string;
  href: string;
};

/**
 * /dashboard — role-aware user overview (spec §32).
 *
 * Every account type gets its own space: agents/admins manage listings,
 * buyers/sellers get the listing workflow, investors track
 * opportunities, and specialists (architect, civil engineer, surveyor)
 * work with their 3D models.
 */
export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) return null;

  const group: DashboardGroup = dashboardGroupFor(user.role);
  const agentId = user.agentProfileId;

  const [favorites, conversations, ownProperties, agentStats, topProperties, featured, publicStats, models] =
    await Promise.all([
      listFavorites(user),
      listMyConversations(user),
      listUserProperties(user),
      group === "agent" && agentId ? getAgentStats(agentId) : null,
      group === "agent" && agentId ? getTopAgentProperties(agentId, 5) : [],
      group === "investor" ? getFeaturedProperties(4) : [],
      group === "investor" ? getPublicStats() : null,
      group === "specialist" ? listUserModels(user) : [],
    ]);

  const firstName = user.name.split(" ")[0];

  /* ---- KPI cards per role ---- */
  const kpis: Kpi[] =
    group === "agent"
      ? [
          { label: "آگهی‌های من", value: ownProperties.length, icon: List, href: "/dashboard/properties" },
          { label: "بازدید کل", value: agentStats?.views ?? 0, icon: Eye, href: "/dashboard/properties" },
          { label: "علاقه‌مندی‌ها", value: agentStats?.favorites ?? 0, icon: Heart, href: "/dashboard/favorites" },
          { label: "در انتظار تأیید", value: agentStats?.pending ?? 0, icon: Clock, href: "/dashboard/properties" },
        ]
      : group === "seller"
        ? [
            { label: "آگهی‌های من", value: ownProperties.length, icon: List, href: "/dashboard/properties" },
            {
              label: "بازدید کل",
              value: ownProperties.reduce((sum, p) => sum + p.viewCount, 0),
              icon: Eye,
              href: "/dashboard/properties",
            },
            { label: "علاقه‌مندی‌ها", value: favorites.length, icon: Heart, href: "/dashboard/favorites" },
            { label: "پیام‌ها", value: conversations.length, icon: Mail, href: "/dashboard/messages" },
          ]
        : group === "investor"
          ? [
              { label: "علاقه‌مندی‌ها", value: favorites.length, icon: Heart, href: "/dashboard/favorites" },
              { label: "پیام‌ها", value: conversations.length, icon: Mail, href: "/dashboard/messages" },
              { label: "آگهی‌های فعال", value: publicStats?.properties ?? 0, icon: List, href: "/properties" },
              { label: "مشاوران فعال", value: publicStats?.agents ?? 0, icon: LayoutGrid, href: "/agents" },
            ]
          : [
              { label: "مدل‌های من", value: models.length, icon: Box, href: "/dashboard/models" },
              {
                label: "مدل‌های آماده",
                value: models.filter((m) => m.status === "ready").length,
                icon: Box,
                href: "/dashboard/models",
              },
              { label: "پیام‌ها", value: conversations.length, icon: Mail, href: "/dashboard/messages" },
              { label: "علاقه‌مندی‌ها", value: favorites.length, icon: Heart, href: "/dashboard/favorites" },
            ];

  /* ---- Hero copy + actions per role ---- */
  const hero = {
    agent: {
      subtitle:
        ownProperties.length > 0
          ? `امروز ${toPersianDigits(formatNumber(ownProperties.length))} آگهی در داشبورد شماست. وضعیت، بازدیدها و پیام‌ها را از اینجا پیگیری کنید.`
          : "اولین آگهی خود را ثبت کنید و ملک‌تان را در معرض دید هزاران خریدار قرار دهید.",
      actions: [
        { href: "/dashboard/properties/new", label: "ثبت آگهی جدید", icon: Plus, primary: true },
        { href: "/dashboard/properties", label: "مشاهدهٔ آگهی‌ها", icon: ArrowLeft, primary: false },
        ...(user.role === "ADMIN"
          ? [{ href: "/admin", label: "پنل مدیریت", icon: LayoutGrid, primary: false }]
          : []),
      ],
    },
    seller: {
      subtitle:
        ownProperties.length > 0
          ? `آگهی‌های شما ${toPersianDigits(formatNumber(ownProperties.reduce((s, p) => s + p.viewCount, 0)))} بار دیده شده‌اند. ملک بعدی‌تان را هم از همین‌جا جست‌وجو کنید.`
          : "ملک‌تان را بفروشید یا ملک بعدی‌تان را پیدا کنید — از ثبت آگهی تا معامله، همه‌چیز یک‌جا.",
      actions: [
        { href: "/dashboard/properties/new", label: "ثبت آگهی جدید", icon: Plus, primary: true },
        { href: "/properties", label: "جست‌وجوی ملک", icon: Search, primary: false },
      ],
    },
    investor: {
      subtitle:
        "فرصت‌های ملکی را رصد کنید، آگهی‌های ویژه را ذخیره کنید و مستقیم با مشاوران در تماس باشید.",
      actions: [
        { href: "/properties", label: "جست‌وجوی ملک", icon: Search, primary: true },
        { href: "/dashboard/favorites", label: "علاقه‌مندی‌های من", icon: Heart, primary: false },
      ],
    },
    specialist: {
      subtitle:
        "فضای کاری حرفه‌ای شما: مدل‌های GLB/glTF را آپلود کنید، اعتبارسنجی سرور را پیگیری کنید و وضعیت هر مدل را ببینید.",
      actions: [
        { href: "/dashboard/models", label: "فضای کاری مدل‌ها", icon: Box, primary: true },
        { href: "/properties", label: "جست‌وجوی آگهی‌ها", icon: Search, primary: false },
      ],
    },
  }[group];

  /* ---- Quick actions per role ---- */
  const quickActions: QuickAction[] =
    group === "agent"
      ? [
          { icon: Plus, title: "ثبت آگهی جدید", hint: "ویزارد ۸ مرحله‌ای", href: "/dashboard/properties/new" },
          { icon: LayoutGrid, title: "مدیریت آگهی‌ها", hint: "ویرایش، حذف و وضعیت", href: "/dashboard/properties" },
          { icon: Heart, title: "علاقه‌مندی‌ها", hint: "آگهی‌های ذخیره‌شده", href: "/dashboard/favorites" },
        ]
      : group === "seller"
        ? [
            { icon: Plus, title: "ثبت آگهی جدید", hint: "ملک‌تان را به فروش برسانید", href: "/dashboard/properties/new" },
            { icon: Search, title: "جست‌وجوی ملک", hint: "با نقشه و فیلترهای پیشرفته", href: "/properties" },
            { icon: Heart, title: "علاقه‌مندی‌ها", hint: "آگهی‌های ذخیره‌شده", href: "/dashboard/favorites" },
          ]
        : group === "investor"
          ? [
              { icon: Search, title: "جست‌وجوی ملک", hint: "فرصت‌ها را بر اساس شهر و نوع ببینید", href: "/properties" },
              { icon: Heart, title: "علاقه‌مندی‌ها", hint: "فهرست پیگیری شما", href: "/dashboard/favorites" },
              { icon: Mail, title: "پیام‌ها", hint: "گفت‌وگو با مشاوران", href: "/dashboard/messages" },
            ]
          : [
              { icon: Box, title: "فضای کاری مدل‌ها", hint: "آپلود و پیگیری مدل سه‌بعدی", href: "/dashboard/models" },
              { icon: Search, title: "جست‌وجوی آگهی‌ها", hint: "پروژه‌های نیازمند مدل را ببینید", href: "/properties" },
              { icon: Mail, title: "پیام‌ها", hint: "هماهنگی با کارفرمایان", href: "/dashboard/messages" },
            ];

  const tip =
    group === "investor"
      ? "پیش از هر معامله با مشاور آگهی گفت‌وگو کنید؛ تاریخچهٔ پیام‌های شما در داشبورد می‌ماند."
      : group === "specialist"
        ? "مدل‌های سبک‌تر (بودجهٔ مثلث کمتر) سریع‌تر اعتبارسنجی می‌شوند و روی موبایل روان‌ترند."
        : "آگهی‌هایی با تصویر سه‌بعدی، بازدید تا ۲ برابر بیشتری دارند.";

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
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-white/70">{formatJalaliDate(new Date())}</p>
            <span className="rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold text-white">
              {ROLE_LABELS[user.role]}
            </span>
          </div>
          <h1 className="mt-1 text-xl font-extrabold sm:text-2xl">
            {getTehranGreeting()}، {firstName}
          </h1>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-white/80">
            {hero.subtitle}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {hero.actions.map((action) =>
              action.primary ? (
                <Button
                  key={action.href}
                  asChild
                  className="bg-white text-primary-700 hover:bg-white/90"
                >
                  <Link href={action.href}>
                    <action.icon className="size-4" aria-hidden="true" />
                    {action.label}
                  </Link>
                </Button>
              ) : (
                <Button
                  key={action.href}
                  asChild
                  variant="ghost"
                  className="text-white hover:bg-white/10 hover:text-white"
                >
                  <Link href={action.href}>
                    {action.label}
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              ),
            )}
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
        {quickActions.map((action) => (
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
        {/* Main column per role */}
        {group === "specialist" ? (
          <section className="lg:col-span-2">
            <SectionHeading
              title="مدل‌های اخیر شما"
              actionHref="/dashboard/models"
              actionLabel="فضای کاری مدل‌ها"
            />
            <div className="mt-6">
              {models.length === 0 ? (
                <EmptyState
                  title="هنوز مدل سه‌بعدی‌ای آپلود نکرده‌اید"
                  description="از فضای کاری مدل‌ها اولین فایل GLB/glTF خود را آپلود کنید تا پس از اعتبارسنجی سرور اینجا نمایش داده شود."
                  action={{ href: "/dashboard/models", label: "آپلود مدل" }}
                />
              ) : (
                <ol className="space-y-2">
                  {models.slice(0, 5).map((model) => {
                    const status = MODEL_STATUS[model.status] ?? {
                      label: model.status,
                      className: "bg-surface-container-high text-muted",
                    };
                    return (
                      <li key={model.id}>
                        <Link
                          href="/dashboard/models"
                          className="flex items-center gap-3 rounded-card border border-border-soft bg-surface p-3 shadow-card transition-shadow hover:shadow-pop"
                        >
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary-container text-secondary">
                            <Box className="size-4.5" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold text-foreground">
                              {model.name}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-muted">
                              {formatFileSize(model.size)}
                              {" · "}
                              {formatJalaliDate(model.createdAt)}
                              {model._count.properties > 0
                                ? ` · متصل به ${toPersianDigits(formatNumber(model._count.properties))} آگهی`
                                : ""}
                            </span>
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${status.className}`}
                          >
                            {status.label}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </section>
        ) : (
          <section className="lg:col-span-2">
            <SectionHeading
              title={group === "investor" ? "آگهی‌های ویژه" : "آخرین آگهی‌های شما"}
              actionHref={group === "investor" ? "/properties" : "/dashboard/properties"}
              actionLabel="مشاهده همه"
            />
            <div className="mt-6">
              {group !== "investor" && ownProperties.length === 0 ? (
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
                  {(group === "investor" ? featured : ownProperties)
                    .slice(0, 6)
                    .map((property) => (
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
        )}

        {/* Side column */}
        {group === "agent" && topProperties.length > 0 ? (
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
        ) : favorites.length > 0 ? (
          <section>
            <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Heart className="size-4 text-secondary" aria-hidden="true" />
              علاقه‌مندی‌های شما
            </h2>
            <ol className="mt-3 space-y-2">
              {favorites.slice(0, 4).map((property) => (
                <li key={property.id}>
                  <Link
                    href={`/properties/${property.slug}`}
                    className="flex items-center gap-3 rounded-card border border-border-soft bg-surface p-3 shadow-card transition-shadow hover:shadow-pop"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold text-foreground">
                        {property.title}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted">
                        {[property.district, property.city]
                          .filter(Boolean)
                          .join("، ")}
                      </span>
                    </span>
                    <ArrowLeft
                      className="size-4 shrink-0 text-muted"
                      aria-hidden="true"
                    />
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
        {tip}
      </p>
    </div>
  );
}
