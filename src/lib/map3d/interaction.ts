import type { Feature, Geometry } from "geojson";
import type {
  Map as MapLibreMap,
  MapGeoJSONFeature,
  MapMouseEvent,
  Point,
} from "maplibre-gl";

import { CUSTOM_BUILDINGS_SOURCE } from "./constants";
import {
  featureFallbackId,
  geometryCenter,
  isValidGeometry,
  sanitizeProperties,
} from "./geo";
import {
  resolveBaseHeight,
  resolveBuildingHeight,
  resolveLevels,
} from "./height";
import type { HighlightController } from "./highlight";
import { buildHighlightFeature } from "./highlight";
import type {
  BuildingInfo,
  HeightConfig,
  LngLat,
  Map3DEventListener,
} from "./types";

/**
 * Interaction manager — translates MapLibre pointer events into clean,
 * business-agnostic building events. All app logic lives in listeners.
 */

export type InteractionDeps = {
  /** Layer ids that are interactive (resolved lazily — layers may not exist yet). */
  queryLayers: () => string[];
  highlight: HighlightController;
  emit: Map3DEventListener;
  heightConfig: HeightConfig;
  /** Registry callback so camera APIs can fly to previously seen buildings. */
  remember: (info: BuildingInfo) => void;
};

/** Extract a human name from common OSM / custom tags. */
function extractName(
  properties: Record<string, string | number | boolean | null>,
): string | null {
  for (const key of ["name", "name:fa", "name:en", "title"]) {
    const value = properties[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

/** Convert a queried map feature into a clean BuildingInfo (or null). */
export function featureToBuildingInfo(
  feature: MapGeoJSONFeature,
  clickLngLat: LngLat,
  config: HeightConfig,
): BuildingInfo | null {
  const properties = sanitizeProperties(feature.properties ?? {});

  const geometry: Geometry | null = isValidGeometry(
    (feature as { geometry?: unknown }).geometry,
  )
    ? ((feature as { geometry: Geometry }).geometry)
    : null;

  const center = (geometry && geometryCenter(geometry)) || clickLngLat;

  const isCustom = feature.source === CUSTOM_BUILDINGS_SOURCE;
  const idSource =
    feature.id ??
    properties.id ??
    properties.osm_id ??
    properties["@id"];
  const id =
    idSource != null && String(idSource).trim() !== ""
      ? String(idSource)
      : featureFallbackId(center);

  const { height, basis } = resolveBuildingHeight(properties, config);

  return {
    id,
    kind: isCustom ? "custom" : "osm",
    source: feature.source,
    sourceLayer: (feature as { sourceLayer?: string }).sourceLayer,
    properties,
    geometry,
    center,
    height,
    base: resolveBaseHeight(properties),
    heightBasis: basis,
    levels: resolveLevels(properties, config),
    name: extractName(properties),
  };
}

/** Convert an application GeoJSON feature (custom buildings) to BuildingInfo. */
export function buildingInfoFromGeoJSONFeature(
  feature: Feature,
  config: HeightConfig,
  source: string = CUSTOM_BUILDINGS_SOURCE,
): BuildingInfo | null {
  const geometry = feature.geometry as Geometry;
  if (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon") {
    return null;
  }
  const center = geometryCenter(geometry);
  if (!center) return null;

  const properties = sanitizeProperties(feature.properties ?? {});
  const idSource = properties.id ?? properties["@id"];
  const id =
    idSource != null && String(idSource).trim() !== ""
      ? String(idSource)
      : featureFallbackId(center);
  const { height, basis } = resolveBuildingHeight(properties, config);

  return {
    id,
    kind: "custom",
    source,
    properties,
    geometry,
    center,
    height,
    base: resolveBaseHeight(properties),
    heightBasis: basis,
    levels: resolveLevels(properties, config),
    name: extractName(properties),
  };
}

export class MapInteractionManager {
  private hovered: BuildingInfo | null = null;
  private selected: BuildingInfo | null = null;
  private frame: number | null = null;
  private lastPoint: Point | null = null;
  private lastLngLat: LngLat | null = null;
  private attached = false;

  constructor(
    private readonly map: MapLibreMap,
    private readonly deps: InteractionDeps,
  ) {}

  attach(): void {
    if (this.attached) return;
    this.attached = true;
    this.map.on("mousemove", this.onMouseMove);
    this.map.on("mouseout", this.onMouseOut);
    this.map.on("click", this.onClick);
  }

  detach(): void {
    if (!this.attached) return;
    this.attached = false;
    this.map.off("mousemove", this.onMouseMove);
    this.map.off("mouseout", this.onMouseOut);
    this.map.off("click", this.onClick);
    if (this.frame != null) {
      cancelAnimationFrame(this.frame);
      this.frame = null;
    }
  }

  /** Currently selected building (null when nothing is selected). */
  get selection(): BuildingInfo | null {
    return this.selected;
  }

  /** Programmatic selection (used by focus/camera APIs and the UI). */
  select(info: BuildingInfo): void {
    this.selected = info;
    this.deps.highlight.set("selected", buildHighlightFeature(info));
    this.deps.remember(info);
    this.deps.emit({ type: "buildingSelect", building: info });
  }

  /** Clear the current selection (no-op when nothing is selected). */
  clearSelection(): void {
    if (!this.selected) return;
    this.selected = null;
    this.deps.highlight.clear("selected");
    this.deps.emit({ type: "buildingDeselect" });
  }

  private queryAt(point: Point): MapGeoJSONFeature | null {
    const layers = this.deps.queryLayers().filter((id) => this.map.getLayer(id));
    if (layers.length === 0) return null;
    const features = this.map.queryRenderedFeatures(point, { layers });
    return features[0] ?? null;
  }

  /** rAF-throttled hover resolution — avoids layout thrash on fast moves. */
  private onMouseMove = (event: MapMouseEvent): void => {
    this.lastPoint = event.point;
    this.lastLngLat = [event.lngLat.lng, event.lngLat.lat];
    if (this.frame != null) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = null;
      this.resolveHover();
    });
  };

  private resolveHover(): void {
    if (!this.lastPoint || !this.lastLngLat) return;
    const feature = this.queryAt(this.lastPoint);

    if (!feature) {
      if (this.hovered) {
        const previous = this.hovered;
        this.hovered = null;
        this.deps.highlight.clear("hover");
        this.map.getCanvas().style.cursor = "";
        this.deps.emit({ type: "buildingLeave", building: previous });
      }
      return;
    }

    const info = featureToBuildingInfo(
      feature,
      this.lastLngLat,
      this.deps.heightConfig,
    );
    if (!info) return;

    if (this.hovered && this.hovered.id === info.id) return;

    this.hovered = info;
    this.map.getCanvas().style.cursor = "pointer";
    // Don't repaint hover on top of the selected building.
    if (!this.selected || this.selected.id !== info.id) {
      this.deps.highlight.set("hover", buildHighlightFeature(info));
    }
    this.deps.remember(info);
    this.deps.emit({ type: "buildingHover", building: info });
  }

  private onMouseOut = (): void => {
    this.lastPoint = null;
    this.lastLngLat = null;
    if (this.hovered) {
      const previous = this.hovered;
      this.hovered = null;
      this.deps.highlight.clear("hover");
      this.map.getCanvas().style.cursor = "";
      this.deps.emit({ type: "buildingLeave", building: previous });
    }
  };

  private onClick = (event: MapMouseEvent): void => {
    const layers = this.deps.queryLayers().filter((id) => this.map.getLayer(id));
    const feature =
      layers.length > 0
        ? this.map.queryRenderedFeatures(event.point, { layers })[0]
        : undefined;

    if (!feature) {
      this.clearSelection();
      return;
    }

    const info = featureToBuildingInfo(
      feature,
      [event.lngLat.lng, event.lngLat.lat],
      this.deps.heightConfig,
    );
    if (info) this.select(info);
  };
}
