/**
 * Map defaults shared by the location picker, the placement editor and
 * the visitor-facing property map.
 *
 * The platform has no geocoder (paid APIs are out of scope), so a new
 * listing's map opens on a sensible default instead of the whole world.
 * Salmas is the operator's reference point; override it per deployment:
 *
 *   NEXT_PUBLIC_DEFAULT_MAP_CENTER=51.3890,35.6892   # lng,lat
 *
 * Note the order: **longitude first**, matching MapLibre's [lng, lat]
 * convention, so the value can be dropped straight into an array.
 */

export type MapCenter = { lng: number; lat: number };

const SALMAS: MapCenter = { lng: 44.7666, lat: 38.1987 };

function readCenter(): MapCenter {
  const raw = process.env.NEXT_PUBLIC_DEFAULT_MAP_CENTER;
  if (!raw) return SALMAS;
  const [lng, lat] = raw.split(",").map((part) => Number(part.trim()));
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return SALMAS;
  if (Math.abs(lng) > 180 || Math.abs(lat) > 90) return SALMAS;
  return { lng, lat };
}

/** Where a fresh map opens when a property has no coordinates yet. */
export const DEFAULT_MAP_CENTER: MapCenter = readCenter();

/** Zoom that frames a single city rather than a continent. */
export const DEFAULT_CITY_ZOOM = 13;

/** Pitch used when the visitor map flies to a 3D-ready property. */
export const PROPERTY_3D_PITCH = 55;
