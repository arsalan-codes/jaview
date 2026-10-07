import { z } from "zod";

import { isValidGeometry } from "@/lib/map3d/geo";

/**
 * SavedBuilding validation (server + client shared).
 *
 * Geometry is validated with the Map3D engine's own GeoJSON guards and
 * silently dropped when malformed — a bad polygon must never reject the
 * whole pin, and must never reach the renderer.
 */

const MAX_NOTE_LENGTH = 500;

const geometrySchema = z
  .unknown()
  .optional()
  .transform((value) => {
    if (value == null) return null;
    if (!isValidGeometry(value)) return null;
    const type = (value as { type: string }).type;
    if (type !== "Polygon" && type !== "MultiPolygon") return null;
    return value;
  });

export const savedBuildingSchema = z.object({
  pinId: z.string().trim().min(1).max(160),
  kind: z.enum(["building", "property"]).default("building"),
  name: z.string().trim().min(1).max(120),
  lng: z.coerce.number().min(-180).max(180),
  lat: z.coerce.number().min(-90).max(90),
  height: z.coerce.number().positive().max(1000),
  base: z.coerce.number().min(0).max(1000).default(0),
  geometry: geometrySchema,
  note: z
    .union([z.string().trim().max(MAX_NOTE_LENGTH), z.null()])
    .optional()
    .transform((value) => (value ? value : null)),
});

export type SavedBuildingInput = z.infer<typeof savedBuildingSchema>;

export const deleteSavedBuildingSchema = z.object({
  pinId: z.string().trim().min(1).max(160),
});
