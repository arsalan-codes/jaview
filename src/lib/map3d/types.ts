import type { Geometry } from "geojson";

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

/** Event payload map emitted by the manager (application decides what to do). */
export type Map3DEvents = {
  ready: undefined;
  buildingHover: BuildingInfo;
  buildingLeave: BuildingInfo;
  buildingSelect: BuildingInfo;
  buildingDeselect: undefined;
  error: Map3DError;
};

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

export type Map3DEventListener = <K extends keyof Map3DEvents>(
  name: K,
  payload: Map3DEvents[K],
) => void;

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
};

/** Property marker payload — the app-data layer on top of the map. */
export type Map3DMarker = {
  id: string;
  longitude: number;
  latitude: number;
  title: string;
  onActivate?: (id: string) => void;
};
