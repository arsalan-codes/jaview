import { afterEach, describe, expect, it } from "vitest";

import {
  isServiceAreaCoordinate,
  isValidWgs84,
  resetServiceAreaCache,
  serviceAreaBounds,
} from "@/lib/service-area";
import {
  locationUpdateSchema,
  normalisePlacement,
  placementSchema,
} from "@/validations/placement";
import { createPropertySchema } from "@/validations/property";

const ENV_KEYS = [
  "SERVICE_AREA_MIN_LAT",
  "SERVICE_AREA_MAX_LAT",
  "SERVICE_AREA_MIN_LNG",
  "SERVICE_AREA_MAX_LNG",
] as const;

afterEach(() => {
  for (const key of ENV_KEYS) delete process.env[key];
  resetServiceAreaCache();
});

function setBounds(minLat: number, maxLat: number, minLng: number, maxLng: number) {
  process.env.SERVICE_AREA_MIN_LAT = String(minLat);
  process.env.SERVICE_AREA_MAX_LAT = String(maxLat);
  process.env.SERVICE_AREA_MIN_LNG = String(minLng);
  process.env.SERVICE_AREA_MAX_LNG = String(maxLng);
  resetServiceAreaCache();
}

/* ------------------------------------------------------------------ */

describe("service-area", () => {
  it("allows any valid WGS84 point when unconfigured", () => {
    expect(serviceAreaBounds()).toBeNull();
    expect(isValidWgs84(35.7, 51.4)).toBe(true);
    expect(isServiceAreaCoordinate(35.7, 51.4)).toBe(true);
    expect(isServiceAreaCoordinate(-33.9, 151.2)).toBe(true);
  });

  it("rejects non-finite and out-of-range coordinates", () => {
    expect(isValidWgs84(Number.NaN, 0)).toBe(false);
    expect(isValidWgs84(Number.POSITIVE_INFINITY, 0)).toBe(false);
    expect(isValidWgs84(91, 0)).toBe(false);
    expect(isValidWgs84(0, 181)).toBe(false);
  });

  it("restricts to the configured rectangle", () => {
    setBounds(25, 40, 44, 63);
    expect(serviceAreaBounds()).toEqual({ minLat: 25, maxLat: 40, minLng: 44, maxLng: 63 });
    expect(isServiceAreaCoordinate(35.7, 51.4)).toBe(true);
    expect(isServiceAreaCoordinate(41, 51.4)).toBe(false); // too far north
    expect(isServiceAreaCoordinate(35.7, 64)).toBe(false); // too far east
  });

  it("ignores a partially configured (invalid) rectangle", () => {
    process.env.SERVICE_AREA_MIN_LAT = "25";
    resetServiceAreaCache();
    expect(serviceAreaBounds()).toBeNull();
    expect(isServiceAreaCoordinate(35.7, 51.4)).toBe(true);
  });
});

/* ------------------------------------------------------------------ */

describe("locationUpdateSchema", () => {
  it("accepts coordinates with confirmation", () => {
    const result = locationUpdateSchema.safeParse({
      latitude: 35.7,
      longitude: 51.4,
      locationConfirmed: true,
    });
    expect(result.success).toBe(true);
  });

  it("accepts no coordinates when unconfirmed", () => {
    const result = locationUpdateSchema.safeParse({
      latitude: null,
      longitude: null,
      locationConfirmed: false,
    });
    expect(result.success).toBe(true);
  });

  it("rejects confirmation without coordinates", () => {
    const result = locationUpdateSchema.safeParse({
      latitude: null,
      longitude: null,
      locationConfirmed: true,
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-finite coordinates", () => {
    for (const latitude of [Number.NaN, Number.POSITIVE_INFINITY, -Number.MAX_VALUE * 2]) {
      const result = locationUpdateSchema.safeParse({
        latitude,
        longitude: 51.4,
        locationConfirmed: false,
      });
      expect(result.success).toBe(false);
    }
  });

  it("rejects out-of-range coordinates", () => {
    expect(
      locationUpdateSchema.safeParse({
        latitude: 91,
        longitude: 51.4,
        locationConfirmed: false,
      }).success,
    ).toBe(false);
    expect(
      locationUpdateSchema.safeParse({
        latitude: 35.7,
        longitude: 181,
        locationConfirmed: false,
      }).success,
    ).toBe(false);
  });

  it("enforces the configured service area", () => {
    setBounds(25, 40, 44, 63);
    expect(
      locationUpdateSchema.safeParse({
        latitude: 35.7,
        longitude: 51.4,
        locationConfirmed: true,
      }).success,
    ).toBe(true);
    expect(
      locationUpdateSchema.safeParse({
        latitude: 48.8,
        longitude: 2.35,
        locationConfirmed: true,
      }).success,
    ).toBe(false);
  });
});

/* ------------------------------------------------------------------ */

describe("placementSchema", () => {
  const valid = { assetId: "asset_1" };

  it("applies the documented defaults", () => {
    const parsed = placementSchema.parse(valid);
    expect(parsed).toMatchObject({
      assetId: "asset_1",
      version: 0,
      anchorType: "bbox-center",
      anchorPoint: [0, 0, 0],
      unitCorrection: "meter",
      scale: 1,
      headingDegrees: 0,
      frontAxis: "auto",
      elevationOffset: 0,
      eastOffset: 0,
      northOffset: 0,
    });
  });

  it("rejects a non-positive or non-finite scale", () => {
    expect(placementSchema.safeParse({ ...valid, scale: 0 }).success).toBe(false);
    expect(placementSchema.safeParse({ ...valid, scale: -2 }).success).toBe(false);
    expect(placementSchema.safeParse({ ...valid, scale: Number.NaN }).success).toBe(false);
    expect(placementSchema.safeParse({ ...valid, scale: 1001 }).success).toBe(false);
  });

  it("rejects a non-finite heading", () => {
    expect(
      placementSchema.safeParse({ ...valid, headingDegrees: Number.NaN }).success,
    ).toBe(false);
    expect(
      placementSchema.safeParse({ ...valid, headingDegrees: Number.POSITIVE_INFINITY })
        .success,
    ).toBe(false);
  });

  it("rejects offsets outside the allowed range", () => {
    expect(placementSchema.safeParse({ ...valid, eastOffset: 10_001 }).success).toBe(false);
    expect(placementSchema.safeParse({ ...valid, northOffset: -10_001 }).success).toBe(false);
    expect(placementSchema.safeParse({ ...valid, elevationOffset: 20_000 }).success).toBe(false);
  });

  it("validates the version counter as a non-negative integer", () => {
    expect(placementSchema.safeParse({ ...valid, version: -1 }).success).toBe(false);
    expect(placementSchema.safeParse({ ...valid, version: 1.5 }).success).toBe(false);
    expect(placementSchema.safeParse({ ...valid, version: 4 }).success).toBe(true);
  });

  it("rejects an empty asset id", () => {
    expect(placementSchema.safeParse({ assetId: "" }).success).toBe(false);
  });
});

describe("normalisePlacement", () => {
  it("wraps headings into [0, 360) and clamps scale and offsets", () => {
    const parsed = placementSchema.parse({
      assetId: "a",
      headingDegrees: 370,
      scale: 2,
      eastOffset: 5,
      northOffset: -5,
      elevationOffset: 3,
    });
    const result = normalisePlacement(parsed);
    expect(result.headingDegrees).toBeCloseTo(10);
    expect(result.scale).toBe(2);
    expect(result.eastOffset).toBe(5);
    expect(result.northOffset).toBe(-5);
    expect(result.elevationOffset).toBe(3);
  });

  it("falls back to a safe scale when given a non-positive one", () => {
    const parsed = placementSchema.parse({ assetId: "a", scale: 1 });
    const result = normalisePlacement({ ...parsed, scale: 0 });
    expect(result.scale).toBe(1);
  });
});

/* ------------------------------------------------------------------ */

describe("createPropertySchema — publish gate", () => {
  const base = {
    title: "آپارتمان تست برای بررسی دروازه انتشار تهران",
    transactionType: "SALE" as const,
    propertyType: "APARTMENT" as const,
    provinceId: "p1",
    cityId: "c1",
    area: 80,
    price: 1_000_000,
    amenityIds: [] as string[],
    images: [{ url: "/x.webp", isPrimary: true }],
  };

  it("blocks PENDING submission while the location is unconfirmed", () => {
    const result = createPropertySchema.safeParse({
      ...base,
      latitude: 35.7,
      longitude: 51.4,
      locationConfirmed: false,
      submitAs: "PENDING",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) => issue.path.includes("locationConfirmed")),
      ).toBe(true);
    }
  });

  it("allows PENDING submission once the location is confirmed", () => {
    const result = createPropertySchema.safeParse({
      ...base,
      latitude: 35.7,
      longitude: 51.4,
      locationConfirmed: true,
      submitAs: "PENDING",
    });
    expect(result.success).toBe(true);
  });

  it("allows a DRAFT without confirmation", () => {
    const result = createPropertySchema.safeParse({
      ...base,
      latitude: null,
      longitude: null,
      locationConfirmed: false,
      submitAs: "DRAFT",
    });
    expect(result.success).toBe(true);
  });
});
