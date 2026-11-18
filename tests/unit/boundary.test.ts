import { describe, expect, it } from "vitest";

import {
  MAX_BOUNDARY_POINTS,
  boundaryAreaSquareMetres,
  boundaryCentroid,
  boundaryPin,
  boundaryPolygonFeature,
  followPinWithBoundary,
  parseBoundary,
  sameCoordinate,
  translateBoundary,
  type BoundaryPoint,
} from "@/lib/geo/boundary";
import { boundarySchema } from "@/validations/property";

/**
 * A ~۱۰۰×۹۰ metre plot in Tehran. Kept in one place so every helper is
 * exercised against the same realistic footprint.
 */
const square: BoundaryPoint[] = [
  [51.4000, 35.7000],
  [51.4011, 35.7000],
  [51.4011, 35.7009],
  [51.4000, 35.7009],
];

describe("parseBoundary", () => {
  it("returns a fresh, valid ring", () => {
    const parsed = parseBoundary(square);
    expect(parsed).toEqual(square);
    expect(parsed).not.toBe(square);
  });

  it("rejects anything that is not an array", () => {
    expect(parseBoundary(null)).toBeNull();
    expect(parseBoundary(undefined)).toBeNull();
    expect(parseBoundary({ type: "Polygon" })).toBeNull();
    expect(parseBoundary("51,35")).toBeNull();
  });

  it("rejects malformed or out-of-range points", () => {
    expect(parseBoundary([[51.4, 35.7]])).toBeNull();
    expect(parseBoundary([[51.4, 35.7, 10], ...square])).toBeNull();
    expect(parseBoundary([["51.4", 35.7], ...square])).toBeNull();
    expect(parseBoundary([[181, 35.7], ...square])).toBeNull();
    expect(parseBoundary([[51.4, 91], ...square])).toBeNull();
    expect(parseBoundary([[Number.NaN, 35.7], ...square])).toBeNull();
  });

  it("drops duplicate consecutive corners and a redundant closing point", () => {
    const withClosers = [square[0], square[0], ...square.slice(1), square[0]];
    expect(parseBoundary(withClosers)).toEqual(square);
  });

  it("rejects rings with fewer than three distinct corners", () => {
    expect(parseBoundary([[51.4, 35.7], [51.401, 35.7005]])).toBeNull();
    expect(
      parseBoundary([
        [51.4, 35.7],
        [51.4, 35.7],
        [51.4, 35.7],
      ]),
    ).toBeNull();
  });

  it("rejects collinear (zero-area) rings", () => {
    expect(
      parseBoundary([
        [51.4, 35.7],
        [51.401, 35.7],
        [51.402, 35.7],
      ]),
    ).toBeNull();
  });

  it("rejects rings over the corner limit", () => {
    const tooMany = Array.from({ length: MAX_BOUNDARY_POINTS + 1 }, (_, index) => [
      51.4 + index * 0.0001,
      35.7 + (index % 2) * 0.0001,
    ]) as BoundaryPoint[];
    expect(parseBoundary(tooMany)).toBeNull();
  });
});

describe("boundaryAreaSquareMetres", () => {
  it("approximates a real plot to within a percent", () => {
    const area = boundaryAreaSquareMetres(square);
    // 0.0011° lng ≈ 99 m, 0.0009° lat ≈ 100 m ⇒ ≈ 9 900 m².
    expect(area).toBeGreaterThan(9_500);
    expect(area).toBeLessThan(10_500);
  });

  it("is degenerate for a line and empty input", () => {
    expect(boundaryAreaSquareMetres([])).toBe(0);
    expect(
      boundaryAreaSquareMetres([
        [51.4, 35.7],
        [51.401, 35.7],
      ]),
    ).toBe(0);
    expect(
      boundaryAreaSquareMetres([
        [51.4, 35.7],
        [51.401, 35.7],
        [51.402, 35.7],
      ]),
    ).toBeLessThan(0.01);
  });

  it("is orientation-independent", () => {
    expect(boundaryAreaSquareMetres([...square].reverse())).toBeCloseTo(
      boundaryAreaSquareMetres(square),
      3,
    );
  });
});

describe("boundaryCentroid", () => {
  it("puts a rectangle's centre at its middle", () => {
    const centroid = boundaryCentroid(square);
    expect(centroid).not.toBeNull();
    expect(centroid![0]).toBeCloseTo(51.40055, 6);
    expect(centroid![1]).toBeCloseTo(35.70045, 6);
  });

  it("handles an L-shape without leaving the plot", () => {
    const lShape: BoundaryPoint[] = [
      [51.4, 35.7],
      [51.402, 35.7],
      [51.402, 35.701],
      [51.401, 35.701],
      [51.401, 35.702],
      [51.4, 35.702],
    ];
    const centroid = boundaryCentroid(lShape)!;
    expect(centroid[0]).toBeGreaterThan(51.4);
    expect(centroid[0]).toBeLessThan(51.402);
    expect(centroid[1]).toBeGreaterThan(35.7);
    expect(centroid[1]).toBeLessThan(35.702);
  });

  it("returns null for an empty ring and the point for one corner", () => {
    expect(boundaryCentroid([])).toBeNull();
    expect(boundaryCentroid([[51.4, 35.7]])).toEqual([51.4, 35.7]);
  });

  it("falls back to the vertex average for zero-area rings", () => {
    expect(
      boundaryCentroid([
        [51.4, 35.7],
        [51.401, 35.7],
        [51.402, 35.7],
      ]),
    ).toEqual([51.401, 35.7]);
  });
});

describe("translateBoundary", () => {
  it("moves every corner and keeps the area", () => {
    const moved = translateBoundary(square, 0.001, -0.0005);
    expect(moved).toHaveLength(square.length);
    moved.forEach(([lng, lat], index) => {
      expect(lng).toBeCloseTo(square[index][0] + 0.001, 9);
      expect(lat).toBeCloseTo(square[index][1] - 0.0005, 9);
    });
    // Spherical area varies negligibly with latitude; a 200 m move must
    // not change the plot size by more than a rounding error.
    const delta = Math.abs(
      boundaryAreaSquareMetres(moved) - boundaryAreaSquareMetres(square),
    );
    expect(delta).toBeLessThan(1);
  });

  it("keeps the centroid translated by the same delta", () => {
    const moved = translateBoundary(square, 0.002, 0.001);
    const before = boundaryCentroid(square)!;
    const after = boundaryCentroid(moved)!;
    expect(after[0]).toBeCloseTo(before[0] + 0.002, 9);
    expect(after[1]).toBeCloseTo(before[1] + 0.001, 9);
  });
});

describe("boundaryPin", () => {
  it("moves the pin to the ring's centroid", () => {
    const centroid = boundaryCentroid(square)!;
    expect(boundaryPin(square, 35.1, 51.1)).toEqual({
      latitude: centroid[1],
      longitude: centroid[0],
    });
  });

  it("derives coordinates for a ring sent without a pin", () => {
    const pin = boundaryPin(square, null, null);
    expect(pin.latitude).toBeCloseTo(35.70045, 5);
    expect(pin.longitude).toBeCloseTo(51.40055, 5);
  });

  it("leaves the supplied pin alone when there is no ring", () => {
    expect(boundaryPin(null, 35.7, 51.4)).toEqual({
      latitude: 35.7,
      longitude: 51.4,
    });
    expect(boundaryPin(undefined, null, null)).toEqual({
      latitude: null,
      longitude: null,
    });
    expect(boundaryPin([[51.4, 35.7]], 35.7, 51.4)).toEqual({
      latitude: 35.7,
      longitude: 51.4,
    });
  });
});

describe("sameCoordinate", () => {
  it("ignores floating-point noise but sees a real move", () => {
    expect(sameCoordinate(35.7, 35.7 + 1e-12)).toBe(true);
    expect(sameCoordinate(35.7, 35.7001)).toBe(false);
    expect(sameCoordinate(null, null)).toBe(true);
    expect(sameCoordinate(null, 35.7)).toBe(false);
  });
});

describe("followPinWithBoundary", () => {
  const centroid = boundaryCentroid(square)!;
  const previousPin = { latitude: centroid[1], longitude: centroid[0] };

  it("translates the ring by the same delta as the pin", () => {
    const nextPin = {
      latitude: previousPin.latitude + 0.001,
      longitude: previousPin.longitude - 0.002,
    };
    const moved = followPinWithBoundary(square, previousPin, nextPin);
    expect(moved).not.toBeNull();
    expect(moved).toHaveLength(square.length);
    for (let i = 0; i < square.length; i += 1) {
      expect(moved![i][0]).toBeCloseTo(square[i][0] - 0.002, 12);
      expect(moved![i][1]).toBeCloseTo(square[i][1] + 0.001, 12);
    }
  });

  it("does nothing when the ring already followed the pin", () => {
    const nextPin = {
      latitude: previousPin.latitude + 0.001,
      longitude: previousPin.longitude - 0.002,
    };
    const moved = followPinWithBoundary(square, previousPin, nextPin)!;
    expect(followPinWithBoundary(moved, previousPin, nextPin)).toBeNull();
  });

  it("does nothing without a usable ring, anchor or movement", () => {
    const nextPin = { latitude: 35.701, longitude: 51.401 };
    expect(followPinWithBoundary(null, previousPin, nextPin)).toBeNull();
    expect(followPinWithBoundary(undefined, previousPin, nextPin)).toBeNull();
    expect(
      followPinWithBoundary(square.slice(0, 2), previousPin, nextPin),
    ).toBeNull();
    expect(followPinWithBoundary(square, null, nextPin)).toBeNull();
    expect(followPinWithBoundary(square, previousPin, previousPin)).toBeNull();
    expect(
      followPinWithBoundary(square, previousPin, {
        latitude: Number.NaN,
        longitude: nextPin.longitude,
      }),
    ).toBeNull();
  });

  it("does nothing when the ring has no area", () => {
    const line: BoundaryPoint[] = [
      [51.4, 35.7],
      [51.401, 35.7],
      [51.402, 35.7],
    ];
    expect(
      followPinWithBoundary(line, { latitude: 35.7, longitude: 51.401 }, {
        latitude: 35.701,
        longitude: 51.401,
      }),
    ).toBeNull();
  });
});

describe("boundaryPolygonFeature", () => {
  it("closes an open ring exactly once", () => {
    const geometry = boundaryPolygonFeature(square).geometry;
    const ring = geometry.coordinates[0];
    expect(ring).toHaveLength(square.length + 1);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
  });

  it("does not double-close an already closed ring", () => {
    const closed = [...square, square[0]] as BoundaryPoint[];
    expect(boundaryPolygonFeature(closed).geometry.coordinates[0]).toHaveLength(
      closed.length,
    );
  });
});

describe("boundarySchema", () => {
  it("accepts a realistic ring", () => {
    expect(boundarySchema.safeParse(square).success).toBe(true);
  });

  it("rejects too few corners and flat rings", () => {
    expect(
      boundarySchema.safeParse([
        [51.4, 35.7],
        [51.401, 35.7],
      ]).success,
    ).toBe(false);
    expect(
      boundarySchema.safeParse([
        [51.4, 35.7],
        [51.401, 35.7],
        [51.402, 35.7],
      ]).success,
    ).toBe(false);
  });

  it("rejects strings and out-of-range coordinates", () => {
    expect(
      boundarySchema.safeParse([["51.4", 35.7], ...square]).success,
    ).toBe(false);
    expect(boundarySchema.safeParse([[190, 35.7], ...square]).success).toBe(
      false,
    );
  });
});
