import {
  BadgeCheck,
  Castle,
  Landmark,
  Layers,
  MessageCircle,
  ShieldCheck,
  Store,
  Briefcase,
  Home,
  Building2,
  KeyRound,
  Sparkles,
  Clock,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import { HeroSearch } from "@/components/search/hero-search";
import { PropertyCard } from "@/components/property/property-card";
import { SectionHeading } from "@/components/layout/section-heading";
import { site } from "@/config/site";
import { getLatestProperties } from "@/services/property.service";
import { getRegionsTree } from "@/services/region.service";

/**
 * Home page (spec §5–§6, §24).
 */

const CATEGORIES = [
  { label: "فروش", href: "/properties?transaction=SALE", icon: Home },
  { label: "اجاره", href: "/properties?transaction=RENT", icon: KeyRound },
  { label: "رهن", href: "/properties?transaction=MORTGAGE", icon: Landmark },
  { label: "زمین", href: "/properties?type=LAND", icon: Layers },
  { label: "ویلا", href: "/properties?type=VILLA", icon: Castle },
  { label: "آپارتمان", href: "/properties?type=APARTMENT", icon: Building2 },
  { label: "دفتر", href: "/properties?type=OFFICE", icon: Briefcase },
  { label: "مغازه", href: "/properties?type=SHOP", icon: Store },
] as const;

const FEATURES = [
  {
    icon: BadgeCheck,
    title: "آگهی‌های معتبر",
    description: "تمام آگهی‌ها توسط تیم ما بررسی و تأیید می‌شوند",
  },
  {
    icon: Clock,
    title: "به‌روز ۲۴ ساعته",
    description: "آگهی‌ها در تمامی مراحل به‌روز و فعال هستند",
  },
  {
    icon: ShieldCheck,
    title: "امنیت معاملات",
    description: "با پشتیبانی کامل در تمام مراحل معامله",
  },
  {
    icon: MessageCircle,
    title: "مشاوران رایگان",
    description: "مشاوره رایگان با مشاوران مجرب املاک",
  },
] as const;

export default async function HomePage() {
  const [{ popularCities }, latestProperties] = await Promise.all([
    getRegionsTree(),
    getLatestProperties(8),
  ]);

  return (
    <div>
      {/* Hero — modern house photo with dark overlay (spec §6) */}
      <section className="relative flex min-h-[480px] items-center justify-center overflow-hidden bg-primary-900">
        <Image
          src="/uploads/seed/scene-01.webp"
          alt="خانه مدرن"
          fill
          priority
          className="object-cover"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-primary-950/70 via-primary-900/55 to-primary-950/80" />
        <div className="relative z-10 mx-auto w-full max-w-5xl px-4 py-16 text-center sm:px-6">
          <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl lg:text-5xl">
            {site.heroTitle}
          </h1>
          <p className="mt-3 text-base text-white/85 sm:text-lg">
            {site.heroSubtitle}
          </p>
          <div className="mt-8">
            <Suspense
              fallback={
                <div className="h-44 rounded-card bg-surface/10" />
              }
            >
              <HeroSearch />
            </Suspense>
          </div>
        </div>
      </section>

      {/* Categories (spec §24) */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {CATEGORIES.map((category) => (
            <Link
              key={category.label}
              href={category.href}
              className="flex flex-col items-center gap-2 rounded-card border border-border-soft bg-surface py-4 shadow-card transition-[color,background-color,border-color,box-shadow,transform] duration-[var(--motion-duration-fast)] hover:-translate-y-0.5 hover:border-accent-500 hover:shadow-pop"
            >
              <span className="flex size-11 items-center justify-center rounded-full bg-secondary-container text-secondary">
                <category.icon className="size-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-medium text-foreground">
                {category.label}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Why us (spec §24) */}
      <section className="bg-surface py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="flex flex-col items-center gap-3 text-center"
              >
                <span className="flex size-14 items-center justify-center rounded-full bg-secondary-container text-secondary">
                  <feature.icon className="size-6" aria-hidden="true" />
                </span>
                <h3 className="text-sm font-bold text-foreground">
                  {feature.title}
                </h3>
                <p className="text-xs leading-6 text-muted">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Latest properties (spec §24) */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <SectionHeading
          title="جدیدترین آگهی‌ها"
          actionHref="/properties"
          actionLabel="مشاهده همه"
        />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {latestProperties.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      </section>

      {/* Popular locations (spec §24) */}
      <section className="bg-surface py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            title="مناطق محبوب"
            actionHref="/properties"
            actionLabel="مشاهده همه"
          />
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {popularCities.map((city) => (
              <Link
                key={city.id}
                href={`/properties?city=${city.slug}`}
              className="group relative flex h-28 items-end overflow-hidden rounded-card bg-primary-container shadow-card transition-[box-shadow,transform] duration-[var(--motion-duration-fast)] hover:-translate-y-0.5 hover:shadow-pop"
              >
                {city.imageUrl ? (
                  <Image
                    src={city.imageUrl}
                    alt={city.name}
                    fill
                    className="object-cover transition-transform group-hover:scale-105"
                    sizes="(min-width: 1024px) 25vw, 50vw"
                    loading="lazy"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-primary-950/80 to-transparent" />
                <div className="relative z-10 flex w-full items-center justify-between p-3">
                  <div>
                    <p className="font-bold text-white">{city.name}</p>
                    <p className="text-[11px] text-white/70">
                      {city.province.name}
                    </p>
                  </div>
                  <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] text-white">
                    {city._count.properties} آگهی
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CTA (spec §24) */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="relative flex min-h-56 flex-col items-center justify-center gap-4 overflow-hidden rounded-card bg-primary-800 px-6 py-10 text-center shadow-card">
          <Sparkles className="size-8 text-accent-400" aria-hidden="true" />
          <h2 className="text-xl font-extrabold text-white sm:text-2xl">
            ملک خود را برای فروش یا اجاره ثبت کنید
          </h2>
          <p className="max-w-xl text-sm text-white/75">
            ثبت آگهی رایگان، نمایش در برابر هزاران خریدار و مشاوره
            تخصصی از تیم ما.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link
              href="/dashboard/properties/new"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-accent-600 px-6 text-sm font-medium text-white transition-colors hover:bg-accent-700"
            >
              ثبت آگهی
            </Link>
            <Link
              href="/agents"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/25 px-6 text-sm font-medium text-white transition-colors hover:bg-white/10"
            >
              مشاهده مشاوران
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
