import { z } from "zod";

/**
 * Property validation schemas — shared between the multi-step form and the
 * server. All money values are in **Tomans** and stored as-is.
 */

export const TRANSACTION_TYPE_VALUES = ["SALE", "RENT", "MORTGAGE"] as const;
export const PROPERTY_TYPE_VALUES = [
  "APARTMENT",
  "VILLA",
  "HOUSE",
  "OFFICE",
  "SHOP",
  "LAND",
  "COMMERCIAL",
] as const;

// ---------------------------------------------------------------------------
// Helpers: form fields arrive as strings (or empty strings) from inputs.
// ---------------------------------------------------------------------------

const optionalDecimal = z
  .union([z.literal(""), z.coerce.number()])
  .transform((value) => (value === "" ? null : value))
  .nullable()
  .optional();

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .optional();

// ---------------------------------------------------------------------------
// Step schemas (multi-step create/edit form)
// ---------------------------------------------------------------------------

export const baseInfoSchema = z.object({
  title: z
    .string()
    .trim()
    .min(10, "عنوان باید حداقل ۱۰ حرف باشد.")
    .max(120, "عنوان حداکثر ۱۲۰ حرف است."),
  transactionType: z.enum(TRANSACTION_TYPE_VALUES, {
    message: "نوع معامله را انتخاب کنید.",
  }),
  propertyType: z.enum(PROPERTY_TYPE_VALUES, {
    message: "نوع ملک را انتخاب کنید.",
  }),
  description: z
    .string()
    .trim()
    .max(5000, "توضیحات حداکثر ۵۰۰۰ حرف است.")
    .optional()
    .or(z.literal("")),
});

export const locationSchema = z.object({
  provinceId: z.string().min(1, "استان را انتخاب کنید."),
  cityId: z.string().min(1, "شهر را انتخاب کنید."),
  districtId: optionalText,
  neighborhoodId: optionalText,
  address: z.string().trim().max(300, "آدرس حداکثر ۳۰۰ حرف است.").optional().or(z.literal("")),
  latitude: optionalDecimal,
  longitude: optionalDecimal,
  /**
   * The uploader's explicit confirmation that the map pin is right.
   * Publishing (PENDING/PUBLISHED) is blocked until this is true —
   * see the refinement on `createPropertySchema`.
   */
  locationConfirmed: z.boolean().default(false),
});

export const detailsSchema = z.object({
  area: z.coerce
    .number({ message: "متراژ را وارد کنید." })
    .positive("متراژ باید بزرگ‌تر از صفر باشد.")
    .max(1_000_000, "متراژ نامعتبر است."),
  bedrooms: z.coerce
    .number()
    .int()
    .min(0, "تعداد اتاق نامعتبر است.")
    .max(30)
    .default(0),
  bathrooms: z.coerce.number().int().min(0).max(30).default(0),
  parking: z.coerce
    .number()
    .int()
    .min(0, "تعداد پارکینگ نامعتبر است.")
    .max(50)
    .default(0),
  floor: z
    .union([z.literal(""), z.coerce.number().int().min(0).max(200)])
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional(),
  totalFloors: z
    .union([z.literal(""), z.coerce.number().int().min(0).max(200)])
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional(),
  yearBuilt: z
    .union([z.literal(""), z.coerce.number().int().min(1300, "سال ساخت نامعتبر است.").max(1500, "سال ساخت نامعتبر است.")])
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional(),
});

export const pricingSchema = z.object({
  price: z.coerce
    .number()
    .min(0, "قیمت نمی‌تواند منفی باشد.")
    .max(999_999_999_999_999, "قیمت نامعتبر است.")
    .optional(),
  deposit: z.coerce
    .number()
    .min(0, "ودیعه نمی‌تواند منفی باشد.")
    .max(999_999_999_999_999, "ودیعه نامعتبر است.")
    .optional(),
  rent: z.coerce
    .number()
    .min(0, "اجاره نمی‌تواند منفی باشد.")
    .max(999_999_999_999_999, "اجاره نامعتبر است.")
    .optional(),
});

export const amenitiesSchema = z.object({
  hasElevator: z.boolean().default(false),
  hasStorage: z.boolean().default(false),
  hasBalcony: z.boolean().default(false),
  hasPool: z.boolean().default(false),
  isFurnished: z.boolean().default(false),
  amenityIds: z.array(z.string()).max(40).default([]),
});

export const propertyImagesSchema = z.object({
  images: z
    .array(
      z.object({
        url: z.string().min(1),
        key: z.string().optional(),
        alt: z.string().max(160).optional(),
        isPrimary: z.boolean().default(false),
      }),
    )
    .max(10, "حداکثر ۱۰ تصویر مجاز است.")
    .min(1, "حداقل یک تصویر برای آگهی الزامی است."),
});

/** Cross-field money rules depending on transaction type. */
export function pricingRefinement<
  T extends {
    transactionType: (typeof TRANSACTION_TYPE_VALUES)[number];
    price?: number;
    deposit?: number;
    rent?: number;
  },
>(data: T): boolean {
  if (data.transactionType === "SALE" && (!data.price || data.price <= 0)) {
    return false;
  }
  if (data.transactionType === "RENT") {
    if (!data.deposit || data.deposit <= 0) return false;
    if (data.rent === undefined || data.rent < 0) return false;
  }
  if (
    data.transactionType === "MORTGAGE" &&
    (!data.deposit || data.deposit <= 0)
  ) {
    return false;
  }
  return true;
}

const MONEY_MESSAGE = "برای این نوع معامله، مبلغ مربوطه الزامی است.";

/** Shared field shape — kept unrefined so `.partial()` works for updates. */
const propertyShape = {
  ...baseInfoSchema.shape,
  ...locationSchema.shape,
  ...detailsSchema.shape,
  ...pricingSchema.shape,
  ...amenitiesSchema.shape,
  images: propertyImagesSchema.shape.images,
  submitAs: z.enum(["DRAFT", "PENDING"]).default("PENDING"),
};

const propertyObject = z.object(propertyShape);

export const createPropertySchema = propertyObject
  .refine(pricingRefinement, {
    message: MONEY_MESSAGE,
    path: ["price"],
  })
  .refine(
    (data) => data.submitAs === "DRAFT" || data.locationConfirmed === true,
    {
      message: "برای ارسال آگهی، موقعیت ملک را روی نقشه تأیید کنید.",
      path: ["locationConfirmed"],
    },
  );

export type CreatePropertyInput = z.infer<typeof createPropertySchema>;

export const updatePropertySchema = propertyObject
  .partial()
  .extend({
    submitAs: z.enum(["DRAFT", "PENDING"]).optional(),
  });

export type UpdatePropertyInput = z.infer<typeof updatePropertySchema>;

// ---------------------------------------------------------------------------
// Search / filters (URL shareable — spec §35)
// ---------------------------------------------------------------------------

const booleanish = z
  .string()
  .optional()
  .transform((value) => {
    if (value === undefined || value === "") return undefined;
    return value === "1" || value === "true" || value === "yes";
  });

const queryNumber = z
  .string()
  .optional()
  .transform((value) => {
    if (value === undefined || value === "") return undefined;
    const n = Number(value);
    return Number.isFinite(n) ? n : undefined;
  });

export const searchSchema = z.object({
  q: z.string().trim().max(120).optional(),
  transaction: z.enum(TRANSACTION_TYPE_VALUES).optional(),
  type: z.enum(PROPERTY_TYPE_VALUES).optional(),
  province: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  district: z.string().trim().max(80).optional(),
  neighborhood: z.string().trim().max(80).optional(),
  minPrice: queryNumber,
  maxPrice: queryNumber,
  minArea: queryNumber,
  maxArea: queryNumber,
  bedrooms: queryNumber,
  parking: queryNumber,
  hasElevator: booleanish,
  hasStorage: booleanish,
  hasBalcony: booleanish,
  hasPool: booleanish,
  isFurnished: booleanish,
  yearMin: queryNumber,
  yearMax: queryNumber,
  featured: booleanish,
  sort: z
    .enum([
      "newest",
      "cheapest",
      "mostExpensive",
      "largestArea",
      "smallestArea",
      "mostViewed",
    ])
    .default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

export type SearchInput = z.infer<typeof searchSchema>;
