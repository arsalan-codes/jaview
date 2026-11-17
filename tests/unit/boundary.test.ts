import { describe, expect, it } from "vitest";

import {
  MAX_BOUNDARY_POINTS,
  boundaryAreaSquareMetres,
  boundaryCentroid,
  boundaryPolygonFeature,
  parseBoundary,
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
