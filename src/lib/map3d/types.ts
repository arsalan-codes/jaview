import type { Geometry } from "geojson";

import type { ModelBoundingBox, Placement } from "./placement";

/**
 * Core types of the reusable Map3D module.
 *
 * The engine is framework-agnostic: it exposes typed events and a small
 * imperative API (MapManager) that React (or any other UI layer) consumes.
 */

export type LngLat = [number, number];

export type Bounds = [LngLat, LngLat];

/** Where a building came from — drives styling and event payloads. */
export type BuildingKind = "osm" | "custom" | "model";

/** Clean, UI-ready description of an interactive building. */
export type BuildingInfo = {
  id: string;
  kind: BuildingKind;
  source: string;
  sourceLayer?: string;
  properties: Record<string, unknown>;
  geometry: Geometry | null;
  center: LngLat;
  /** Resolved height in meters (already through the fallback chain). */
  height: number;
  /** Resolved base height above ground (min_height chain). */
  base: number;
  /** Height basis used — useful for debugging/QA. */
  heightBasis: HeightBasis;
  levels: number | null;
  name: string | null;
};

export type HeightBasis =
  | "render_height"
  | "height"
  | "levels"
  | "default";

/** Configurable height fallback chain (spec: no hard-coded engine values). */
export type HeightConfig = {
  /** Meters per building level. */
  floorHeight: number;
  /** Last-resort height when no data exists. */
  defaultHeight: number;
};

export const DEFAULT_HEIGHT_CONFIG: HeightConfig = {
  floorHeight: 3.2,
  defaultHeight: 8,
};

/** Camera presets used by the controller. */
export type CameraDefaults = {
  center: LngLat;
  zoom: number;
  pitch: number;
  bearing: number;
};

export const PITCH_2D = 0;
export const PITCH_3D = 55;

/** Discriminated event union emitted by the manager. */
export type Map3DEvent =
  | { type: "ready" }
  | { type: "model-loading"; id: string }
  | { type: "model-loaded"; id: string }
  | { type: "buildingHover"; building: BuildingInfo }
  | { type: "buildingLeave"; building: BuildingInfo }
  | { type: "buildingSelect"; building: BuildingInfo }
  | { type: "buildingDeselect" }
  | { type: "pinsChanged"; pins: PinnedBuilding[] }
  | { type: "error"; error: Map3DError };

export type Map3DEventListener = (event: Map3DEvent) => void;

export type Map3DErrorCode =
  | "webgl-unavailable"
  | "style-failed"
  | "source-failed"
  | "invalid-geojson"
  | "model-failed"
  | "unknown";

export type Map3DError = {
  code: Map3DErrorCode;
  message: string;
  cause?: unknown;
};

/** Optional GLB/GLTF placement (rendered through three.js custom layer). */
export type Model3DConfig = {
  id: string;
  /** Same-origin path (`/models/x.glb`) or an allow-listed https URL. */
  modelUrl: string;
  longitude: number;
  latitude: number;
  altitude?: number;
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  visible?: boolean;
  /**
   * Full placement contract (anchor, unit correction, scale,
   * heading, front axis, elevation and east/north offsets).
   * When present it supersedes `altitude` / `rotation` / `scale`.
   */
  placement?: Placement;
  /**
   * Model-space bounding box (meters, Y up) produced by the
   * server-side validator. Needed for the default anchor.
   */
  boundingBox?: ModelBoundingBox | null;
};

/** A building/property marked by the user ("نشانکردن به عنوان ملک"). */
export type PinnedKind = "building" | "property";

export type PinnedBuilding = {
  id: string;
  kind: PinnedKind;
  name: string;
  center: LngLat;
  height: number;
  base: number;
  /** Real building footprint when known; null → synthesised volume. */
  geometry: Geometry | null;
  /** Optional user note ("یادداشت") synced with the account. */
  note?: string | null;
};

/** Property marker payload — the app-data layer on top of the map. */
export type Map3DMarker = {
  id: string;
  longitude: number;
  latitude: number;
  title: string;
  onActivate?: (id: string) => void;
};
