import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Compass } from "lucide-react";

import { CityPicker } from "@/components/map/city-picker";
import { Map3DExplorer } from "@/components/map3d/map3d-explorer-lazy";
import type { Map3DMarkerInput } from "@/components/map3d/map3d-explorer";
import { getSessionUser } from "@/lib/auth";
import { formatListingPriceSummary } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";
import { CITY_COORDINATES } from "../../../../prisma/seed-data";
import { listMapMarkers } from "@/services/map.service";
import { listSavedBuildings } from "@/services/saved-building.service";
import {
  getCityBySlug,
  getProvincesWithCities,
  getRegionsTree,
} from "@/services/region.service";
import { searchSchema } from "@/validations/property";

import {
  DEMO_CUSTOM_BUILDINGS,
  quickPlacesFromBuildings,
} from "./demo-buildings";

/**
 * /map — the merged interactive map (formerly «نقشه شهر» + «نقشه سه‌بعدی»).
 *
 * Step 1: pick a province + city.
 * Step 2: the 3D map of that city opens with every listed property as a
 * marker — satellite imagery stays one toggle away (the provider switch
 * inside the explorer), buildings extrude in 3D and clicking a marker
 * opens the property card.
 */

type MapPageProps = {
  searchParams: Promise<{ city?: string }>;
};

/** [lat, lng] in the seed data; the explorer wants [lng, lat]. */
const TEHRAN_CENTER: [number, number] = [51.389, 35.6892];

export async function generateMetadata({
  searchParams,
}: MapPageProps): Promise<Metadata> {
  const { city } = await searchParams;
  if (!city) {
    return pageMetadata({
      path: "/map",
      title: "نقشه",
      description:
        "استان و شهر خود را انتخاب کنید و املاک ثبت‌شده را روی نقشهٔ تعاملی سه‌بعدی با جزئیات ببینید.",
    });
  }
  const cityRow = await getCityBySlug(city);
  return cityRow
    ? {
        title: `نقشه املاک ${cityRow.name}`,
        description: `مشاهده املاک ${cityRow.name} روی نقشهٔ تعاملی — موقعیت، قیمت و مشخصات هر ملک.`,
      }
    : pageMetadata({
        path: "/map",
        title: "نقشه",
        description:
          "استان و شهر خود را انتخاب کنید و املاک ثبت‌شده را روی نقشهٔ تعاملی سه‌بعدی ببینید.",
      });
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
            <h1 className="mt-3 font-display text-h2 font-extrabold text-balance text-white">
              نقشه املاک
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-white/70">
              ابتدا استان و شهر مورد نظر را انتخاب کنید؛ سپس نقشهٔ سه‌بعدی
              همان شهر باز می‌شود و همهٔ املاک ثبت‌شده را روی آن مشاهده
              می‌کنید.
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

  const user = await getSessionUser();
  const filters = searchSchema.parse({ city });
  const [markerRows, savedPins] = await Promise.all([
    listMapMarkers(filters as never, 200),
    user ? listSavedBuildings(user) : Promise.resolve([]),
  ]);

  const markers: Map3DMarkerInput[] = markerRows
    .filter(
      (row) =>
        typeof row.latitude === "number" &&
        typeof row.longitude === "number",
    )
    .map((row) => ({
      id: row.id,
      longitude: row.longitude as number,
      latitude: row.latitude as number,
      title: row.title,
      price: formatListingPriceSummary({
        transactionType: row.transactionType,
        price: row.price,
        rent: row.rent,
        deposit: row.deposit,
      }),
      slug: row.slug,
    }));

  // The demo custom buildings sit on Tehran coordinates — they are only
  // meaningful for the Tehran view.
  const isTehran = city === "tehran";
  const cityCoords = CITY_COORDINATES[city] ?? [
    TEHRAN_CENTER[1],
    TEHRAN_CENTER[0],
  ];
  const center: [number, number] = [cityCoords[1], cityCoords[0]];

  return (
    <Map3DExplorer
      center={center}
      zoom={13.8}
      markers={markers}
      customBuildings={isTehran ? DEMO_CUSTOM_BUILDINGS : undefined}
      quickPlaces={isTehran ? quickPlacesFromBuildings(DEMO_CUSTOM_BUILDINGS) : []}
      initialSavedPins={savedPins}
      syncEnabled={Boolean(user)}
      title={`نقشه املاک ${cityRow.name}`}
      headerLink={{ href: "/map", label: "تغییر شهر" }}
    />
  );
}
