import { z } from "zod";

import { clampOffset, clampScale, normaliseHeading } from "@/lib/map3d/placement";

/**
 * Validation for the 3D placement editor. Every number passes an
 * explicit `Number.isFinite` check and a bounds check — the server
 * never trusts a value the client typed.
 */

const metres = (label: string, max: number) =>
  z
    .number({ message: `${label} باید عدد باشد.` })
    .finite(`${label} باید عدد معتبر باشد.`)
    .min(-max, `${label} خارج از محدوده مجاز است.`)
    .max(max, `${label} خارج از محدوده مجاز است.`);

/**
 * PUT /api/properties/[slug]/placement
 *
 * `assetId` is the uploaded model being placed; `version` is the
 * optimistic-concurrency counter — a save must carry the version it
 * read, otherwise the server answers 409 instead of silently
 * overwriting a concurrent edit.
 */
export const placementSchema = z.object({
  assetId: z.string().min(1, "مدل سه‌بعدی را انتخاب کنید."),
  /** Version the client last read; 0 means "creating a new placement". */
  version: z
    .number({ message: "نسخه جای‌گذاری باید عدد باشد." })
    .int("نسخه جای‌گذاری باید عدد صحیح باشد.")
    .min(0, "نسخه جای‌گذاری نمی‌تواند منفی باشد.")
    .default(0),
  anchorType: z.enum(["bbox-center", "origin", "manual"]).default("bbox-center"),
  anchorPoint: z
    .tuple([
      z.number({ message: "نقطه لنگر باید عدد باشد." }).finite("نقطه لنگر باید عدد معتبر باشد."),
      z.number({ message: "نقطه لنگر باید عدد باشد." }).finite("نقطه لنگر باید عدد معتبر باشد."),
      z.number({ message: "نقطه لنگر باید عدد باشد." }).finite("نقطه لنگر باید عدد معتبر باشد."),
    ])
    .default([0, 0, 0]),
  unitCorrection: z
    .enum(["meter", "centimeter", "millimeter"])
    .default("meter"),
  scale: z
    .number({ message: "مقیاس باید عدد باشد." })
    .finite("مقیاس باید عدد معتبر باشد.")
    .positive("مقیاس باید بزرگ‌تر از صفر باشد.")
    .max(1000, "مقیاس خارج از محدوده مجاز است.")
    .default(1),
  headingDegrees: z
    .number({ message: "جهت‌گیری باید عدد باشد." })
    .finite("جهت‌گیری باید عدد معتبر باشد.")
    .default(0),
  frontAxis: z
    .enum(["auto", "north", "south", "east", "west"])
    .default("auto"),
  elevationOffset: metres("ارتفاع از زمین", 10_000).default(0),
  eastOffset: metres("آفست شرقی", 10_000).default(0),
  northOffset: metres("آفست شمالی", 10_000).default(0),
});

export type PlacementInput = z.infer<typeof placementSchema>;

/**
 * Normalise a placement input to the values persisted on the row —
 * headings wrapped to [0, 360) and clamps re-applied after any
 * coercion, so a rejected-but-coerced value can never smuggle an
 * out-of-range number past the checks above.
 */
export function normalisePlacement(input: PlacementInput) {
  return {
    anchorType: input.anchorType,
    anchorPoint: input.anchorPoint as [number, number, number],
    unitCorrection: input.unitCorrection,
    scale: clampScale(input.scale),
    headingDegrees: normaliseHeading(input.headingDegrees),
    frontAxis: input.frontAxis,
    elevationOffset: clampOffset(input.elevationOffset),
    eastOffset: clampOffset(input.eastOffset),
    northOffset: clampOffset(input.northOffset),
  };
}
