import type { Metadata } from "next";

import { Map3DExplorer } from "@/components/map3d/map3d-explorer-lazy";
import type { Map3DMarkerInput } from "@/components/map3d/map3d-explorer";
import { getSessionUser } from "@/lib/auth";
import { formatPrice } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";
import { listMapMarkers } from "@/services/map.service";
import { listSavedBuildings } from "@/services/saved-building.service";
import { searchSchema } from "@/validations/property";

import {
  DEMO_CUSTOM_BUILDINGS,
  quickPlacesFromBuildings,
} from "./demo-buildings";

/**
 * /map3d — interactive 3D map (MapLibre GL + OpenFreeMap).
 *
 * OSM buildings extrude progressively from zoom 15; custom application
 * buildings and property markers come from the app data layer. The
 * engine lives in `src/lib/map3d`; this page only composes data + UI.
 */

export const metadata: Metadata = pageMetadata({
  path: "/map3d",
  title: "نقشه سه‌بعدی",
  description:
    "نقشهٔ سه‌بعدی تعاملی املاک؛ ساختمان‌ها را روی نقشه انتخاب کنید و اطلاعات هر ملک را ببینید.",
});

const MAP_CENTER: [number, number] = [51.389, 35.6894];

export default async function Map3DPage() {
  const user = await getSessionUser();

  const filters = searchSchema.parse({ city: "tehran", sort: "newest" });
  const [rows, savedPins] = await Promise.all([
    listMapMarkers(filters as never, 60),
    user ? listSavedBuildings(user) : Promise.resolve([]),
  ]);

  const markers: Map3DMarkerInput[] = rows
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
      price: formatPrice(row.price),
      slug: row.slug,
    }));

  const quickPlaces = quickPlacesFromBuildings(DEMO_CUSTOM_BUILDINGS);

  return (
    <Map3DExplorer
      center={MAP_CENTER}
      zoom={16.4}
      markers={markers}
      customBuildings={DEMO_CUSTOM_BUILDINGS}
      quickPlaces={quickPlaces}
      initialSavedPins={savedPins}
      syncEnabled={Boolean(user)}
    />
  );
}
