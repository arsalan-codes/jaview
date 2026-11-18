/**
 * Property footprint helpers.
 *
 * A boundary is stored as a simple ring of WGS84 `[longitude, latitude]`
 * pairs (GeoJSON order). No GeoJSON wrapper is persisted: the ring is
 * the whole payload, which keeps the database column portable and the
 * client/map code trivial. The ring is open — the closing edge is
 * implicit — so `points.length` is also the number of corners.
 */

export type BoundaryPoint = [longitude: number, latitude: number];

/** A small footprint needs more corners than this to mean anything. */
export const MIN_BOUNDARY_POINTS = 3;
/** Keeping the ring short keeps payloads small and editing usable. */
export const MAX_BOUNDARY_POINTS = 60;
/** Flat/degenerate rings are almost always an accidental double-click. */
export const MIN_BOUNDARY_AREA_M2 = 1;

const EARTH_RADIUS_M = 6_378_137;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isPoint(value: unknown): value is BoundaryPoint {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    isFiniteNumber(value[0]) &&
    isFiniteNumber(value[1]) &&
    value[0] >= -180 &&
    value[0] <= 180 &&
    value[1] >= -90 &&
    value[1] <= 90
  );
}

/**
 * Turn an unknown JSON value (from Prisma, or a request body) into a
 * trustworthy ring, or `null`. This is deliberately strict: anything
 * malformed is discarded instead of partially drawn on a map.
 */
export function parseBoundary(value: unknown): BoundaryPoint[] | null {
  if (!Array.isArray(value)) return null;

  const points: BoundaryPoint[] = [];
  for (const item of value) {
    if (!isPoint(item)) return null;
    const point: BoundaryPoint = [item[0], item[1]];
    const previous = points.at(-1);
    // A closing point equal to the first is redundant (the ring is
    // implicitly closed); duplicate consecutive points are meaningless.
    if (previous && previous[0] === point[0] && previous[1] === point[1]) {
      continue;
    }
    points.push(point);
  }

  if (
    points.length > MIN_BOUNDARY_POINTS &&
    points[0][0] === points.at(-1)![0] &&
    points[0][1] === points.at(-1)![1]
  ) {
    points.pop();
  }

  if (
    points.length < MIN_BOUNDARY_POINTS ||
    points.length > MAX_BOUNDARY_POINTS ||
    boundaryAreaSquareMetres(points) < MIN_BOUNDARY_AREA_M2
  ) {
    return null;
  }

  return points;
}

/**
 * Approximate geodesic area of a small ring, via the spherical excess
 * formula. At plot scale the error is negligible (centimetres), and it
 * stays correct near the poles/dateline unlike a flat shoelace.
 */
export function boundaryAreaSquareMetres(
  points: readonly BoundaryPoint[],
): number {
  if (points.length < MIN_BOUNDARY_POINTS) return 0;

  let sum = 0;
  for (let index = 0; index < points.length; index += 1) {
    const [lng1, lat1] = points[index];
    const [lng2, lat2] = points[(index + 1) % points.length];
    sum +=
      ((lng2 - lng1) * Math.PI) / 180 *
      (2 +
        Math.sin((lat1 * Math.PI) / 180) +
        Math.sin((lat2 * Math.PI) / 180));
  }

  return Math.abs((sum * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

/**
 * Area-weighted centroid in lng/lat space. Locally (a city block) the
 * planar approximation is exact enough to keep the pin inside the
 * highlighted footprint; a degenerate ring falls back to the vertex
 * average so there is always somewhere sensible to stand.
 */
export function boundaryCentroid(
  points: readonly BoundaryPoint[],
): BoundaryPoint | null {
  if (points.length === 0) return null;
  if (points.length < MIN_BOUNDARY_POINTS) {
    const [lng, lat] = points[0];
    return [lng, lat];
  }

  // Shoelace terms are differences of large lng·lat products; at Iranian
  // longitudes that cancellation costs metres. Shifting to the first
  // vertex keeps the arithmetic near zero, so a translated ring keeps
  // exactly the same centre.
  const [originLng, originLat] = points[0];
  let twiceArea = 0;
  let cx = 0;
  let cy = 0;
  for (let index = 0; index < points.length; index += 1) {
    const x1 = points[index][0] - originLng;
    const y1 = points[index][1] - originLat;
    const x2 = points[(index + 1) % points.length][0] - originLng;
    const y2 = points[(index + 1) % points.length][1] - originLat;
    const cross = x1 * y2 - x2 * y1;
    twiceArea += cross;
    cx += (x1 + x2) * cross;
    cy += (y1 + y2) * cross;
  }

  if (Math.abs(twiceArea) < 1e-14) {
    let lng = 0;
    let lat = 0;
    for (const point of points) {
      lng += point[0] - originLng;
      lat += point[1] - originLat;
    }
    return [originLng + lng / points.length, originLat + lat / points.length];
  }

  return [originLng + cx / (3 * twiceArea), originLat + cy / (3 * twiceArea)];
}

/**
 * The pin that belongs to a footprint: its area-weighted centroid. A
 * property without a ring keeps whatever pin the caller supplied. Both
 * create and update paths run this so a request can never store a
 * highlight that is detached from its marker; when a client sends a
 * ring but no coordinates, the centroid supplies them too.
 */
export function boundaryPin(
  boundary: readonly BoundaryPoint[] | null | undefined,
  latitude: number | null,
  longitude: number | null,
): { latitude: number | null; longitude: number | null } {
  if (!boundary || boundary.length < MIN_BOUNDARY_POINTS) {
    return { latitude, longitude };
  }
  const centroid = boundaryCentroid(boundary);
  if (!centroid) return { latitude, longitude };
  return { latitude: centroid[1], longitude: centroid[0] };
}

/**
 * WGS84 values that differ only by floating-point round-trips are equal.
 * Used to avoid invalidating a confirmation (or moving a footprint) for
 * a difference no GPS could ever measure.
 */
export function sameCoordinate(
  a: number | null | undefined,
  b: number | null | undefined,
): boolean {
  if (a === null || a === undefined || b === null || b === undefined) {
    return a === b;
  }
  return Math.abs(a - b) < 1e-9;
}

/** Move every corner by a lng/lat delta (used when the pin is dragged). */
export function translateBoundary(
  points: readonly BoundaryPoint[],
  deltaLng: number,
  deltaLat: number,
): BoundaryPoint[] {
  return points.map(([lng, lat]) => [lng + deltaLng, lat + deltaLat]);
}

/** ~11 cm — closer than any hand edit or GPS drift can be meaningful. */
const PIN_ALIGN_EPSILON = 1e-6;

export type BoundaryPin = { latitude: number; longitude: number };

/**
 * Keep a footprint glued to a pin edited by hand.
 *
 * Returns the translated ring only while the ring is still anchored to
 * the pin's *previous* position. If an earlier handler (the map's own
 * drag/sync path, or a previous effect run) already moved the ring, its
 * centroid now sits on the new pin and this returns `null` — the same
 * delta must never be applied twice. `null` means "nothing to do", not
 * "clear the footprint".
 */
export function followPinWithBoundary(
  boundary: readonly BoundaryPoint[] | null | undefined,
  previousPin: BoundaryPin | null | undefined,
  nextPin: BoundaryPin,
): BoundaryPoint[] | null {
  if (
    !boundary ||
    boundary.length < MIN_BOUNDARY_POINTS ||
    boundaryAreaSquareMetres(boundary) < MIN_BOUNDARY_AREA_M2 ||
    !previousPin ||
    !Number.isFinite(nextPin.latitude) ||
    !Number.isFinite(nextPin.longitude)
  ) {
    return null;
  }
  if (
    sameCoordinate(previousPin.latitude, nextPin.latitude) &&
    sameCoordinate(previousPin.longitude, nextPin.longitude)
  ) {
    return null;
  }
  const centroid = boundaryCentroid(boundary);
  if (!centroid) return null;
  if (
    Math.abs(centroid[0] - previousPin.longitude) > PIN_ALIGN_EPSILON ||
    Math.abs(centroid[1] - previousPin.latitude) > PIN_ALIGN_EPSILON
  ) {
    return null;
  }
  return translateBoundary(
    boundary,
    nextPin.longitude - previousPin.longitude,
    nextPin.latitude - previousPin.latitude,
  );
}

/** GeoJSON polygon feature for MapLibre / Leaflet (closed ring). */
export function boundaryPolygonFeature(points: readonly BoundaryPoint[]): {
  type: "Feature";
  properties: Record<string, never>;
  geometry: { type: "Polygon"; coordinates: BoundaryPoint[][] };
} {
  const ring: BoundaryPoint[] = points.map(([lng, lat]) => [lng, lat]);
  if (ring.length > 0) {
    const [firstLng, firstLat] = ring[0];
    const [lastLng, lastLat] = ring[ring.length - 1];
    if (firstLng !== lastLng || firstLat !== lastLat) {
      ring.push([firstLng, firstLat]);
    }
  }
  return {
    type: "Feature",
    properties: {},
    geometry: { type: "Polygon", coordinates: [ring] },
  };
}
