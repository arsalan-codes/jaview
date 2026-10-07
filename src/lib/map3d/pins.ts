import type {
  Feature,
  FeatureCollection,
  Geometry,
  Polygon,
} from "geojson";
import { Marker } from "maplibre-gl";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";

import {
  MAX_PINS,
  PIN_BUILDING_COLOR,
  PIN_BUILDING_OUTLINE,
  PIN_PROPERTY_COLOR,
  PIN_PROPERTY_OUTLINE,
  PINS_BUILDING_ID,
  PINS_BUILDING_OUTLINE_ID,
  PINS_PROPERTY_ID,
  PINS_PROPERTY_OUTLINE_ID,
  PINS_SOURCE,
} from "./constants";
import { isValidGeometry, isValidPosition } from "./geo";
import { DEFAULT_HEIGHT_CONFIG } from "./types";
import type { BuildingInfo, LngLat, PinnedBuilding } from "./types";

/**
 * User pins ("نشانکردن به عنوان ملک").
 *
 * Any selected OSM/custom building — or an existing property listing —
 * can be marked and stays visible as a persistent 3D volume (amber for
 * building candidates, sky for real listings). Pins live in the app
 * data layer: the engine renders them, the application persists them
 * (`serializePins` / `parsePins` are storage-agnostic and pure).
 */

type Kind = PinnedBuilding["kind"];

const SLOT_PROP = "__kind";

/** ~18m / ~28m boxes used when no footprint is known. */
const BOX_HALF: Record<Kind, number> = { building: 0.00008, property: 0.00013 };

function boxAround(center: LngLat, half: number): Polygon {
  const [lng, lat] = center;
  return {
    type: "Polygon",
    coordinates: [
      [
        [lng - half, lat - half],
        [lng + half, lat - half],
        [lng + half, lat + half],
        [lng - half, lat + half],
        [lng - half, lat - half],
      ],
    ],
  };
}

function isPolygon(geometry: Geometry | null): geometry is Geometry {
  return (
    geometry !== null &&
    (geometry.type === "Polygon" || geometry.type === "MultiPolygon")
  );
}

/** GeoJSON feature for the pins source (volume or footprint at pitch 0). */
export function buildPinnedFeature(pin: PinnedBuilding): Feature {
  const geometry: Geometry = isPolygon(pin.geometry)
    ? pin.geometry
    : boxAround(pin.center, BOX_HALF[pin.kind]);
  return {
    type: "Feature",
    geometry,
    properties: {
      [SLOT_PROP]: pin.kind,
      __h: pin.height,
      __b: pin.base,
    },
  };
}

/* ------------------------------------------------------------------ pure API */

export function pinFromBuildingInfo(info: BuildingInfo): PinnedBuilding {
  return {
    id: info.id,
    kind: "building",
    name: info.name ?? info.id,
    center: info.center,
    height: info.height,
    base: info.base,
    geometry: info.geometry,
    note: null,
  };
}

export function pinFromProperty(input: {
  id: string;
  longitude: number;
  latitude: number;
  title: string;
  height?: number;
}): PinnedBuilding {
  return {
    id: `property:${input.id}`,
    kind: "property",
    name: input.title,
    center: [input.longitude, input.latitude],
    height: input.height ?? DEFAULT_HEIGHT_CONFIG.defaultHeight * 2.5,
    base: 0,
    geometry: null,
    note: null,
  };
}

/** Insert/replace a pin (newest first, capped). */
export function upsertPin(
  pins: PinnedBuilding[],
  pin: PinnedBuilding,
): PinnedBuilding[] {
  return [pin, ...pins.filter((item) => item.id !== pin.id)].slice(0, MAX_PINS);
}

export function removePin(
  pins: PinnedBuilding[],
  id: string,
): PinnedBuilding[] {
  return pins.filter((item) => item.id !== id);
}

/* ------------------------------------------------------------- persistence */

export function serializePins(pins: PinnedBuilding[]): string {
  return JSON.stringify(pins.slice(0, MAX_PINS));
}

/** Defensive restore — malformed entries are dropped, never thrown. */
export function parsePins(raw: string | null | undefined): PinnedBuilding[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];

  const pins: PinnedBuilding[] = [];
  for (const item of data) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    const id = typeof candidate.id === "string" ? candidate.id.trim() : "";
    const center = candidate.center;
    if (!id || !isValidPosition(center)) continue;

    const kind: Kind = candidate.kind === "property" ? "property" : "building";
    const name =
      typeof candidate.name === "string" && candidate.name.trim()
        ? candidate.name.trim().slice(0, 120)
        : id;
    const height =
      typeof candidate.height === "number" &&
      Number.isFinite(candidate.height) &&
      candidate.height > 0
        ? candidate.height
        : DEFAULT_HEIGHT_CONFIG.defaultHeight;
    const base =
      typeof candidate.base === "number" &&
      Number.isFinite(candidate.base) &&
      candidate.base > 0
        ? candidate.base
        : 0;
    const geometry = isValidGeometry(candidate.geometry)
      ? (candidate.geometry as Geometry)
      : null;
    const note =
      typeof candidate.note === "string" && candidate.note.trim()
        ? candidate.note.trim().slice(0, 500)
        : null;

    pins.push({
      id,
      kind,
      name,
      center: [center[0], center[1]],
      height,
      base,
      geometry,
      note,
    });
    if (pins.length >= MAX_PINS) break;
  }
  return pins;
}

/* ---------------------------------------------------------------- renderer */

type PinMarkerHandlers = {
  onSelect?: (id: string) => void;
};

export class PinnedLayer {
  private pins = new Map<string, PinnedBuilding>();
  private markers = new Map<string, Marker>();

  constructor(
    private readonly map: MapLibreMap,
    private readonly handlers: PinMarkerHandlers = {},
  ) {}

  /** Idempotent — safe on every style load. */
  ensureLayers(): void {
    const map = this.map;
    if (!map.getSource(PINS_SOURCE)) {
      map.addSource(PINS_SOURCE, {
        type: "geojson",
        data: this.collection(),
      });
    }

    // Constant paint per layer + static kind filter (MapLibre silently
    // drops fill-extrusions with data-driven opacity — see highlight.ts).
    const extrusions: Array<{
      id: string;
      kind: Kind;
      color: string;
    }> = [
      { id: PINS_BUILDING_ID, kind: "building", color: PIN_BUILDING_COLOR },
      { id: PINS_PROPERTY_ID, kind: "property", color: PIN_PROPERTY_COLOR },
    ];
    for (const { id, kind, color } of extrusions) {
      if (map.getLayer(id)) continue;
      map.addLayer({
        id,
        type: "fill-extrusion",
        source: PINS_SOURCE,
        filter: ["==", ["get", SLOT_PROP], kind],
        paint: {
          "fill-extrusion-color": color,
          "fill-extrusion-height": ["get", "__h"],
          "fill-extrusion-base": ["get", "__b"],
          "fill-extrusion-opacity": 0.85,
        },
      });
    }

    const outlines: Array<{ id: string; kind: Kind; color: string }> = [
      {
        id: PINS_BUILDING_OUTLINE_ID,
        kind: "building",
        color: PIN_BUILDING_OUTLINE,
      },
      {
        id: PINS_PROPERTY_OUTLINE_ID,
        kind: "property",
        color: PIN_PROPERTY_OUTLINE,
      },
    ];
    for (const { id, kind, color } of outlines) {
      if (map.getLayer(id)) continue;
      map.addLayer({
        id,
        type: "line",
        source: PINS_SOURCE,
        filter: ["==", ["get", SLOT_PROP], kind],
        paint: {
          "line-color": color,
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, 1, 18, 2.5],
          "line-opacity": 0.9,
        },
      });
    }
  }

  /** Replace all pins (restore from storage or full sync). */
  setPins(pins: PinnedBuilding[]): void {
    this.pins = new Map(pins.map((pin) => [pin.id, pin]));
    this.refresh();
  }

  /** Add or replace a single pin. */
  add(pin: PinnedBuilding): void {
    this.pins.set(pin.id, pin);
    this.refresh();
  }

  remove(id: string): void {
    this.pins.delete(id);
    this.refresh();
  }

  has(id: string): boolean {
    return this.pins.has(id);
  }

  list(): PinnedBuilding[] {
    return [...this.pins.values()];
  }

  destroy(): void {
    for (const marker of this.markers.values()) marker.remove();
    this.markers.clear();
    this.pins.clear();
  }

  private refresh(): void {
    this.updateSource();
    this.rebuildMarkers();
  }

  private collection(): FeatureCollection {
    return {
      type: "FeatureCollection",
      features: this.list().map(buildPinnedFeature),
    };
  }

  private updateSource(): void {
    const source = this.map.getSource(PINS_SOURCE) as
      | GeoJSONSource
      | undefined;
    source?.setData(this.collection());
  }

  /** DOM markers (square pins) identify pins without polluting the style. */
  private rebuildMarkers(): void {
    for (const marker of this.markers.values()) marker.remove();
    this.markers.clear();

    for (const pin of this.pins.values()) {
      const element = document.createElement("button");
      element.type = "button";
      element.className = "amlak3d-pin-marker";
      element.setAttribute("aria-label", `ملک نشان‌شده: ${pin.name}`);
      element.title = pin.name;

      const dot = document.createElement("span");
      dot.className =
        pin.kind === "property"
          ? "amlak3d-pin-marker-dot amlak3d-pin-marker-dot--property"
          : "amlak3d-pin-marker-dot amlak3d-pin-marker-dot--building";
      element.appendChild(dot);

      element.addEventListener("click", (event) => {
        event.stopPropagation();
        this.handlers.onSelect?.(pin.id);
      });

      const marker = new Marker({ element, anchor: "center" })
        .setLngLat(pin.center)
        .addTo(this.map);
      this.markers.set(pin.id, marker);
    }
  }
}
