import type { Map as MapLibreMap } from "maplibre-gl";

import { PITCH_2D, PITCH_3D } from "./types";
import type { Bounds, BuildingInfo, CameraDefaults, LngLat } from "./types";

/**
 * Camera controller — every programmatic view change goes through here
 * so motion stays smooth and consistent (no abrupt teleporting unless
 * explicitly requested).
 */

const FLY_DURATION_MS = 1600;
const MODE_DURATION_MS = 950;
const FOCUS_ZOOM = 17;
const MAX_FOCUS_ZOOM = 18;

export class CameraController {
  constructor(
    private readonly map: MapLibreMap,
    private readonly defaults: CameraDefaults,
  ) {}

  flyToCoordinate(
    lngLat: LngLat,
    options: { zoom?: number; pitch?: number; bearing?: number } = {},
  ): void {
    this.map.flyTo({
      center: lngLat,
      zoom: options.zoom ?? this.map.getZoom(),
      pitch: options.pitch ?? this.map.getPitch(),
      bearing: options.bearing ?? this.map.getBearing(),
      duration: FLY_DURATION_MS,
      essential: true,
    });
  }

  easeToCoordinate(
    lngLat: LngLat,
    options: { zoom?: number } = {},
  ): void {
    this.map.easeTo({
      center: lngLat,
      zoom: options.zoom ?? this.map.getZoom(),
      duration: MODE_DURATION_MS,
    });
  }

  flyToBuilding(info: BuildingInfo): void {
    this.flyToCoordinate(info.center, {
      zoom: Math.min(Math.max(this.map.getZoom(), FOCUS_ZOOM), MAX_FOCUS_ZOOM),
      pitch: Math.max(this.map.getPitch(), PITCH_3D * 0.6),
    });
  }

  setZoom(zoom: number): void {
    this.map.easeTo({ zoom, duration: 350 });
  }

  zoomBy(delta: number): void {
    this.map.easeTo({ zoom: this.map.getZoom() + delta, duration: 350 });
  }

  setPitch(pitch: number): void {
    this.map.easeTo({ pitch, duration: MODE_DURATION_MS });
  }

  setBearing(bearing: number): void {
    this.map.easeTo({ bearing, duration: MODE_DURATION_MS });
  }

  resetBearing(): void {
    this.map.easeTo({ bearing: 0, pitch: PITCH_2D, duration: MODE_DURATION_MS });
  }

  fitBounds(
    bounds: Bounds,
    options: {
      padding?: number;
      pitch?: number;
      bearing?: number;
      maxZoom?: number;
    } = {},
  ): void {
    const padding = options.padding ?? 80;
    this.map.fitBounds(bounds, {
      padding,
      duration: FLY_DURATION_MS,
      maxZoom: options.maxZoom ?? MAX_FOCUS_ZOOM,
      pitch: options.pitch ?? this.map.getPitch(),
      bearing: options.bearing ?? this.map.getBearing(),
      essential: true,
    });
  }

  /** Animated 2D ⇄ 3D transition. */
  set3DMode(enabled: boolean): void {
    this.map.easeTo({
      pitch: enabled ? PITCH_3D : PITCH_2D,
      bearing: enabled ? this.map.getBearing() : 0,
      duration: MODE_DURATION_MS,
    });
  }

  resetView(): void {
    this.map.flyTo({
      ...this.defaults,
      duration: FLY_DURATION_MS,
      essential: true,
    });
  }
}
