import { z } from "zod";

/**
 * Helpers shared by the property form and the
 * property detail components.
 */

/** Facility checkboxes shown in the form's amenities step. */
export const AMENITY_FILTER_KEYS = [
  { name: "hasElevator", label: "آسانسور" },
  { name: "hasStorage", label: "انباری" },
  { name: "hasBalcony", label: "بالکن" },
  { name: "hasPool", label: "استخر" },
  { name: "isFurnished", label: "مبله" },
] as const;

/** Re-exported for convenience in form components. */
export const propertyTypeSchema = z.string().optional();
