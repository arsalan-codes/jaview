import { z } from "zod";

import {
  MAX_BOUNDARY_POINTS,
  MIN_BOUNDARY_AREA_M2,
  MIN_BOUNDARY_POINTS,
  boundaryAreaSquareMetres,
} from "@/lib/geo/boundary";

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

/**
 * A WGS84 coordinate typed into the form or sent by an API client.
 * Bounds and finiteness are checked here as well as in the placement
 * schema — `z.number()` alone happily accepts Infinity, which would
 * poison maps and distance maths downstream.
 */
const optionalCoordinate = (label: string, min: number, max: number) =>
  z
    .union([
      z.literal(""),
      z.coerce
        .number({ message: `${label} باید عدد باشد.` })
        .finite(`${label} باید عدد معتبر باشد.`)
        .min(min, `${label} خارج از محدوده مجاز است.`)
        .max(max, `${label} خارج از محدوده مجاز است.`),
    ])
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional();

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .optional();

/**
 * A hand-drawn footprint ring, `[lng, lat]` per corner. The server
 * re-checks bounds, point count and area — a client can be buggy or
 * hostile, and a malformed ring must never reach the map renderer.
 */
export const boundarySchema = z
  .array(
    z.tuple([
      z
        .number({ message: "طول جغرافیایی هر گوشه باید عدد باشد." })
        .finite("طول جغرافیایی هر گوشه باید عدد معتبر باشد.")
        .min(-180, "طول جغرافیایی خارج از محدوده مجاز است.")
        .max(180, "طول جغرافیایی خارج از محدوده مجاز است."),
      z
        .number({ message: "عرض جغرافیایی هر گوشه باید عدد باشد." })
        .finite("عرض جغرافیایی هر گوشه باید عدد معتبر باشد.")
        .min(-90, "عرض جغرافیایی خارج از محدوده مجاز است.")
        .max(90, "عرض جغرافیایی خارج از محدوده مجاز است."),
    ]),
    { message: "محدوده ملک معتبر نیست." },
  )
  .min(MIN_BOUNDARY_POINTS, "برای محدوده ملک حداقل سه گوشه لازم است.")
  .max(MAX_BOUNDARY_POINTS, "حداکثر ۶۰ گوشه برای محدوده مجاز است.")
  .superRefine((points, ctx) => {
    if (boundaryAreaSquareMetres(points) < MIN_BOUNDARY_AREA_M2) {
      ctx.addIssue({
        code: "custom",
        message:
          "محدوده ترسیم‌شده بسیار کوچک یا خطی است؛ سه گوشهٔ غیرهم‌راستا انتخاب کنید.",
      });
    }
  });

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
  latitude: optionalCoordinate("عرض جغرافیایی", -90, 90),
  longitude: optionalCoordinate("طول جغرافیایی", -180, 180),
  /**
   * Optional footprint highlight. Null clears a previously drawn ring;
   * omitted leaves it untouched on updates.
   */
  boundary: boundarySchema.nullable().optional(),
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
    .number({ message: "تعداد اتاق را عدد وارد کنید." })
    .int("تعداد اتاق نامعتبر است.")
    .min(0, "تعداد اتاق نامعتبر است.")
    .max(30, "تعداد اتاق حداکثر ۳۰ است.")
    .default(0),
  bathrooms: z.coerce
    .number({ message: "تعداد سرویس را عدد وارد کنید." })
    .int("تعداد سرویس نامعتبر است.")
    .min(0, "تعداد سرویس نامعتبر است.")
    .max(30, "تعداد سرویس حداکثر ۳۰ است.")
    .default(0),
  parking: z.coerce
    .number({ message: "تعداد پارکینگ را عدد وارد کنید." })
    .int("تعداد پارکینگ نامعتبر است.")
    .min(0, "تعداد پارکینگ نامعتبر است.")
    .max(50, "تعداد پارکینگ حداکثر ۵۰ است.")
    .default(0),
  floor: z
    .union(
      [
        z.literal(""),
        z.coerce
          .number({ message: "شماره طبقه را عدد وارد کنید." })
          .int("شماره طبقه نامعتبر است.")
          .min(0, "شماره طبقه نامعتبر است.")
          .max(200, "شماره طبقه حداکثر ۲۰۰ است."),
      ],
      { message: "شماره طبقه را عدد وارد کنید." },
    )
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional(),
  totalFloors: z
    .union(
      [
        z.literal(""),
        z.coerce
          .number({ message: "تعداد کل طبقات را عدد وارد کنید." })
          .int("تعداد کل طبقات نامعتبر است.")
          .min(0, "تعداد کل طبقات نامعتبر است.")
          .max(200, "تعداد کل طبقات حداکثر ۲۰۰ است."),
      ],
      { message: "تعداد کل طبقات را عدد وارد کنید." },
    )
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional(),
  yearBuilt: z
    .union(
      [
        z.literal(""),
        z.coerce
          .number({ message: "سال ساخت را عدد وارد کنید." })
          .int("سال ساخت نامعتبر است.")
          .min(1300, "سال ساخت نامعتبر است.")
          .max(1500, "سال ساخت نامعتبر است."),
      ],
      { message: "سال ساخت را عدد وارد کنید." },
    )
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional(),
});

export const pricingSchema = z.object({
  price: z.coerce
    .number({ message: "مبلغ واردشده معتبر نیست؛ قیمت را به عدد وارد کنید." })
    .min(0, "قیمت نمی‌تواند منفی باشد.")
    .max(999_999_999_999_999, "قیمت نامعتبر است.")
    .optional(),
  deposit: z.coerce
    .number({ message: "مبلغ واردشده معتبر نیست؛ ودیعه را به عدد وارد کنید." })
    .min(0, "ودیعه نمی‌تواند منفی باشد.")
    .max(999_999_999_999_999, "ودیعه نامعتبر است.")
    .optional(),
  rent: z.coerce
    .number({ message: "مبلغ واردشده معتبر نیست؛ اجاره را به عدد وارد کنید." })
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
  amenityIds: z.array(z.string()).max(40, "حداکثر ۴۰ امکان مجاز است.").default([]),
});

export const propertyImagesSchema = z.object({
  images: z
    .array(
      z.object({
        url: z.string().min(1, "آدرس تصویر الزامی است."),
        key: z.string().optional(),
        alt: z.string().max(160, "متن جایگزین حداکثر ۱۶۰ حرف است.").optional(),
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
