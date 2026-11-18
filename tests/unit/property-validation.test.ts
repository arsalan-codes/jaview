import { describe, expect, it } from "vitest";

import {
  createPropertySchema,
  detailsSchema,
  pricingSchema,
  pricingRefinement,
  propertyImagesSchema,
  searchSchema,
  updatePropertySchema,
} from "@/validations/property";
import { savedBuildingSchema } from "@/validations/saved-building";

const validBase = {
  title: "آپارتمان نوساز در سعادت‌آباد",
  transactionType: "SALE",
  propertyType: "APARTMENT",
  provinceId: "p1",
  cityId: "c1",
  area: 85,
  price: 4_500_000_000,
  images: [{ url: "/uploads/x.webp", isPrimary: true }],
  // submitAs defaults to PENDING, which now requires a confirmed
  // location (spec: publishing is blocked while it is unconfirmed).
  latitude: 35.7,
  longitude: 51.4,
  locationConfirmed: true,
};

describe("pricingRefinement", () => {
  it("requires price for SALE", () => {
    expect(
      pricingRefinement({ transactionType: "SALE", price: undefined }),
    ).toBe(false);
    expect(
      pricingRefinement({ transactionType: "SALE", price: 100 }),
    ).toBe(true);
  });

  it("requires deposit and rent for RENT", () => {
    expect(
      pricingRefinement({ transactionType: "RENT", deposit: 100, rent: 0 }),
    ).toBe(true);
    expect(
      pricingRefinement({ transactionType: "RENT", deposit: 0, rent: 100 }),
    ).toBe(false);
    expect(
      pricingRefinement({ transactionType: "RENT", deposit: 100 }),
    ).toBe(false);
  });

  it("requires deposit for MORTGAGE", () => {
    expect(
      pricingRefinement({ transactionType: "MORTGAGE", deposit: 50_000 }),
    ).toBe(true);
    expect(pricingRefinement({ transactionType: "MORTGAGE" })).toBe(false);
  });
});

describe("createPropertySchema", () => {
  it("accepts a valid payload", () => {
    const result = createPropertySchema.safeParse(validBase);
    expect(result.success).toBe(true);
  });

  it("rejects short titles", () => {
    const result = createPropertySchema.safeParse({
      ...validBase,
      title: "کوتاه",
    });
    expect(result.success).toBe(false);
  });

  it("rejects SALE without price", () => {
    const result = createPropertySchema.safeParse({
      ...validBase,
      price: undefined,
    });
    expect(result.success).toBe(false);
  });

  it("requires at least one image", () => {
    const result = createPropertySchema.safeParse({
      ...validBase,
      images: [],
    });
    expect(result.success).toBe(false);
  });

  it("rejects out-of-range and non-finite coordinates", () => {
    for (const coordinates of [
      { latitude: 91, longitude: 51.4 },
      { latitude: 35.7, longitude: 181 },
      { latitude: Number.POSITIVE_INFINITY, longitude: 51.4 },
      { latitude: 35.7, longitude: Number.NaN },
    ]) {
      expect(
        createPropertySchema.safeParse({ ...validBase, ...coordinates }).success,
      ).toBe(false);
    }
  });
});

describe("updatePropertySchema", () => {
  it("allows partial updates", () => {
    const result = updatePropertySchema.safeParse({ title: "عنوان جدید خوب" });
    expect(result.success).toBe(true);
  });
});

describe("searchSchema", () => {
  it("parses filter query params with Persian-friendly defaults", () => {
    const parsed = searchSchema.parse({
      transaction: "SALE",
      type: "APARTMENT",
      city: "tehran",
      page: "2",
      hasElevator: "1",
    });
    expect(parsed.transaction).toBe("SALE");
    expect(parsed.page).toBe(2);
    expect(parsed.hasElevator).toBe(true);
  });

  it("defaults page to 1 and ignores empty strings", () => {
    const parsed = searchSchema.parse({});
    expect(parsed.page).toBe(1);
  });
});

describe("Persian validation messages", () => {
  /**
   * Every user-facing message must be Persian — Zod's English defaults
   * ("Invalid input", "Too big: …") reach the UI as toasts through the
   * form's `toast.error(first.message)` path, so they must never exist.
   */
  function expectPersianOnly(
    result:
      | { success: true }
      | { success: false; error: { issues: Array<{ message: string }> } },
  ) {
    if (result.success) return;
    for (const issue of result.error.issues) {
      expect(issue.message).not.toMatch(/[A-Za-z]/);
      expect(issue.message.length).toBeGreaterThan(0);
    }
  }

  it("pricing fields never surface English messages", () => {
    expectPersianOnly(pricingSchema.safeParse({ price: "abc" }));
    expectPersianOnly(pricingSchema.safeParse({ deposit: "!!", rent: "x" }));
  });

  it("details fields never surface English messages (incl. unions)", () => {
    expectPersianOnly(
      detailsSchema.safeParse({
        area: "!!",
        bedrooms: "y",
        bathrooms: "z",
        parking: "w",
        floor: "q",
        totalFloors: "e",
        yearBuilt: "abc",
      }),
    );
  });

  it("property images never surface English messages", () => {
    expectPersianOnly(propertyImagesSchema.safeParse({ images: [{ url: "" }] }));
  });

  it("saved-building pins never surface English messages", () => {
    expectPersianOnly(
      savedBuildingSchema.safeParse({
        pinId: "",
        name: "",
        lng: "bad",
        lat: "x",
        height: "y",
        base: "z",
      }),
    );
  });
});
