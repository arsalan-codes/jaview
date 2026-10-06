import type { Feature } from "geojson";
import type {
  DataDrivenPropertyValueSpecification,
  GeoJSONSource,
  Map as MapLibreMap,
} from "maplibre-gl";

import {
  CUSTOM_BUILDINGS_LAYER_ID,
  CUSTOM_BUILDINGS_OUTLINE_ID,
  CUSTOM_BUILDINGS_SOURCE,
  CUSTOM_BUILDING_COLOR,
  CUSTOM_BUILDING_OUTLINE,
} from "./constants";
import { validateFeatureCollection } from "./geo";
import { resolveBaseHeight, resolveBuildingHeight } from "./height";
import type { HeightConfig, Map3DError } from "./types";

/**
 * Custom application buildings (spec §8).
 *
 * Fully independent from the OSM building layer: a validated GeoJSON
 * collection gets its own source, extrusion layer and outline. Heights
 * may be explicit (`height`/`base`) or derived through the standard
 * fallback chain; per-feature colour overrides are supported.
 */

export type CustomBuildingsResult = {
  /** Features that survived validation, enriched with render properties. */
  features: Feature[];
  invalidCount: number;
  error?: Map3DError;
};

function prepareFeature(
  feature: Feature,
  config: HeightConfig,
): Feature | null {
  const geometry = feature.geometry;
  if (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon") {
    // The custom-building layer is polygon-only by design.
    return null;
  }
  const { height } = resolveBuildingHeight(
    feature.properties as Record<string, unknown> | null,
    config,
  );
  const base = resolveBaseHeight(
    feature.properties as Record<string, unknown> | null,
  );
  const color = (
    feature.properties as Record<string, unknown> | null
  )?.["color"];

  return {
    ...feature,
    properties: {
      ...(feature.properties ?? {}),
      __h: height,
      __b: base,
      ...(typeof color === "string" && color.trim() ? { __color: color } : {}),
    },
  };
}

function extrusionColor(): DataDrivenPropertyValueSpecification<string> {
  return [
    "case",
    ["has", "__color"],
    ["get", "__color"],
    CUSTOM_BUILDING_COLOR,
  ] as DataDrivenPropertyValueSpecification<string>;
}

/** Validate raw GeoJSON and enrich it for rendering (never throws). */
export function prepareCustomBuildings(
  data: unknown,
  config: HeightConfig,
): CustomBuildingsResult {
  const validation = validateFeatureCollection(data);
  const features: Feature[] = [];
  let skipped = 0;

  for (const feature of validation.features) {
    const prepared = prepareFeature(feature, config);
    if (prepared) {
      features.push(prepared);
    } else {
      skipped += 1;
    }
  }

  const invalidCount = validation.invalidCount + skipped;
  return {
    features,
    invalidCount,
    ...(invalidCount > 0
      ? {
          error: {
            code: "invalid-geojson" as const,
            message: `${invalidCount} مورد از ساختمان‌های سفارشی نامعتبر بود و نادیده گرفته شد.`,
          },
        }
      : {}),
  };
}

/** Create the custom-building source + layers (idempotent). */
export function addCustomBuildings(
  map: MapLibreMap,
  data: unknown,
  config: HeightConfig,
): CustomBuildingsResult {
  const result = prepareCustomBuildings(data, config);

  if (!map.getSource(CUSTOM_BUILDINGS_SOURCE)) {
    map.addSource(CUSTOM_BUILDINGS_SOURCE, {
      type: "geojson",
      data: { type: "FeatureCollection", features: result.features },
    });
  }

  if (!map.getLayer(CUSTOM_BUILDINGS_LAYER_ID)) {
    map.addLayer({
      id: CUSTOM_BUILDINGS_LAYER_ID,
      type: "fill-extrusion",
      source: CUSTOM_BUILDINGS_SOURCE,
      paint: {
        "fill-extrusion-color": extrusionColor(),
        "fill-extrusion-height": ["get", "__h"],
        "fill-extrusion-base": ["get", "__b"],
        "fill-extrusion-opacity": 0.88,
      },
    });
  }

  if (!map.getLayer(CUSTOM_BUILDINGS_OUTLINE_ID)) {
    map.addLayer({
      id: CUSTOM_BUILDINGS_OUTLINE_ID,
      type: "line",
      source: CUSTOM_BUILDINGS_SOURCE,
      paint: {
        "line-color": CUSTOM_BUILDING_OUTLINE,
        "line-width": ["interpolate", ["linear"], ["zoom"], 14, 1, 18, 2],
        "line-opacity": 0.85,
      },
    });
  }

  return result;
}

export function setCustomBuildingsData(
  map: MapLibreMap,
  data: unknown,
  config: HeightConfig,
): CustomBuildingsResult {
  const result = prepareCustomBuildings(data, config);
  const source = map.getSource(CUSTOM_BUILDINGS_SOURCE) as
    | GeoJSONSource
    | undefined;
  source?.setData({ type: "FeatureCollection", features: result.features });
  return result;
}

export function setCustomBuildingsVisible(
  map: MapLibreMap,
  visible: boolean,
): void {
  for (const layerId of [
    CUSTOM_BUILDINGS_LAYER_ID,
    CUSTOM_BUILDINGS_OUTLINE_ID,
  ]) {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(
        layerId,
        "visibility",
        visible ? "visible" : "none",
      );
    }
  }
}
