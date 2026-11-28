import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";

import { ContactAgentCard } from "@/components/property/contact-agent-card";
import { ShareBar } from "@/components/property/share-bar";
import { PropertyGallery } from "@/components/property/property-gallery";
import { MapView } from "@/components/property/map-view-lazy";
import { PropertyModelMap } from "@/components/property/property-model-map-lazy";
import { PropertyCard } from "@/components/property/property-card";
import { SectionHeading } from "@/components/layout/section-heading";
import { Badge } from "@/components/ui/badge";
import {
  formatArea,
  formatJalaliDate,
  formatListingPrice,
  formatListingPriceSummary,
  formatNumber,
  formatPrice,
  tomanToRialString,
} from "@/lib/format";
import {
  labelOf,
  PROPERTY_TYPES,
  TRANSACTION_TYPES,
  transactionBadgeClass,
} from "@/config/catalog";
import { getBaseUrl } from "@/config/site";
import { getPropertyDetail, trackPropertyView } from "@/services/property.service";
import { getSimilarProperties } from "@/services/property.service";
import { getPropertyModel } from "@/services/placement.service";
import { cn } from "@/lib/utils";

/**
 * /properties/[slug] — property detail (spec §10, §11, §28, §60).
 */

type PropertyPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PropertyPageProps): Promise<Metadata> {
  const { slug } = await params;
  const property = await getPropertyDetail(slug).catch(() => null);
  if (!property) {
    return { title: "آگهی پیدا نشد" };
  }

  // Transaction-aware price line for meta/OG — rent and mortgage
  // listings must never surface their placeholder «۰ تومان» (BUG-01).
  const priceSummary = formatListingPriceSummary(property);

  return {
    title: property.title,
    description: `${property.title} — ${labelOf(TRANSACTION_TYPES, property.transactionType)} ${labelOf(PROPERTY_TYPES, property.propertyType)} در ${property.city ?? ""}${property.district ? `، ${property.district}` : ""}. ${formatArea(property.area)}، ${priceSummary}.`,
    openGraph: {
      title: property.title,
      description: `${property.title} — ${priceSummary}`,
      images: property.images[0]
        ? [{ url: property.images[0].url }]
        : undefined,
      type: "website",
      locale: "fa_IR",
    },
    twitter: {
      card: "summary_large_image",
      title: property.title,
      images: property.images[0] ? [property.images[0].url] : undefined,
    },
    alternates: {
      canonical: `${getBaseUrl()}/properties/${property.slug}`,
    },
  };
}

/** Schema.org RealEstateListing structured data. */
function structuredData(property: Awaited<ReturnType<typeof getPropertyDetail>>) {
  // The Offer price follows the transaction type: sale price, monthly
  // rent, or the mortgage deposit. A zero/absent amount yields no Offer
  // at all — a bogus «price: 0» would leak into rich results (BUG-01).
  const offerAmount =
    property.transactionType === "SALE"
      ? property.price
      : property.transactionType === "RENT"
        ? property.rent
        : property.deposit;
  // Application values are stored and displayed in Tomans, while IRR
  // is the ISO currency unit expected by Schema.org. Convert losslessly.
  const offerPriceRials = tomanToRialString(offerAmount);

  return {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: property.title,
    description: property.description ?? undefined,
    url: `${getBaseUrl()}/properties/${property.slug}`,
    datePublished: property.publishedAt ?? undefined,
    category: labelOf(PROPERTY_TYPES, property.propertyType),
    floorSize: {
      "@type": "QuantitativeValue",
      value: property.area,
      unitCode: "MTK",
    },
    offers:
      offerPriceRials !== undefined && BigInt(offerPriceRials) > 0n
        ? {
            "@type": "Offer",
            price: offerPriceRials,
            priceCurrency: "IRR",
            availability:
              property.transactionType === "SALE"
                ? "https://schema.org/ForSale"
                : property.transactionType === "RENT"
                  ? "https://schema.org/ForRent"
                  : "https://schema.org/OfferOnly",
          }
        : undefined,
    address: {
      "@type": "PostalAddress",
      addressLocality: property.city ?? undefined,
      addressRegion: property.province ?? undefined,
      streetAddress: property.address ?? undefined,
    },
    geo:
      property.latitude && property.longitude
        ? {
            "@type": "GeoCoordinates",
            latitude: property.latitude,
            longitude: property.longitude,
          }
        : undefined,
    photo: property.images.map((image) => image.url),
  };
}

export default async function PropertyDetailPage({
  params,
}: PropertyPageProps) {
  const { slug } = await params;

  let property: Awaited<ReturnType<typeof getPropertyDetail>>;
  try {
    property = await getPropertyDetail(slug);
  } catch {
    notFound();
  }

  // Track the view server-side (never blocks render).
  void trackPropertyView(slug);

  // Similar listings: same city/type/price band first, never the listing
  // itself (§4.4). Falls back through wider passes so the grid stays full.
  const similar = await getSimilarProperties(
    {
      id: property.id,
      citySlug: property.citySlug,
      // The DTO widens the enum to string; the value originates from the
      // database column, so narrowing back is safe.
      propertyType: property.propertyType as Parameters<
        typeof getSimilarProperties
      >[0]["propertyType"],
      price: property.price,
      rent: property.rent,
    },
    6,
  );

  // The listing's confirmed 3D placement, if it has one. Only a
  // confirmed placement is ever handed to a visitor — an unconfirmed
  // transform is still being edited — and a failure here must never
  // cost the page its content, so the map simply falls back to 2D.
  const model3d = await getPropertyModel(slug).catch(() => null);

  const isResidential =
    property.propertyType === "APARTMENT" ||
    property.propertyType === "VILLA" ||
    property.propertyType === "HOUSE";

  // Transaction-aware price lines: the sale price, or deposit + rent —
  // a bare «۰ تومان» is never rendered (BUG-01).
  const priceLines = formatListingPrice(property);

  // Bedrooms are a residential attribute — never shown for commercial
  // types (office, shop, land) where the value is meaningless (§4.1).
  const specItems = [
    // Per-meter price only exists for sales — rent/mortgage rows carry
    // a zero placeholder (dto) and must not render «۰ تومان» (BUG-01).
    ...(property.transactionType === "SALE" &&
    Number(property.pricePerMeter) > 0
      ? [
          {
            key: "قیمت هر مترمربع",
            value: formatPrice(property.pricePerMeter),
          },
        ]
      : []),
    ...(isResidential
      ? [{ key: "اتاق خواب", value: formatNumber(property.bedrooms) }]
      : []),
    { key: "سرویس بهداشتی", value: formatNumber(property.bathrooms) },
    { key: "پارکینگ", value: formatNumber(property.parking) },
    property.floor !== null
      ? { key: "طبقه", value: formatNumber(property.floor) }
      : null,
    property.totalFloors !== null
      ? { key: "تعداد طبقات", value: formatNumber(property.totalFloors) }
      : null,
    property.yearBuilt !== null
      ? { key: "سال ساخت", value: formatNumber(property.yearBuilt) }
      : null,
    { key: "متراژ", value: formatArea(property.area) },
    { key: "تاریخ انتشار", value: formatJalaliDate(property.publishedAt) },
    { key: "تعداد بازدید", value: formatNumber(property.viewCount) },
  ].filter(Boolean) as { key: string; value: string }[];

  // Structured flags first; table amenities that merely duplicate them
  // are filtered out so nothing renders twice (§4.3).
  const flagLabels = [
    ...(property.hasElevator ? ["آسانسور"] : []),
    ...(property.hasStorage ? ["انباری"] : []),
    ...(property.hasBalcony ? ["بالکن"] : []),
    ...(property.hasPool ? ["استخر"] : []),
    ...(property.isFurnished ? ["مبله"] : []),
  ];

  const amenityLabels = [
    ...flagLabels,
    ...property.amenities
      .map((a) => a.name)
      .filter((name) => !flagLabels.includes(name)),
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8">
      {/* Breadcrumb */}
      <nav
        aria-label="مسیر ناوبری"
        className="mb-5 flex flex-wrap items-center gap-1 text-xs text-muted"
      >
        <Link href="/" className="inline-block py-1.5 hover:text-secondary">
          صفحه اصلی
        </Link>
        <span aria-hidden="true">/</span>
        <Link href="/properties" className="inline-block py-1.5 hover:text-secondary">
          آگهی‌ها
        </Link>
        {property.city ? (
          <>
            <span aria-hidden="true">/</span>
            <a
              href={`/properties?city=${property.citySlug}`}
              className="hover:text-secondary"
            >
              {property.city}
            </a>
          </>
        ) : null}
        <span aria-hidden="true">/</span>
        <span className="text-foreground" aria-current="page">{property.title}</span>
      </nav>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData(property)),
        }}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Main column */}
        <div className="min-w-0">
          <PropertyGallery images={property.images} title={property.title} />

          {/* Title + price */}
          <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge className={transactionBadgeClass(property.transactionType)}>
                  {labelOf(TRANSACTION_TYPES, property.transactionType)}
                </Badge>
                <Badge variant="secondary">
                  {labelOf(PROPERTY_TYPES, property.propertyType)}
                </Badge>
                {property.featured ? (
                  <Badge className="bg-warning-container text-on-warning-container">ویژه</Badge>
                ) : null}
                {property.isDemo ? (
                  <Badge className="bg-warning-container text-on-warning-container">
                    آگهی نمونه
                  </Badge>
                ) : null}
              </div>
              {property.isDemo ? (
                <p className="mt-2 rounded-input border border-warning-container bg-warning-container/40 px-3 py-2 text-xs leading-6 text-on-warning-container">
                  این آگهی بخشی از دادهٔ نمایشی جاویو است و مربوط به ملک
                  واقعی نیست.
                </p>
              ) : null}
              <h1 className="mt-2 font-display text-title font-black text-balance text-foreground">
                {property.title}
              </h1>
              <p className="mt-1 flex items-center gap-1 text-sm text-muted">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-4"
                  aria-hidden="true"
                >
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                {[property.province, property.city, property.district, property.neighborhood]
                  .filter(Boolean)
                  .join(" - ")}
              </p>
            </div>
            <div className="text-start">
              {priceLines.map((line, index) => (
                <p
                  key={line.label}
                  className={
                    index === 0
                      ? "text-2xl font-extrabold text-primary"
                      : "mt-1 text-sm text-muted"
                  }
                >
                  {line.label === "قیمت"
                    ? line.value
                    : `${line.label}: ${line.value}`}
                </p>
              ))}
            </div>
          </div>

          {/* Share (spec §10 companion) — opens the template dialog with
              the full listing message and messaging channels. */}
          <ShareBar
            listing={property}
            url={`${getBaseUrl()}/properties/${property.slug}`}
            imageUrl={property.images[0]?.url ?? null}
            className="mt-4"
          />

          {/* Specs grid (spec §10) */}
          <div className="mt-4 rounded-card border border-border-soft bg-border-soft shadow-card overflow-hidden">
            <dl className="grid grid-cols-2 gap-px overflow-hidden sm:grid-cols-3">
              {specItems.map((item) => (
                <div
                  key={item.key}
                  className="bg-surface px-4 py-3"
                >
                  <dt className="text-[11px] text-muted">{item.key}</dt>
                  <dd className="mt-0.5 text-sm font-bold text-foreground">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Description (spec §10) */}
          {property.description ? (
            <section className="mt-6">
              <h2 className="mb-2 text-base font-extrabold text-foreground">
                توضیحات
              </h2>
              <p className="whitespace-pre-line text-sm leading-8 text-foreground/90">
                {property.description}
              </p>
            </section>
          ) : null}

          {/* Amenities (spec §10) */}
          {amenityLabels.length > 0 ? (
            <section className="mt-6">
              <h2 className="mb-3 text-base font-extrabold text-foreground">
                امکانات
              </h2>
              <ul className="flex flex-wrap gap-2">
                {amenityLabels.map((amenity) => (
                  <li
                    key={amenity}
                    className="rounded-full border border-border-soft bg-surface px-3 py-1.5 text-xs text-foreground shadow-card"
                  >
                    {amenity}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Extra features */}
          {property.features.length > 0 ? (
            <section className="mt-6">
              <h2 className="mb-3 text-base font-extrabold text-foreground">
                مشخصات بیشتر
              </h2>
              <dl className="grid gap-2 sm:grid-cols-2">
                {property.features.map((feature) => (
                  <div
                    key={feature.key}
                    className="flex items-center justify-between rounded-lg border border-border-soft bg-surface px-3 py-2 text-xs"
                  >
                    <dt className="text-muted">{feature.key}</dt>
                    <dd className="font-bold text-foreground">
                      {feature.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {/* Location (spec §10) */}
          <section className="mt-6">
            <h2 className="mb-3 text-base font-extrabold text-foreground">
              موقعیت
            </h2>
            {property.address ? (
              <p className="mb-3 text-sm text-muted">{property.address}</p>
            ) : null}
            {model3d?.placement ? (
              <PropertyModelMap
                model={{
                  latitude: model3d.latitude,
                  longitude: model3d.longitude,
                  placement: model3d.placement,
                }}
                boundary={property.boundary}
                title={property.title}
                className="h-72 sm:h-96"
              />
            ) : (
              <MapView
                latitude={property.latitude}
                longitude={property.longitude}
                boundary={property.boundary}
                title={property.title}
                className="h-72"
              />
            )}
            <p className="mt-2 text-xs leading-6 text-muted">
              موقعیت و محدودهٔ نمایش‌داده‌شده روی نقشه تقریبی است و آدرس
              دقیق ملک را افشا نمی‌کند.
            </p>
          </section>
        </div>

        {/* Sidebar */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <ContactAgentCard property={property} />
        </aside>
      </div>

      {/* Related properties */}
      <section className="mt-12">
        <SectionHeading
          title="آگهی‌های مشابه"
          actionHref="/properties"
          actionLabel="مشاهده همه"
        />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {similar.map((item) => (
            <PropertyCard key={item.id} property={item} />
          ))}
        </div>
      </section>

      {/* Mobile sticky contact bar (spec §60) */}

      <MobileContactBar property={property} />
    </div>
  );
}

function MobileContactBar({
  property,
}: {
  property: Awaited<ReturnType<typeof getPropertyDetail>>;
}) {
  const agent = property.agent;
  const phoneHref = agent?.phone
    ? `tel:${agent.phone.replace(/\s/g, "")}`
    : null;

  return (
    <div className="sticky bottom-0 z-40 -mx-4 border-t border-border-soft bg-surface/95 p-3 shadow-pop backdrop-blur sm:-mx-6 lg:hidden">
      <div className="mx-auto flex max-w-7xl items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold text-primary">
            {formatListingPriceSummary(property)}
          </p>
          <p className="truncate text-[11px] text-muted">
            {formatArea(property.area)}
            {property.bedrooms ? `، ${formatNumber(property.bedrooms)} خواب` : ""}
          </p>
        </div>
        <ShareBar
          compact
          listing={property}
          url={`${getBaseUrl()}/properties/${property.slug}`}
          imageUrl={property.images[0]?.url ?? null}
        />
        <a
          href={`/dashboard/messages${agent ? `?agent=${agent.id}` : ""}`}
          className={cn(
            "flex h-11 items-center gap-2 rounded-full border border-accent-600 px-4 text-sm font-medium text-secondary",
          )}
        >
          پیام
        </a>
        {phoneHref ? (
          <a
            href={phoneHref}
            className="flex h-11 items-center gap-2 rounded-full bg-primary-700 px-4 text-sm font-medium text-white"
          >
            تماس
          </a>
        ) : (
          <span className="flex h-11 items-center gap-2 rounded-full bg-border-soft px-4 text-sm font-medium text-muted">
            تماس
          </span>
        )}
      </div>
    </div>
  );
}
