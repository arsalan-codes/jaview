import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Compass } from "lucide-react";

import { CityPicker } from "@/components/map/city-picker";
import { CityMapExplorer } from "@/components/map/city-map-explorer-lazy";
import { listMapMarkers } from "@/services/map.service";
import {
  getCityBySlug,
  getProvincesWithCities,
  getRegionsTree,
} from "@/services/region.service";
import { searchSchema } from "@/validations/property";

/**
 * /map — "نقشه شهر" (spec §10).
 *
 * Step 1: pick a province + city.
 * Step 2: the satellite map of that city opens with every listed
 * property as a pin; clicking a pin shows the full details panel.
 */

type MapPageProps = {
  searchParams: Promise<{ city?: string }>;
};

export async function generateMetadata({
  searchParams,
}: MapPageProps): Promise<Metadata> {
  const { city } = await searchParams;
  if (!city) {
    return {
      title: "نقشه شهر",
      description:
        "استان و شهر خود را انتخاب کنید و همه املاک ثبت‌شده را روی نقشه ماهواره‌ای با جزئیات ببینید.",
    };
  }
  const cityRow = await getCityBySlug(city);
  return cityRow
    ? {
        title: `نقشه املاک ${cityRow.name}`,
        description: `مشاهده املاک ${cityRow.name} روی نقشه ماهواره‌ای — موقعیت، قیمت و مشخصات هر ملک.`,
      }
    : { title: "نقشه شهر" };
}

export default async function MapPage({ searchParams }: MapPageProps) {
  const { city } = await searchParams;

  /* ------------------------------ Step 1: picker ------------------------- */
  if (!city) {
    const [provinces, { popularCities }] = await Promise.all([
      getProvincesWithCities(),
      getRegionsTree(),
    ]);

    return (
      <div>
        {/* Hero band */}
        <section className="bg-primary-950">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <p className="flex items-center gap-2 text-sm font-bold text-accent-300">
              <Compass className="size-4" aria-hidden="true" />
              نقشه تعاملی املاک
            </p>
            <h1 className="mt-3 font-display text-2xl font-extrabold text-white sm:text-3xl">
              نقشه شهر
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-white/70">
              ابتدا استان و شهر مورد نظر خود را انتخاب کنید؛ سپس نقشه
              ماهواره‌ای همان شهر باز می‌شود و همه‌ی املاک آگهی‌شده را با
              جزئیات دقیق روی نقشه می‌بینید.
            </p>
          </div>
        </section>

        {/* Picker + popular cities */}
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <CityPicker provinces={provinces} popularCities={popularCities} />
        </section>
      </div>
    );
  }

  /* --------------------------- Step 2: city map -------------------------- */
  const cityRow = await getCityBySlug(city);
  if (!cityRow) notFound();

  const filters = searchSchema.parse({ city });
  const markers = await listMapMarkers(filters as never, 200);

  return (
    <CityMapExplorer
      city={{
        name: cityRow.name,
        slug: cityRow.slug,
        provinceName: cityRow.province.name,
      }}
      markers={markers}
    />
  );
}
