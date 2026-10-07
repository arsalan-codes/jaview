import { describe, expect, it } from "vitest";
import type { Polygon } from "geojson";

import {
  deleteSavedBuildingSchema,
  savedBuildingSchema,
} from "@/validations/saved-building";
import {
  parsePins,
  serializePins,
  type PinnedBuilding,
} from "@/lib/map3d";
import { savedPinToPinnedBuilding } from "@/lib/saved-buildings-client";

/* ------------------------------------------------------------ savedBuilding */

const validPin = {
  pinId: "way/123456",
  name: "ساختمان آزمایشی",
  lng: 51.389,
  lat: 35.721,
  height: 24,
};

const polygon: Polygon = {
  type: "Polygon",
  coordinates: [
    [
      [51.38, 35.72],
      [51.39, 35.72],
      [51.39, 35.73],
      [51.38, 35.73],
      [51.38, 35.72],
    ],
  ],
};

describe("savedBuildingSchema", () => {
  it("accepts a minimal pin and applies defaults", () => {
    const parsed = savedBuildingSchema.parse(validPin);
    expect(parsed.kind).toBe("building");
    expect(parsed.base).toBe(0);
    expect(parsed.geometry).toBeNull();
    expect(parsed.note).toBeNull();
  });

  it("keeps a valid polygon footprint and a note", () => {
    const parsed = savedBuildingSchema.parse({
      ...validPin,
      kind: "property",
      base: 3.2,
      geometry: polygon,
      note: "  قیمت پیشنهادی ۴/۵ میلیارد  ",
    });
    expect(parsed.kind).toBe("property");
    expect(parsed.base).toBe(3.2);
    expect(parsed.geometry).toEqual(polygon);
    expect(parsed.note).toBe("قیمت پیشنهادی ۴/۵ میلیارد");
  });

  it("silently drops a malformed or non-polygon geometry", () => {
    const line = {
      type: "LineString",
      coordinates: [
        [51.38, 35.72],
        [51.39, 35.73],
      ],
    };
    expect(savedBuildingSchema.parse({ ...validPin, geometry: line }).geometry)
      .toBeNull();
    expect(
      savedBuildingSchema.parse({ ...validPin, geometry: { foo: "bar" } })
        .geometry,
    ).toBeNull();
    expect(
      savedBuildingSchema.parse({ ...validPin, geometry: null }).geometry,
    ).toBeNull();
  });

  it("coerces numeric strings (query/JSON clients)", () => {
    const parsed = savedBuildingSchema.parse({
      ...validPin,
      lng: "51.389",
      lat: "35.721",
      height: "40",
    });
    expect(parsed.lng).toBeCloseTo(51.389);
    expect(parsed.lat).toBeCloseTo(35.721);
    expect(parsed.height).toBe(40);
  });

  it("treats an empty note as null", () => {
    expect(
      savedBuildingSchema.parse({ ...validPin, note: "   " }).note,
    ).toBeNull();
    expect(savedBuildingSchema.parse({ ...validPin, note: null }).note).toBeNull();
    expect(
      savedBuildingSchema.parse({ ...validPin }).note,
    ).toBeNull();
  });

  it("rejects out-of-range coordinates and non-positive heights", () => {
    expect(
      savedBuildingSchema.safeParse({ ...validPin, lng: 181 }).success,
    ).toBe(false);
    expect(
      savedBuildingSchema.safeParse({ ...validPin, lat: -91 }).success,
    ).toBe(false);
    expect(
      savedBuildingSchema.safeParse({ ...validPin, height: 0 }).success,
    ).toBe(false);
    expect(
      savedBuildingSchema.safeParse({ ...validPin, height: -5 }).success,
    ).toBe(false);
    expect(
      savedBuildingSchema.safeParse({ ...validPin, height: 5000 }).success,
    ).toBe(false);
  });

  it("rejects empty ids/names and over-long notes", () => {
    expect(
      savedBuildingSchema.safeParse({ ...validPin, pinId: "  " }).success,
    ).toBe(false);
    expect(
      savedBuildingSchema.safeParse({ ...validPin, name: "" }).success,
    ).toBe(false);
    expect(
      savedBuildingSchema.safeParse({ ...validPin, note: "ن".repeat(501) })
        .success,
    ).toBe(false);
    expect(
      savedBuildingSchema.safeParse({ ...validPin, note: "ن".repeat(500) })
        .success,
    ).toBe(true);
    expect(
      savedBuildingSchema.safeParse({ ...validPin, kind: "villa" }).success,
    ).toBe(false);
  });
});

describe("deleteSavedBuildingSchema", () => {
  it("requires a pinId", () => {
    expect(deleteSavedBuildingSchema.parse({ pinId: "way/1" }).pinId).toBe(
      "way/1",
    );
    expect(deleteSavedBuildingSchema.safeParse({ pinId: "" }).success).toBe(
      false,
    );
    expect(deleteSavedBuildingSchema.safeParse({}).success).toBe(false);
  });
});

/* ------------------------------------------------------- note round-trip */

describe("pin note persistence round-trip", () => {
  const pin: PinnedBuilding = {
    id: "node/999",
    kind: "building",
    name: "برج نمونه",
    center: [51.4, 35.7],
    height: 90,
    base: 0,
    geometry: polygon,
    note: "بازدید شنبه ساعت ۱۰",
  };

  it("serialize → parse keeps the note, geometry and kind", () => {
    const restored = parsePins(serializePins([pin]));
    expect(restored).toHaveLength(1);
    expect(restored[0]).toEqual(pin);
  });

  it("parse drops blank notes, clamps long ones and ignores bad entries", () => {
    const restored = parsePins(
      JSON.stringify([
        { ...pin, note: "   " },
        { ...pin, id: "node/1000", note: "ن".repeat(600) },
        { id: "", center: [51, 35] },
        "garbage",
        { id: "node/1001", center: "not-a-position" },
      ]),
    );
    expect(restored).toHaveLength(2);
    expect(restored[0].note).toBeNull();
    expect(restored[1].note).toHaveLength(500);
  });

  it("parse never throws on malformed storage", () => {
    expect(parsePins(null)).toEqual([]);
    expect(parsePins(undefined)).toEqual([]);
    expect(parsePins("")).toEqual([]);
    expect(parsePins("{not json")).toEqual([]);
    expect(parsePins('"a string"')).toEqual([]);
    expect(parsePins('{"id":"x"}')).toEqual([]);
  });
});

/* ------------------------------------------------------ server DTO mapping */

describe("savedPinToPinnedBuilding", () => {
  it("maps a server DTO into a renderable pin", () => {
    const pin = savedPinToPinnedBuilding({
      pinId: "way/42",
      kind: "property",
      name: "آپارتمان نمونه",
      lng: 51.2,
      lat: 35.5,
      height: 30,
      base: 2,
      geometry: polygon,
      note: "یادداشت",
      updatedAt: "2026-10-06T12:00:00.000Z",
    });
    expect(pin).toEqual({
      id: "way/42",
      kind: "property",
      name: "آپارتمان نمونه",
      center: [51.2, 35.5],
      height: 30,
      base: 2,
      geometry: polygon,
      note: "یادداشت",
    });
  });

  it("maps a pin without footprint or note", () => {
    const pin = savedPinToPinnedBuilding({
      pinId: "property:abc",
      kind: "building",
      name: "بدون پی‌زمین",
      lng: 51,
      lat: 35,
      height: 8,
      base: 0,
      geometry: null,
      note: null,
      updatedAt: "2026-10-06T12:00:00.000Z",
    });
    expect(pin.geometry).toBeNull();
    expect(pin.note).toBeNull();
    expect(pin.center).toEqual([51, 35]);
  });
});
