import type {
  LayerSpecification,
  Map as MapLibreMap,
  StyleSpecification,
} from "maplibre-gl";

import {
  BUILDINGS_FULL_OPACITY_ZOOM,
  BUILDINGS_LAYER_ID,
  BUILDINGS_MIN_ZOOM,
  BUILDING_COLOR,
  BUILDING_OPACITY,
} from "./constants";
import {
  buildingBaseHeightExpression,
  buildingHeightExpression,
} from "./height";
import type { HeightConfig } from "./types";

/**
 * OSM building renderer (fill-extrusion).
 *
 * The building source/source-layer are *detected* from the loaded style —
 * never hard-coded — so the module keeps working when the style or the
 * provider changes (spec §2).
 */

export type BuildingSourceInfo = {
  source: string;
  sourceLayer: string;
};

/** Find a vector source layer that carries building footprints. */
export function detectBuildingSource(
  style: StyleSpecification,
): BuildingSourceInfo | null {
  const layers = style.layers ?? [];
  const sources = style.sources ?? {};

  for (const layer of layers) {
    const sourceLayer =
      "source-layer" in layer && typeof layer["source-layer"] === "string"
        ? layer["source-layer"]
        : null;
    if (!sourceLayer) continue;
    if (!sourceLayer.toLowerCase().includes("building")) continue;

    const sourceId = "source" in layer ? layer.source : null;
    if (!sourceId) continue;
    const source = sources[sourceId];
    if (source && source.type === "vector") {
      return { source: sourceId, sourceLayer };
    }
  }
  return null;
}

/** Insert position: keep labels (symbol layers) above the extrusions. */
function firstSymbolLayerId(map: MapLibreMap): string | undefined {
  const style = map.getStyle();
  return style.layers?.find((layer) => layer.type === "symbol")?.id;
}

/** The fill-extrusion layer spec (exported for tests / inspection). */
export function buildingsLayerSpec(
  info: BuildingSourceInfo,
  config: HeightConfig,
): LayerSpecification {
  return {
    id: BUILDINGS_LAYER_ID,
    type: "fill-extrusion",
    source: info.source,
    "source-layer": info.sourceLayer,
    minzoom: BUILDINGS_MIN_ZOOM,
    paint: {
      "fill-extrusion-color": BUILDING_COLOR,
      "fill-extrusion-height": buildingHeightExpression(config),
      "fill-extrusion-base": buildingBaseHeightExpression(),
      "fill-extrusion-opacity": [
        "interpolate",
        ["linear"],
        ["zoom"],
        BUILDINGS_MIN_ZOOM,
        0,
        BUILDINGS_FULL_OPACITY_ZOOM,
        BUILDING_OPACITY,
      ],
    },
  } as LayerSpecification;
}

/**
 * Add the extrusion layer for the detected building source.
 * Returns the detection result (or null when the style has no buildings).
 */
export function add3DBuildings(
  map: MapLibreMap,
  style: StyleSpecification,
  config: HeightConfig,
): BuildingSourceInfo | null {
  const info = detectBuildingSource(style);
  if (!info) return null;

  if (map.getLayer(BUILDINGS_LAYER_ID)) map.removeLayer(BUILDINGS_LAYER_ID);

  map.addLayer(buildingsLayerSpec(info, config), firstSymbolLayerId(map));
  map.setLight({
    anchor: "viewport",
    color: "#ffffff",
    intensity: 0.35,
  });
  return info;
}

export function remove3DBuildings(map: MapLibreMap): void {
  if (map.getLayer(BUILDINGS_LAYER_ID)) map.removeLayer(BUILDINGS_LAYER_ID);
}

export function setBuildingsVisible(
  map: MapLibreMap,
  visible: boolean,
): void {
  if (!map.getLayer(BUILDINGS_LAYER_ID)) return;
  map.setLayoutProperty(
    BUILDINGS_LAYER_ID,
    "visibility",
    visible ? "visible" : "none",
  );
}
