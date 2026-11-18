import type { Feature, FeatureCollection, Polygon } from "geojson";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";

import {
  PROPERTY_FOOTPRINT_COLOR,
  PROPERTY_FOOTPRINT_FILL_ID,
  PROPERTY_FOOTPRINT_LINE_ID,
  PROPERTY_FOOTPRINT_OUTLINE,
  PROPERTY_FOOTPRINT_SOURCE,
} from "./constants";
import { isLngLat } from "./geo";
import type { LngLat } from "./types";

/**
 * Property footprint overlay for the 3D map.
 *
 * The listing form already stores a hand-drawn ring; this module renders
 * the exact ring on the MapLibre canvas so a visitor looking at the 3D
 * model can also see where the plot ends. It is independent of the OSM /
 * custom-building layers and survives a street ⇄ satellite switch: the
 * manager keeps the last ring and re-applies it on every `style.load`.
 */

const EMPTY: FeatureCollection = { type: "FeatureCollection", features: [] };

/**
 * Build the closed GeoJSON polygon for a ring. Returns `null` for a ring
 * that cannot be drawn (too few corners, bad coordinate, zero area in
 * practice), so callers can simply clear the layer.
 */
export function buildPropertyFootprintFeature(
  ring: readonly LngLat[] | null | undefined,
): Feature<Polygon> | null {
  if (!Array.isArray(ring) || ring.length < 3) return null;

  const corners: LngLat[] = [];
  for (const point of ring) {
    if (!isLngLat(point)) return null;
    const previous = corners.at(-1);
    if (previous && previous[0] === point[0] && previous[1] === point[1]) {
      continue;
    }
    corners.push([point[0], point[1]]);
  }
  if (corners.length < 3) return null;

  const first = corners[0];
  const last = corners.at(-1)!;
  if (first[0] !== last[0] || first[1] !== last[1]) {
    corners.push([first[0], first[1]]);
  }

  return {
    type: "Feature",
    properties: {},
    geometry: { type: "Polygon", coordinates: [corners] },
  };
}

function firstSymbolLayerId(map: MapLibreMap): string | undefined {
  return map.getStyle()?.layers?.find((layer) => layer.type === "symbol")?.id;
}

/** Add the source/layers once, then keep their data in sync. */
export function applyPropertyFootprint(
  map: MapLibreMap,
  ring: readonly LngLat[] | null | undefined,
): void {
  const feature = buildPropertyFootprintFeature(ring);
  const data: FeatureCollection = feature ? { type: "FeatureCollection", features: [feature] } : EMPTY;

  const source = map.getSource(PROPERTY_FOOTPRINT_SOURCE) as
    | GeoJSONSource
    | undefined;
  if (source) {
    source.setData(data);
    return;
  }
  if (!feature) return;

  map.addSource(PROPERTY_FOOTPRINT_SOURCE, { type: "geojson", data });
  const beforeId = firstSymbolLayerId(map);

  // A shallow extrusion (rather than a flat fill) keeps the plot visible
  // when the camera is pitched and the basemap already has 3D buildings.
  map.addLayer(
    {
      id: PROPERTY_FOOTPRINT_FILL_ID,
      type: "fill-extrusion",
      source: PROPERTY_FOOTPRINT_SOURCE,
      paint: {
        "fill-extrusion-color": PROPERTY_FOOTPRINT_COLOR,
        "fill-extrusion-height": 0.6,
        "fill-extrusion-base": 0,
        "fill-extrusion-opacity": 0.42,
      },
    },
    beforeId,
  );
  map.addLayer(
    {
      id: PROPERTY_FOOTPRINT_LINE_ID,
      type: "line",
      source: PROPERTY_FOOTPRINT_SOURCE,
      paint: {
        "line-color": PROPERTY_FOOTPRINT_OUTLINE,
        "line-width": ["interpolate", ["linear"], ["zoom"], 14, 1.5, 18, 3],
        "line-opacity": 0.95,
      },
    },
    beforeId,
  );
}

export function removePropertyFootprint(map: MapLibreMap): void {
  for (const layerId of [
    PROPERTY_FOOTPRINT_FILL_ID,
    PROPERTY_FOOTPRINT_LINE_ID,
  ]) {
    if (map.getLayer(layerId)) map.removeLayer(layerId);
  }
  if (map.getSource(PROPERTY_FOOTPRINT_SOURCE)) {
    map.removeSource(PROPERTY_FOOTPRINT_SOURCE);
  }
}
