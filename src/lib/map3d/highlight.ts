import type {
  Feature,
  FeatureCollection,
  Geometry,
  Polygon,
  Position,
} from "geojson";
import type {
  GeoJSONSource,
  Map as MapLibreMap,
} from "maplibre-gl";

import {
  HIGHLIGHT_EXTRUSION_ID,
  HIGHLIGHT_HOVER_ID,
  HIGHLIGHT_LINE_ID,
  HIGHLIGHT_POINT_ID,
  HIGHLIGHT_SOURCE,
  HOVER_COLOR,
  SELECTED_COLOR,
} from "./constants";
import type { BuildingInfo, LngLat } from "./types";

/**
 * Selection / hover highlight renderer.
 *
 * The highlight is a dedicated GeoJSON source holding at most two
 * features (one per slot). This works uniformly for OSM buildings and
 * custom GeoJSON buildings and never mutates the base layers.
 *
 * When the queried geometry is unavailable, a small extruded box is
 * synthesised around the building center so the state stays visible.
 */

export type HighlightSlot = "selected" | "hover";

const SLOT_PROP = "__slot";

function ringAround(center: LngLat, half: number): Position[] {
  const [lng, lat] = center;
  return [
    [lng - half, lat - half],
    [lng + half, lat - half],
    [lng + half, lat + half],
    [lng - half, lat + half],
    [lng - half, lat - half],
  ];
}

function fallbackPolygon(center: LngLat): Polygon {
  // ~18m box — small enough to sit inside typical footprints.
  return { type: "Polygon", coordinates: [ringAround(center, 0.00008)] };
}

function isPolygonGeometry(geometry: Geometry): boolean {
  return geometry.type === "Polygon" || geometry.type === "MultiPolygon";
}

/** Build the highlight feature for a building (geometry or fallback box). */
export function buildHighlightFeature(info: BuildingInfo): Feature {
  const geometry: Geometry =
    info.geometry && isPolygonGeometry(info.geometry)
      ? info.geometry
      : fallbackPolygon(info.center);

  return {
    type: "Feature",
    geometry,
    properties: {
      [SLOT_PROP]: "selected",
      __h: info.height,
      __b: info.base,
      __fallback: info.geometry ? 0 : 1,
    },
  };
}

export class HighlightController {
  private slots: Record<HighlightSlot, Feature | null> = {
    selected: null,
    hover: null,
  };

  constructor(private readonly map: MapLibreMap) {}

  /** Idempotent — safe to call on every style load. */
  ensureLayers(): void {
    const map = this.map;
    if (!map.getSource(HIGHLIGHT_SOURCE)) {
      map.addSource(HIGHLIGHT_SOURCE, {
        type: "geojson",
        data: this.collection(),
      });
    }

    // Two separate extrusion layers (one per slot) with CONSTANT opacity:
    // MapLibre silently drops a fill-extrusion layer whose opacity uses a
    // data-driven expression, so slot selection lives in the layer filter
    // and the colour/opacity stay per-layer constants.
    if (!map.getLayer(HIGHLIGHT_EXTRUSION_ID)) {
      map.addLayer({
        id: HIGHLIGHT_EXTRUSION_ID,
        type: "fill-extrusion",
        source: HIGHLIGHT_SOURCE,
        filter: ["==", ["get", SLOT_PROP], "selected"],
        paint: {
          "fill-extrusion-color": SELECTED_COLOR,
          "fill-extrusion-height": ["get", "__h"],
          "fill-extrusion-base": ["get", "__b"],
          "fill-extrusion-opacity": 0.92,
        },
      });
    }

    if (!map.getLayer(HIGHLIGHT_HOVER_ID)) {
      map.addLayer({
        id: HIGHLIGHT_HOVER_ID,
        type: "fill-extrusion",
        source: HIGHLIGHT_SOURCE,
        filter: ["==", ["get", SLOT_PROP], "hover"],
        paint: {
          "fill-extrusion-color": HOVER_COLOR,
          "fill-extrusion-height": ["get", "__h"],
          "fill-extrusion-base": ["get", "__b"],
          "fill-extrusion-opacity": 0.55,
        },
      });
    }

    if (!map.getLayer(HIGHLIGHT_LINE_ID)) {
      map.addLayer({
        id: HIGHLIGHT_LINE_ID,
        type: "line",
        source: HIGHLIGHT_SOURCE,
        filter: ["==", ["get", SLOT_PROP], "selected"],
        paint: {
          "line-color": SELECTED_COLOR,
          "line-width": ["interpolate", ["linear"], ["zoom"], 14, 1, 18, 2.5],
          "line-opacity": 0.9,
        },
      });
    }

    // Ground beacon — always visible, also covers missing-geometry cases.
    if (!map.getLayer(HIGHLIGHT_POINT_ID)) {
      map.addLayer({
        id: HIGHLIGHT_POINT_ID,
        type: "circle",
        source: HIGHLIGHT_SOURCE,
        filter: ["==", ["get", SLOT_PROP], "selected"],
        paint: {
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["zoom"],
            12,
            4,
            17,
            14,
          ],
          "circle-color": SELECTED_COLOR,
          "circle-opacity": 0.35,
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
        },
      });
    }
  }

  set(slot: HighlightSlot, feature: Feature | null): void {
    this.slots[slot] = feature
      ? {
          ...feature,
          properties: { ...feature.properties, [SLOT_PROP]: slot },
        }
      : null;
    const source = this.map.getSource(HIGHLIGHT_SOURCE) as
      | GeoJSONSource
      | undefined;
    source?.setData(this.collection());
  }

  clear(slot: HighlightSlot): void {
    this.set(slot, null);
  }

  clearAll(): void {
    this.set("selected", null);
    this.set("hover", null);
  }

  private collection(): FeatureCollection {
    const features: Feature[] = [];
    if (this.slots.selected) features.push(this.slots.selected);
    if (this.slots.hover) features.push(this.slots.hover);
    return { type: "FeatureCollection", features };
  }
}
