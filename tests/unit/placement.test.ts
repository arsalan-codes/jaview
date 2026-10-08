import { describe, expect, it } from "vitest";

import {
  DEFAULT_PLACEMENT,
  PLACE_TRANSFORM_VERSION,
  clampOffset,
  clampScale,
  computePlacementMatrix,
  defaultAnchorFromBoundingBox,
  effectiveCoordinate,
  frontAxisCorrectionRadians,
  headingRadians,
  mercatorAnchor,
  normaliseHeading,
  placementFromRow,
  resolveAnchor,
  toModelBoundingBox,
  unitFactor,
  type Mat4,
  type ModelBoundingBox,
  type Placement,
} from "@/lib/map3d/placement";

const BOX: ModelBoundingBox = {
  min: [0, 0, 0],
  max: [10, 4, 6],
};

/** Mercator coordinate of a property at 1 m per map unit. */
const MERCATOR = { x: 0.5, y: 0.5, z: 0 };
const K = 1; // metersToMercator

function placementOf(overrides: Partial<Placement> = {}): Placement {
  return {
    ...DEFAULT_PLACEMENT,
    anchorPoint: [0, 0, 0],
    transformVersion: PLACE_TRANSFORM_VERSION,
    ...overrides,
  };
}

/** Apply a column-major 4×4 matrix to a point. */
function apply(m: Mat4, p: [number, number, number]): [number, number, number] {
  const [x, y, z] = p;
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

describe("defaultAnchorFromBoundingBox", () => {
  it("uses the floor centre: centre X/Z, minimum Y", () => {
    expect(defaultAnchorFromBoundingBox(BOX)).toEqual([5, 0, 3]);
  });
});

describe("primitives", () => {
  it("converts units", () => {
    expect(unitFactor("meter")).toBe(1);
    expect(unitFactor("centimeter")).toBe(0.01);
    expect(unitFactor("millimeter")).toBe(0.001);
  });

  it("maps heading degrees to radians", () => {
    expect(headingRadians(0)).toBeCloseTo(0);
    expect(headingRadians(180)).toBeCloseTo(Math.PI);
  });

  it("corrects each declared front axis onto +Z", () => {
    expect(frontAxisCorrectionRadians("auto")).toBeCloseTo(0);
    expect(frontAxisCorrectionRadians("north")).toBeCloseTo(0);
    expect(frontAxisCorrectionRadians("south")).toBeCloseTo(Math.PI);
    expect(frontAxisCorrectionRadians("east")).toBeCloseTo(-Math.PI / 2);
    expect(frontAxisCorrectionRadians("west")).toBeCloseTo(Math.PI / 2);
  });

  it("resolves the anchor from the bbox, origin or a manual point", () => {
    expect(resolveAnchor({ anchorType: "bbox-center", anchorPoint: [0, 0, 0] }, BOX)).toEqual([5, 0, 3]);
    expect(resolveAnchor({ anchorType: "origin", anchorPoint: [9, 9, 9] }, BOX)).toEqual([0, 0, 0]);
    expect(resolveAnchor({ anchorType: "manual", anchorPoint: [1, 2, 3] }, BOX)).toEqual([1, 2, 3]);
    // bbox-center without a box falls back to the manual point.
    expect(resolveAnchor({ anchorType: "bbox-center", anchorPoint: [1, 2, 3] }, null)).toEqual([1, 2, 3]);
  });

  it("normalises headings and clamps scales and offsets", () => {
    expect(normaliseHeading(370)).toBeCloseTo(10);
    expect(normaliseHeading(-10)).toBeCloseTo(350);
    expect(clampScale(0)).toBe(1);
    expect(clampScale(5000)).toBe(1000);
    expect(clampScale(2)).toBe(2);
    expect(clampOffset(Number.NaN)).toBe(0);
    expect(clampOffset(50_000)).toBe(10_000);
  });
});

describe("mercatorAnchor", () => {
  it("applies east/north/elevation offsets in map units", () => {
    const anchor = mercatorAnchor(MERCATOR, K, {
      eastOffset: 3,
      northOffset: 2,
      elevationOffset: 1,
    });
    // East adds to x; north subtracts from y (y grows south);
    // elevation adds to z.
    expect(anchor).toEqual({ x: 0.5 + 3, y: 0.5 - 2, z: 0 + 1 });
  });
});

describe("computePlacementMatrix", () => {
  it("lands the anchor point exactly on the geographic anchor", () => {
    const placement = placementOf({
      eastOffset: 4,
      northOffset: 5,
      elevationOffset: 6,
    });
    const matrix = computePlacementMatrix({
      placement,
      mercator: MERCATOR,
      metersToMercator: K,
      boundingBox: BOX,
    });
    const anchor = defaultAnchorFromBoundingBox(BOX);
    const landed = apply(matrix, anchor);
    expect(landed[0]).toBeCloseTo(MERCATOR.x + 4);
    expect(landed[1]).toBeCloseTo(MERCATOR.y - 5);
    expect(landed[2]).toBeCloseTo(MERCATOR.z + 6);
  });

  it("points the model front north at heading 0", () => {
    const matrix = computePlacementMatrix({
      placement: placementOf(),
      mercator: MERCATOR,
      metersToMercator: K,
      boundingBox: BOX,
    });
    const anchor = defaultAnchorFromBoundingBox(BOX);
    // One model-meter ahead of the anchor along the model's +Z.
    const ahead = apply(matrix, [anchor[0], anchor[1], anchor[2] + 1]);
    // North is −y in mercator; the point sits 1 m north.
    expect(ahead[0]).toBeCloseTo(MERCATOR.x);
    expect(ahead[1]).toBeCloseTo(MERCATOR.y - 1);
  });

  it("rotates the front clockwise with the heading", () => {
    const anchor = defaultAnchorFromBoundingBox(BOX);
    const ahead = (heading: number): [number, number, number] => {
      const matrix = computePlacementMatrix({
        placement: placementOf({ headingDegrees: heading }),
        mercator: MERCATOR,
        metersToMercator: K,
        boundingBox: BOX,
      });
      return apply(matrix, [anchor[0], anchor[1], anchor[2] + 1]);
    };
    // 90° → east (+x)
    expect(ahead(90)[0]).toBeCloseTo(MERCATOR.x + 1);
    expect(ahead(90)[1]).toBeCloseTo(MERCATOR.y);
    // 180° → south (+y)
    expect(ahead(180)[1]).toBeCloseTo(MERCATOR.y + 1);
    // 270° → west (−x)
    expect(ahead(270)[0]).toBeCloseTo(MERCATOR.x - 1);
  });

  it("honours the declared front axis", () => {
    const anchor = defaultAnchorFromBoundingBox(BOX);
    // front = "east": the model's +X axis is its front, so a
    // point 1 m along +X must land north at heading 0.
    const matrix = computePlacementMatrix({
      placement: placementOf({ frontAxis: "east" }),
      mercator: MERCATOR,
      metersToMercator: K,
      boundingBox: BOX,
    });
    const front = apply(matrix, [anchor[0] + 1, anchor[1], anchor[2]]);
    expect(front[1]).toBeCloseTo(MERCATOR.y - 1);
  });

  it("applies the user scale exactly once", () => {
    const anchor = defaultAnchorFromBoundingBox(BOX);
    const matrix = computePlacementMatrix({
      placement: placementOf({ scale: 2 }),
      mercator: MERCATOR,
      metersToMercator: K,
      boundingBox: BOX,
    });
    const ahead = apply(matrix, [anchor[0], anchor[1], anchor[2] + 1]);
    // 2× scale → the model-meter is now 2 map-meters north.
    expect(ahead[1]).toBeCloseTo(MERCATOR.y - 2);
  });

  it("applies the unit correction exactly once", () => {
    const anchor = defaultAnchorFromBoundingBox(BOX);
    const matrix = computePlacementMatrix({
      placement: placementOf({ unitCorrection: "centimeter" }),
      mercator: MERCATOR,
      metersToMercator: K,
      boundingBox: BOX,
    });
    const ahead = apply(matrix, [anchor[0], anchor[1], anchor[2] + 1]);
    // 1 file-centimeter = 0.01 m → 0.01 map-meters north.
    expect(ahead[1]).toBeCloseTo(MERCATOR.y - 0.01, 6);
  });

  it("keeps the elevation offset separate from geographic altitude", () => {
    // A raised elevation offset lifts the model without moving
    // its horizontal position.
    const matrix = computePlacementMatrix({
      placement: placementOf({ elevationOffset: 7 }),
      mercator: { ...MERCATOR, z: 10 },
      metersToMercator: K,
      boundingBox: BOX,
    });
    const anchor = defaultAnchorFromBoundingBox(BOX);
    const landed = apply(matrix, anchor);
    expect(landed[2]).toBeCloseTo(10 + 7);
    expect(landed[0]).toBeCloseTo(MERCATOR.x);
  });
});

describe("effectiveCoordinate", () => {
  it("reports the property coordinate after east/north offsets", () => {
    // At mercator x=0.5 the lng is 0; at y=0.5 the lat is 0.
    const base = effectiveCoordinate(MERCATOR, K, { eastOffset: 0, northOffset: 0 });
    expect(base.lng).toBeCloseTo(0, 3);
    expect(base.lat).toBeCloseTo(0, 3);

    const moved = effectiveCoordinate(MERCATOR, K, { eastOffset: 1, northOffset: 1 });
    // 1 m east at the equator ≈ 1 / 40075017 of a degree of lng.
    expect(moved.lng).toBeGreaterThan(base.lng);
    // 1 m north → a slightly larger latitude.
    expect(moved.lat).toBeGreaterThan(base.lat);
  });
});

describe("placementFromRow", () => {
  it("rebuilds the contract from a persisted row", () => {
    expect(
      placementFromRow({
        anchorType: "manual",
        anchorPoint: [1, 2, 3],
        unitCorrection: "centimeter",
        scale: 2,
        headingDegrees: 375,
        frontAxis: "west",
        elevationOffset: 1.5,
        eastOffset: -4,
        northOffset: 7,
        transformVersion: 1,
      }),
    ).toEqual({
      anchorType: "manual",
      anchorPoint: [1, 2, 3],
      unitCorrection: "centimeter",
      scale: 2,
      headingDegrees: 15,
      frontAxis: "west",
      elevationOffset: 1.5,
      eastOffset: -4,
      northOffset: 7,
      transformVersion: 1,
    });
  });

  it("falls back to defaults on junk instead of throwing", () => {
    const rebuilt = placementFromRow({
      anchorType: "diagonal",
      anchorPoint: "not-an-array",
      unitCorrection: "furlong",
      scale: Number.POSITIVE_INFINITY,
      headingDegrees: Number.NaN,
      frontAxis: "sideways",
      elevationOffset: Number.NaN,
      eastOffset: 1e9,
      northOffset: -1e9,
    });

    expect(rebuilt.anchorType).toBe("bbox-center");
    expect(rebuilt.anchorPoint).toEqual([0, 0, 0]);
    expect(rebuilt.unitCorrection).toBe("meter");
    expect(rebuilt.frontAxis).toBe("auto");
    expect(rebuilt.scale).toBe(1);
    // The heading guard matters most: NaN here would poison the matrix.
    expect(rebuilt.headingDegrees).toBe(0);
    expect(rebuilt.elevationOffset).toBe(0);
    expect(rebuilt.eastOffset).toBe(10_000);
    expect(rebuilt.northOffset).toBe(-10_000);
    expect(rebuilt.transformVersion).toBe(PLACE_TRANSFORM_VERSION);
  });
});

describe("toModelBoundingBox", () => {
  it("accepts a JSON bounding box", () => {
    expect(toModelBoundingBox({ min: [0, 1, 2], max: [3, 4, 5] })).toEqual({
      min: [0, 1, 2],
      max: [3, 4, 5],
    });
  });

  it("rejects malformed boxes rather than rendering garbage", () => {
    expect(toModelBoundingBox(null)).toBeNull();
    expect(toModelBoundingBox("box")).toBeNull();
    expect(toModelBoundingBox({ min: [0, 0], max: [1, 2, 3] })).toBeNull();
    expect(toModelBoundingBox({ min: [0, "0", 0], max: [1, 2, 3] })).toBeNull();
    expect(toModelBoundingBox({ min: [0, NaN, 0], max: [1, 2, 3] })).toBeNull();
    expect(toModelBoundingBox({ min: [0, 0, 0] })).toBeNull();
  });
});
