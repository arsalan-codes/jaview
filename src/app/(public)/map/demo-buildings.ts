import type { FeatureCollection } from "geojson";

import { geometryCenter } from "@/lib/map3d/geo";
import type { Map3DQuickPlace } from "@/components/map3d/map3d-explorer";

/**
 * Demo custom buildings (spec §8 example data) — application-owned
 * GeoJSON rendered on top of the OSM layer. Heights/colour/metadata
 * demonstrate every custom-building capability:
 *   - explicit height            (برج نمونه)
 *   - derived from levels        (مجتمع تجاری، بدون height)
 *   - podium + tower via base    (ساختمان اداری، min_height)
 *   - per-feature colour override
 */

export const DEMO_CUSTOM_BUILDINGS: FeatureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: {
        id: "demo-tower",
        name: "برج نمونه پلاس",
        height: 90,
        "building:levels": 30,
        building: "office",
        status: "فعال",
        "addr:street": "خیابان نمونه",
        "addr:housenumber": "۱۲",
        color: "#8b5cf6",
      },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [51.3888, 35.689],
            [51.3892, 35.689],
            [51.3892, 35.6894],
            [51.3888, 35.6894],
            [51.3888, 35.689],
          ],
        ],
      },
    },
    {
      type: "Feature",
      properties: {
        id: "demo-mall",
        name: "مجتمع تجاری نمونه",
        "building:levels": 6,
        building: "retail",
        status: "در حال بهره‌برداری",
        "addr:street": "بلوار نمونه",
      },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [51.3908, 35.6872],
            [51.3912, 35.6872],
            [51.3912, 35.6876],
            [51.39095, 35.6876],
            [51.39095, 35.68745],
            [51.3908, 35.68745],
            [51.3908, 35.6872],
          ],
        ],
      },
    },
    {
      type: "Feature",
      properties: {
        id: "demo-podium",
        name: "ساختمان اداری با پایه",
        height: 45,
        min_height: 12,
        "building:levels": 14,
        building: "commercial",
        status: "پایان‌یافته",
      },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [51.3866, 35.691],
            [51.387, 35.691],
            [51.387, 35.6914],
            [51.3866, 35.6914],
            [51.3866, 35.691],
          ],
        ],
      },
    },
  ],
};

/** Quick-jump entries for the map chrome, derived from the demo data. */
export function quickPlacesFromBuildings(
  collection: FeatureCollection,
): Map3DQuickPlace[] {
  const places: Map3DQuickPlace[] = [];
  for (const feature of collection.features) {
    const id = feature.properties?.id;
    const name = feature.properties?.name;
    const center = feature.geometry ? geometryCenter(feature.geometry) : null;
    if (typeof id !== "string" || typeof name !== "string" || !center) {
      continue;
    }
    const height = Number(feature.properties?.height);
    places.push({
      id,
      name,
      center,
      height: Number.isFinite(height) && height > 0 ? height : null,
    });
  }
  return places;
}
