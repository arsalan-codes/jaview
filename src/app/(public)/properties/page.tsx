import type { Metadata } from "next";

import { FilterSidebar } from "@/components/search/filter-sidebar";
import { MobileFilterDrawer } from "@/components/search/mobile-filter-drawer";
import { Pagination } from "@/components/search/pagination";
import { PropertyCard } from "@/components/property/property-card";
import { EmptyState } from "@/components/ui/empty-state";

import { searchSchema } from "@/validations/property";
import { searchPublicProperties } from "@/services/property.service";
import { listMapMarkers } from "@/services/map.service";
import { PropertyMapBrowser } from "@/components/property/property-map-browser-lazy";
import { toPersianDigits } from "@/lib/format";
import { SORT_OPTIONS, labelOf } from "@/config/catalog";
import { pageMetadata } from "@/lib/metadata";

/**
 * /properties — listing page (spec §8).
 *
 * Server-rendered from the URL query string so every filter
 * combination is shareable (spec §35) and crawlable.
 */

export const metadata: Metadata = pageMetadata({
  path: "/properties",
  title: "آگهی‌های ملک",
  description:
    "جست‌وجوی آگهی‌های فروش، اجاره و رهن ملک با فیلترهای دقیق، نقشهٔ تعاملی و نمایش روی نقشهٔ شهر.",
});

type PropertiesPageProps = {
  searchParams: Promise<Record<string, string | string[]>>;
};

export default async function PropertiesPage({
  searchParams,
}: PropertiesPageProps) {
  const params = await searchParams;
  const record: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    record[key] = Array.isArray(value) ? value[0] ?? "" : value;
  }

  const filters = searchSchema.parse(record);
  const result = await searchPublicProperties(filters);
  const mapMarkers = await listMapMarkers(filters, 100);
  // Changes with every URL update so the filter sidebar
  // remounts and re-reads its initial state from the URL.
  const paramsKey = JSON.stringify(record);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8">
      {/* Page header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="eyebrow mb-2.5">جست‌وجوی ملک</span>
          <h1 className="font-display text-title font-black text-balance text-foreground">
            آگهی‌ها
          </h1>
          <p className="mt-1 text-sm text-muted">
            {toPersianDigits(result.total)} آگهی یافت شد
            {filters.sort ? (
              <span>
                {"؛ "}
                مرتب‌سازی: {labelOf(SORT_OPTIONS, filters.sort)}
              </span>
            ) : null}
          </p>
        </div>
        <MobileFilterDrawer paramsKey={paramsKey} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* Filter sidebar — desktop (spec §8, §25) */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 rounded-card border border-border-soft bg-surface p-4 shadow-card">
            <FilterSidebar key={paramsKey} resultCount={result.total} />
          </div>
        </aside>

        {/* Results */}
        <section aria-label="نتایج جست‌وجو">
          {/* Satellite map of live listings (spec §10) */}
          <div className="mb-4">
            <PropertyMapBrowser markers={mapMarkers} />
          </div>

          {result.items.length === 0 ? (
            <EmptyState
              title="آگهی‌ای با این مشخصات پیدا نشد"
              description="فیلترها را تغییر دهید یا عبارت جست‌وجو را گسترش دهید."
              action={{ href: "/properties", label: "مشاهده همه آگهی‌ها" }}
            />
          ) : (
            <>
              <h2 className="sr-only">فهرست نتایج جست‌وجو</h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {result.items.map((property) => (
                  <PropertyCard key={property.id} property={property} />
                ))}
              </div>
            </>
          )}

          <Pagination
            page={result.page}
            totalPages={result.totalPages}
            baseUrl="/properties"
          />
        </section>
      </div>
    </div>
  );
}
