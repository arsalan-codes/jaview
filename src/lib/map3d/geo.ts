import type {
  Feature,
  FeatureCollection,
  GeoJsonProperties,
  Geometry,
  Position,
} from "geojson";

import type { Bounds, LngLat } from "./types";

/**
 * GeoJSON validation & geometry utilities.
 *
 * Everything here is defensive: one malformed feature must never crash
 * the map. Invalid input is reported through return values, not throws.
 */

export function isValidPosition(value: unknown): value is Position {
  if (!Array.isArray(value) || value.length < 2) return false;
  const [lng, lat] = value;
  return (
    typeof lng === "number" &&
    typeof lat === "number" &&
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

export function isLngLat(value: unknown): value is LngLat {
  return isValidPosition(value);
}

/** A closed linear ring needs ≥ 4 positions and matching endpoints. */
export function isLinearRing(value: unknown): value is Position[] {
  if (!Array.isArray(value) || value.length < 4) return false;
  if (!value.every(isValidPosition)) return false;
  const first = value[0];
  const last = value[value.length - 1];
  return first[0] === last[0] && first[1] === last[1];
}

function isPositionArray(value: unknown): value is Position[] {
  return Array.isArray(value) && value.every(isValidPosition);
}

export function isValidGeometry(value: unknown): value is Geometry {
  if (!value || typeof value !== "object") return false;
  const geometry = value as { type?: unknown; coordinates?: unknown };
  switch (geometry.type) {
    case "Point":
      return isValidPosition(geometry.coordinates);
    case "MultiPoint":
      return isPositionArray(geometry.coordinates);
    case "LineString":
      return Array.isArray(geometry.coordinates)
        ? geometry.coordinates.length >= 2 &&
            isPositionArray(geometry.coordinates)
        : false;
    case "MultiLineString":
      return (
        Array.isArray(geometry.coordinates) &&
        geometry.coordinates.length > 0 &&
        geometry.coordinates.every(isPositionArray)
      );
    case "Polygon":
      return (
        Array.isArray(geometry.coordinates) &&
        geometry.coordinates.length > 0 &&
        geometry.coordinates.every(isLinearRing)
      );
    case "MultiPolygon":
      return (
        Array.isArray(geometry.coordinates) &&
        geometry.coordinates.length > 0 &&
        geometry.coordinates.every(
          (polygon) =>
            Array.isArray(polygon) &&
            polygon.length > 0 &&
            polygon.every(isLinearRing),
        )
      );
    default:
      return false;
  }
}

export function isValidFeature(value: unknown): value is Feature {
  if (!value || typeof value !== "object") return false;
  const feature = value as {
    type?: unknown;
    geometry?: unknown;
    properties?: unknown;
  };
  if (feature.type !== "Feature") return false;
  if (feature.properties != null && typeof feature.properties !== "object") {
    return false;
  }
  return isValidGeometry(feature.geometry);
}

export type FeatureValidationResult = {
  features: Feature[];
  invalidCount: number;
};

/**
 * Validate a FeatureCollection, dropping malformed members gracefully.
 */
export function validateFeatureCollection(
  value: unknown,
): FeatureValidationResult {
  const result: FeatureValidationResult = { features: [], invalidCount: 0 };
  if (!value || typeof value !== "object") {
    return { features: [], invalidCount: 0 };
  }
  const collection = value as Partial<FeatureCollection>;
  if (collection.type !== "FeatureCollection") {
    return { features: [], invalidCount: 0 };
  }
  const features = Array.isArray(collection.features)
    ? collection.features
    : [];
  for (const feature of features) {
    if (isValidFeature(feature)) {
      result.features.push(feature);
    } else {
      result.invalidCount += 1;
    }
  }
  return result;
}

type AnyPosition = number[];

function collectPositions(coordinates: unknown, out: AnyPosition[]): void {
  if (!Array.isArray(coordinates)) return;
  if (
    coordinates.length >= 2 &&
    typeof coordinates[0] === "number" &&
    typeof coordinates[1] === "number"
  ) {
    if (isValidPosition(coordinates)) {
      out.push(coordinates as AnyPosition);
    }
    return;
  }
  for (const child of coordinates) {
    collectPositions(child, out);
  }
}

/** Bounding box of any geometry; null when no valid positions exist. */
export function geometryBounds(geometry: Geometry): Bounds | null {
  const positions: AnyPosition[] = [];
  collectPositions(
    (geometry as { coordinates?: unknown }).coordinates,
    positions,
  );
  if (positions.length === 0) return null;

  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const [lng, lat] of positions) {
    west = Math.min(west, lng);
    south = Math.min(south, lat);
    east = Math.max(east, lng);
    north = Math.max(north, lat);
  }
  return [
    [west, south],
    [east, north],
  ];
}

/** Center of a geometry's bounding box (or null when invalid). */
export function geometryCenter(geometry: Geometry): LngLat | null {
  const bounds = geometryBounds(geometry);
  if (!bounds) return null;
  return [
    (bounds[0][0] + bounds[1][0]) / 2,
    (bounds[0][1] + bounds[1][1]) / 2,
  ];
}

/** Keep only primitives — never forward arbitrary objects to renderers. */
export function sanitizeProperties(
  properties: GeoJsonProperties,
): Record<string, string | number | boolean | null> {
  const clean: Record<string, string | number | boolean | null> = {};
  if (!properties || typeof properties !== "object") return clean;
  for (const [key, value] of Object.entries(properties)) {
    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean" ||
      value === null
    ) {
      clean[key] = value;
    }
  }
  return clean;
}

/** Deterministic, human-readable fallback key for id-less features. */
export function featureFallbackId(center: LngLat | null): string {
  if (!center) return "building-unknown";
  return `building-${center[0].toFixed(6)}-${center[1].toFixed(6)}`;
}
