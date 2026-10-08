/**
 * Configurable service-area bounds.
 *
 * The spec requires that a listing's coordinates pass hard WGS84
 * checks *and* — when an operator configures them — fall inside
 * the region the service actually covers. Bounds are read from
 * the environment once so every server-side check agrees.
 *
 * Set none of them to accept any valid WGS84 coordinate; set all
 * four to restrict the platform to a rectangle:
 *
 *   SERVICE_AREA_MIN_LAT=25  SERVICE_AREA_MAX_LAT=40
 *   SERVICE_AREA_MIN_LNG=44  SERVICE_AREA_MAX_LNG=63
 */

export type ServiceAreaBounds = {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
};

function readBounds(): ServiceAreaBounds | null {
  const raw = {
    minLat: process.env.SERVICE_AREA_MIN_LAT,
    maxLat: process.env.SERVICE_AREA_MAX_LAT,
    minLng: process.env.SERVICE_AREA_MIN_LNG,
    maxLng: process.env.SERVICE_AREA_MAX_LNG,
  };
  const values: number[] = [];
  for (const key of Object.keys(raw) as (keyof typeof raw)[]) {
    const text = raw[key];
    if (text === undefined || text.trim() === "") return null;
    const value = Number(text);
    if (!Number.isFinite(value)) return null;
    values.push(value);
  }
  const [minLat, maxLat, minLng, maxLng] = values;
  if (minLat > maxLat || minLng > maxLng) return null;
  return { minLat, maxLat, minLng, maxLng };
}

let cached: ServiceAreaBounds | null | undefined;

export function serviceAreaBounds(): ServiceAreaBounds | null {
  if (cached === undefined) cached = readBounds();
  return cached;
}

/** Reset the memoised bounds (used by tests that change the env). */
export function resetServiceAreaCache(): void {
  cached = undefined;
}

/** Hard WGS84 validity — always enforced regardless of configuration. */
export function isValidWgs84(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * True when the coordinate is a valid WGS84 point *and* inside the
 * configured service area (when one is configured).
 */
export function isServiceAreaCoordinate(
  latitude: number,
  longitude: number,
): boolean {
  if (!isValidWgs84(latitude, longitude)) return false;
  const bounds = serviceAreaBounds();
  if (!bounds) return true;
  return (
    latitude >= bounds.minLat &&
    latitude <= bounds.maxLat &&
    longitude >= bounds.minLng &&
    longitude <= bounds.maxLng
  );
}
