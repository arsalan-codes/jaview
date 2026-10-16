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
  Clock,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";

import { HeroSearch } from "@/components/search/hero-search";
import { PropertyCard } from "@/components/property/property-card";
import { SectionHeading } from "@/components/layout/section-heading";
import { ComparisonSection } from "@/components/marketing/comparison-section";
import { FinalCta } from "@/components/marketing/final-cta";
import { PlansSection } from "@/components/marketing/plans-section";
import { ServicesSection } from "@/components/marketing/services-section";
import { StatsSection } from "@/components/marketing/stats-section";
import { TrustChips } from "@/components/marketing/trust-chips";
import { site } from "@/config/site";
import { getLatestProperties } from "@/services/property.service";
import { getRegionsTree } from "@/services/region.service";
import { getPublicStats } from "@/services/stats.service";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    title: `${site.name} — ${site.tagline}`,
    description: site.description,
  },
};

/**
 * Home page (spec §5–§6, §24), laid out with the reference site's
 * section rhythm: eyebrow → heavy heading → subtitle → content.
 */

/**
 * Quick-browse tiles. `image` is a licensed photograph fetched by
 * scripts/fetch-photos.mjs — attribution lives beside it in
 * public/uploads/photos/credits.json.
 */
const CATEGORIES = [
  { label: "فروش", href: "/properties?transaction=SALE", icon: Home, image: "/uploads/photos/cat-sale.webp" },
  { label: "اجاره", href: "/properties?transaction=RENT", icon: KeyRound, image: "/uploads/photos/cat-rent.webp" },
  { label: "رهن", href: "/properties?transaction=MORTGAGE", icon: Landmark, image: "/uploads/photos/cat-mortgage.webp" },
  { label: "زمین", href: "/properties?type=LAND", icon: Layers, image: "/uploads/photos/cat-land.webp" },
  { label: "ویلا", href: "/properties?type=VILLA", icon: Castle, image: "/uploads/photos/cat-villa.webp" },
  { label: "آپارتمان", href: "/properties?type=APARTMENT", icon: Building2, image: "/uploads/photos/cat-apartment.webp" },
  { label: "دفتر", href: "/properties?type=OFFICE", icon: Briefcase, image: "/uploads/photos/cat-office.webp" },
  { label: "مغازه", href: "/properties?type=SHOP", icon: Store, image: "/uploads/photos/cat-shop.webp" },
] as const;

const FEATURES = [
  {
    icon: BadgeCheck,
    title: "آگهی‌های بازبینی‌شده",
    description:
      "هر آگهی پیش از انتشار از نظر صحت اطلاعات بررسی می‌شود.",
  },
  {
    icon: Clock,
    title: "به‌روزرسانی پیوسته",
    description:
      "وضعیت هر ملک (فعال، فروخته‌شده یا اجاره‌داده‌شده) به‌طور پیوسته به‌روزرسانی می‌شود.",
  },
  {
    icon: ShieldCheck,
    title: "پشتیبانی معامله",
    description:
      "تیم پشتیبانی از ابتدای آگهی تا پایان معامله پاسخگوی شماست.",
  },
  {
    icon: MessageCircle,
    title: "گفت‌وگوی مستقیم با مشاور",
    description:
      "ارتباط مستقیم با آگهی‌دهنده یا مشاور معرفی‌شده.",
  },
] as const;

/** Split the configured headline so the trailing fragment renders in accent. */
function HeroHeadline() {
  const accent = site.heroTitleAccent;
  const showAccent = accent && site.heroTitle.endsWith(accent);

  if (!showAccent) {
    return <>{site.heroTitle}</>;
  }

  const head = site.heroTitle.slice(0, -accent.length).trim();
  return (
    <>
      <span className="block">{head}</span>{" "}
      <span className="mt-1 block text-accent-600 dark:text-accent-300">
        {accent}
      </span>
    </>
  );
}

export default async function HomePage() {
  const [{ popularCities }, latestProperties, stats] = await Promise.all([
    getRegionsTree(),
    getLatestProperties(8),
    getPublicStats(),
  ]);

  return (
    <div>
      {/* Hero — light, airy portal opener. The photograph becomes a feature
          card so the copy sits on the page surface with first-class
          contrast, and the page reads fresh instead of dark. Pulled up
          (-mt-16) so the wash starts at the viewport edge behind the
          floating glass pill — no empty strip above and no clipped blob
          seam at the reserved header height. */}
      <section className="-mt-16 relative overflow-hidden bg-gradient-to-b from-primary-container/60 via-background to-background">
        {/* soft decorative washes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 start-1/4 h-72 w-72 rounded-full bg-secondary-container/60 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-24 end-0 h-80 w-80 rounded-full bg-primary-container/70 blur-3xl"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-10 pt-26 sm:px-6 sm:pb-14 sm:pt-30 lg:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
            <div className="text-center lg:text-start">
              <span className="eyebrow">
                خرید، فروش و اجارهٔ ملک در سراسر ایران
              </span>

              <h1 className="mt-5 font-display text-3xl font-black leading-tight text-primary-800 dark:text-primary-50 sm:text-4xl lg:text-[2.75rem] lg:leading-[1.25]">
                <HeroHeadline />
              </h1>

              <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-muted sm:text-lg lg:mx-0">
                {site.heroSubtitle}
              </p>

              <TrustChips tone="on-light" className="mt-6" />
            </div>

            <div className="relative h-56 overflow-hidden rounded-card shadow-pop ring-1 ring-border-soft sm:h-72 lg:h-[26rem]">
              <Image
                src="/uploads/photos/hero.webp"
                alt="نمای ساختمان مسکونی مدرن"
                fill
                priority
                className="object-cover"
                sizes="(min-width: 1024px) 50vw, 100vw"
              />
            </div>
          </div>

          <div className="mt-8">
            <Suspense
              fallback={<div className="h-30 rounded-card bg-primary-container/50" />}
            >
              <HeroSearch />
            </Suspense>
          </div>
        </div>
      </section>

      {/* Quick categories (spec §24) */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {CATEGORIES.map((category) => (
            <Link
              key={category.label}
              href={category.href}
              className="group flex flex-col gap-2 rounded-card border border-border-soft bg-surface p-2 shadow-card transition-[background-color,border-color,box-shadow,transform] duration-[var(--motion-duration-fast)] hover:-translate-y-0.5 hover:border-accent-500 hover:shadow-pop"
            >
              <span className="relative block h-16 overflow-hidden rounded-sm bg-primary-container">
                <Image
                  src={category.image}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 12vw, (min-width: 640px) 25vw, 50vw"
                  className="object-cover transition-transform duration-[var(--motion-duration-fast)] group-hover:scale-105"
                  loading="lazy"
                />
                {/* Fresh look: the photo stays visible, the icon sits on a
                    small white badge instead of a dark full-bleed overlay. */}
                <span className="absolute inset-0 grid place-items-center">
                  <span className="grid size-9 place-items-center rounded-full bg-white/90 text-primary-700 shadow-sm backdrop-blur-sm transition-transform duration-[var(--motion-duration-fast)] group-hover:scale-110">
                    <category.icon className="size-4.5" aria-hidden="true" />
                  </span>
                </span>
              </span>
              <span className="pb-1 text-center text-sm font-medium text-foreground">
                {category.label}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Latest properties (spec §24) */}
      <section className="bg-surface py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="در سراسر ایران"
            title="جدیدترین آگهی‌ها"
            subtitle="آخرین آگهی‌های منتشرشده و فعال در سامانه."
            actionHref="/properties"
            actionLabel="مشاهده همه"
          />
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {latestProperties.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        </div>
      </section>

      {/* Live statistics — read from the database on every render */}
      <StatsSection stats={stats} />

      {/* Offline services: construction partnership + architecture */}
      <ServicesSection />

      {/* Comparison against the alternatives */}
      <ComparisonSection />

      {/* Why us (spec §24) */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <SectionHeading
          align="center"
          eyebrow="مزیت‌های سامانه"
          title="هر آنچه برای یک معاملهٔ مطمئن به آن نیاز دارید"
          subtitle="همهٔ ابزارهای لازم، از بازبینی آگهی تا گفت‌وگو با مشاور، در یک سامانه."
        />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="flex flex-col items-center gap-3 rounded-card border border-border-soft bg-surface px-4 py-7 text-center shadow-card"
            >
              <span className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-accent-500 to-accent-700 text-white shadow-accent-glow">
                <feature.icon className="size-6" aria-hidden="true" />
              </span>
              <h3 className="font-display text-sm font-black text-foreground sm:text-base">
                {feature.title}
              </h3>
              <p className="text-xs leading-6 text-muted sm:text-sm">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Popular locations (spec §24) */}
      <section className="bg-surface py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="شهرها و مناطق"
            title="مناطق محبوب"
            subtitle="شهرهای پرطرفدار جاویو."
            actionHref="/properties"
            actionLabel="مشاهده همه"
          />
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {popularCities.map((city) => (
              <Link
                key={city.id}
                href={`/properties?city=${city.slug}`}
                className="group relative flex h-32 items-end overflow-hidden rounded-card bg-primary-container shadow-card transition-[box-shadow,transform] duration-[var(--motion-duration-fast)] hover:-translate-y-0.5 hover:shadow-pop"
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
                <div className="absolute inset-0 bg-gradient-to-t from-primary-950/75 via-primary-950/25 to-transparent" />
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

      {/* Access tiers */}
      <PlansSection />

      {/* Closing CTA */}
      <FinalCta />
    </div>
  );
}
