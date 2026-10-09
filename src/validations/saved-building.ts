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
  pinId: z.string().trim().min(1, "شناسه نقطه الزامی است.").max(160, "شناسه نقطه بیش از حد طولانی است."),
  kind: z.enum(["building", "property"]).default("building"),
  name: z.string().trim().min(1, "نام نقطه الزامی است.").max(120, "نام نقطه حداکثر ۱۲۰ حرف است."),
  lng: z.coerce
    .number({ message: "طول جغرافیایی باید عدد باشد." })
    .min(-180, "طول جغرافیایی خارج از محدوده مجاز است.")
    .max(180, "طول جغرافیایی خارج از محدوده مجاز است."),
  lat: z.coerce
    .number({ message: "عرض جغرافیایی باید عدد باشد." })
    .min(-90, "عرض جغرافیایی خارج از محدوده مجاز است.")
    .max(90, "عرض جغرافیایی خارج از محدوده مجاز است."),
  height: z.coerce
    .number({ message: "ارتفاع باید عدد باشد." })
    .positive("ارتفاع باید بزرگ‌تر از صفر باشد.")
    .max(1000, "ارتفاع حداکثر ۱۰۰۰ متر است."),
  base: z.coerce
    .number({ message: "ارتفاع پایه باید عدد باشد." })
    .min(0, "ارتفاع پایه نمی‌تواند منفی باشد.")
    .max(1000, "ارتفاع پایه حداکثر ۱۰۰۰ متر است.")
    .default(0),
  geometry: geometrySchema,
  note: z
    .union([z.string().trim().max(MAX_NOTE_LENGTH, "یادداشت حداکثر ۵۰۰ حرف است."), z.null()])
    .optional()
    .transform((value) => (value ? value : null)),
});

export type SavedBuildingInput = z.infer<typeof savedBuildingSchema>;

export const deleteSavedBuildingSchema = z.object({
  pinId: z.string().trim().min(1, "شناسه نقطه الزامی است.").max(160, "شناسه نقطه بیش از حد طولانی است."),
});
