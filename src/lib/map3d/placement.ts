/**
 * Model placement transform — the single source of truth for
 * how a glTF model sits on the Earth.
 *
 * The registration form, the preview and the public property
 * page all run the same math through this module, so a model
 * the uploader approved is exactly the model visitors see.
 *
 * Contract (see the placement spec):
 *
 *   1. translate the anchor point to the model origin
 *   2. apply the unit correction (file units → meters)
 *   3. apply the user scale
 *   4. rotate so the declared "front" axis becomes +Z
 *   5. rotate by the heading (0 = front to north, clockwise)
 *   6. convert glTF axes (Y up, Z forward) to map axes
 *      (x east, y south, z up)
 *   7. translate to the property's mercator coordinate, plus
 *      the east/north and elevation offsets
 *
 * glTF → map is a +90° rotation about X: three's +Y (up)
 * becomes the map's +Z (up) and three's +Z (forward) becomes
 * the map's −Y (north).
 *
 * Everything here is plain Float64Array math with no three.js
 * import, so the contract is unit-testable in Node.
 */

/** Mercator anchor in map units (x, y, z). */
export type MercatorAnchor = {
  x: number;
  y: number;
  z: number;
};

export type FrontAxis = "auto" | "north" | "south" | "east" | "west";

export type UnitCorrection = "meter" | "centimeter" | "millimeter";

export type AnchorType = "bbox-center" | "origin" | "manual";

/** Model-space axis-aligned box in meters, Y up. */
export type ModelBoundingBox = {
  min: [number, number, number];
  max: [number, number, number];
};

export type Placement = {
  anchorType: AnchorType;
  /** Model space, meters, Y up. */
  anchorPoint: [number, number, number];
  unitCorrection: UnitCorrection;
  scale: number;
  headingDegrees: number;
  frontAxis: FrontAxis;
  /** Gap between the model floor and the ground, meters. */
  elevationOffset: number;
  eastOffset: number;
  northOffset: number;
  /** Guards against replaying a confirmation under new semantics. */
  transformVersion: number;
};

export const PLACE_TRANSFORM_VERSION = 1;

export const DEFAULT_PLACEMENT: Omit<Placement, "anchorPoint"> = {
  anchorType: "bbox-center",
  unitCorrection: "meter",
  scale: 1,
  headingDegrees: 0,
  frontAxis: "auto",
  elevationOffset: 0,
  eastOffset: 0,
  northOffset: 0,
  transformVersion: PLACE_TRANSFORM_VERSION,
};

/* ------------------------------------------------------------------ */
/* Matrix helpers (column-major, 4×4)                            */
/* ------------------------------------------------------------------ */

export type Mat4 = Float64Array;

export function identity(): Mat4 {
  const m = new Float64Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float64Array(16);
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      out[col * 4 + row] =
        a[row] * b[col * 4] +
        a[4 + row] * b[col * 4 + 1] +
        a[8 + row] * b[col * 4 + 2] +
        a[12 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

export function translation(x: number, y: number, z: number): Mat4 {
  const m = identity();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}

export function scaling(x: number, y: number, z: number): Mat4 {
  const m = identity();
  m[0] = x;
  m[5] = y;
  m[10] = z;
  m[15] = 1;
  return m;
}

/** Rotation about X. (x, y, z) → (x, y·cosθ − z·sinθ, y·sinθ + z·cosθ). */
export function rotationX(theta: number): Mat4 {
  const m = identity();
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  m[5] = c;
  m[6] = s;
  m[9] = -s;
  m[10] = c;
  return m;
}

/** Rotation about Y. (x, y, z) → (x·cosθ + z·sinθ, y, −x·sinθ + z·cosθ). */
export function rotationY(theta: number): Mat4 {
  const m = identity();
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  m[0] = c;
  m[2] = -s;
  m[8] = s;
  m[10] = c;
  return m;
}

/* ------------------------------------------------------------------ */
/* Placement primitives                                            */
/* ------------------------------------------------------------------ */

/** Meters per file unit. glTF is meters, so 1. */
export function unitFactor(unit: UnitCorrection): number {
  switch (unit) {
    case "centimeter":
      return 0.01;
    case "millimeter":
      return 0.001;
    case "meter":
    default:
      return 1;
  }
}

/**
 * Rotate the declared front axis onto +Z. glTF convention is
 * +Z forward; models authored against a different axis (many
 * DCC tools export −Z or +X as forward) are corrected here so
 * "heading 0 = front to north" holds for every file.
 */
export function frontAxisCorrectionRadians(front: FrontAxis): number {
  switch (front) {
    case "south":
      return Math.PI;
    case "east":
      return -Math.PI / 2;
    case "west":
      return Math.PI / 2;
    case "auto":
    case "north":
    default:
      return 0;
  }
}

/** Heading in radians: 0 = front to north, increasing clockwise. */
export function headingRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Default anchor: the centre of the floor of the bounding box
 * (centre X/Z, minimum Y) after the file's own scene transforms
 * have been applied — which is exactly the box the server
 * validated and shipped.
 */
export function defaultAnchorFromBoundingBox(
  box: ModelBoundingBox,
): [number, number, number] {
  return [
    (box.min[0] + box.max[0]) / 2,
    box.min[1],
    (box.min[2] + box.max[2]) / 2,
  ];
}

export function resolveAnchor(
  placement: Pick<Placement, "anchorType" | "anchorPoint">,
  boundingBox: ModelBoundingBox | null,
): [number, number, number] {
  if (placement.anchorType === "origin") return [0, 0, 0];
  if (placement.anchorType === "manual") return placement.anchorPoint;
  if (placement.anchorType === "bbox-center" && boundingBox) {
    return defaultAnchorFromBoundingBox(boundingBox);
  }
  return placement.anchorPoint;
}

/**
 * Mercator anchor for a placement: the property's mercator
 * coordinate plus the east/north and elevation offsets, all in
 * map units. Mercator y grows southwards, so a north offset
 * subtracts.
 */
export function mercatorAnchor(
  mercator: MercatorAnchor,
  metersToMercator: number,
  placement: Pick<Placement, "eastOffset" | "northOffset" | "elevationOffset">,
): MercatorAnchor {
  return {
    x: mercator.x + placement.eastOffset * metersToMercator,
    y: mercator.y - placement.northOffset * metersToMercator,
    z: mercator.z + placement.elevationOffset * metersToMercator,
  };
}

/* ------------------------------------------------------------------ */
/* The composed transform                                          */
/* ------------------------------------------------------------------ */

export type PlacementMatrixInput = {
  placement: Placement;
  /** Property coordinate in mercator units. */
  mercator: MercatorAnchor;
  /** Meters → mercator units at the property's latitude. */
  metersToMercator: number;
  /** Model-space box in meters (server-validated), or null. */
  boundingBox: ModelBoundingBox | null;
};

/**
 * Compose the placement matrix as a plain column-major array.
 *
 *   T(geoAnchor) · S(metersToMercator) · Rx(90°) · Ry(heading)
 *   · Ry(frontCorrection) · S(scale·unit) · T(−anchor)
 *
 * Applied to a model-space point, right to left: the anchor
 * moves to the origin first, the geographic translation lands
 * last. Every scale is uniform, so each commutes with the
 * rotations around it — the order above is the documented
 * contract, not a numerical requirement. The unit correction
 * and the user scale live together in one model-space scale
 * and are applied exactly once; the mercator conversion is
 * a separate outer scale.
 */
export function computePlacementMatrix(
  input: PlacementMatrixInput,
): Mat4 {
  const { placement, mercator, metersToMercator, boundingBox } = input;

  const anchor = resolveAnchor(placement, boundingBox);
  const geoAnchor = mercatorAnchor(
    mercator,
    metersToMercator,
    placement,
  );

  const unit = unitFactor(placement.unitCorrection);
  // Model-space size: the unit correction and the user
  // scale, applied once each, never twice.
  const modelScale = placement.scale * unit;
  // Mercator conversion (meters → map units), applied once
  // after every model-space transform.
  const mercatorScale = metersToMercator;

  return multiply(
    multiply(
      multiply(
        multiply(
          multiply(
            multiply(
              translation(geoAnchor.x, geoAnchor.y, geoAnchor.z),
              scaling(mercatorScale, mercatorScale, mercatorScale),
            ),
            rotationX(Math.PI / 2),
          ),
          rotationY(headingRadians(placement.headingDegrees)),
        ),
        rotationY(frontAxisCorrectionRadians(placement.frontAxis)),
      ),
      scaling(modelScale, modelScale, modelScale),
    ),
    translation(-anchor[0], -anchor[1], -anchor[2]),
  );
}

/* ------------------------------------------------------------------ */
/* Effective coordinate (for display)                              */
/* ------------------------------------------------------------------ */

/** lng from mercator x. */
export function lngFromMercatorX(x: number): number {
  return x * 360 - 180;
}

/** lat from mercator y. */
export function latFromMercatorY(y: number): number {
  const y2 = 180 - y * 360;
  return (360 / Math.PI) * Math.atan(Math.exp((y2 * Math.PI) / 180)) - 90;
}

/**
 * The property coordinate the placement actually lands on,
 * after the east/north offsets — shown in the editor so the
 * uploader sees the effective position.
 */
export function effectiveCoordinate(
  mercator: MercatorAnchor,
  metersToMercator: number,
  placement: Pick<Placement, "eastOffset" | "northOffset">,
): { lng: number; lat: number } {
  const anchor = mercatorAnchor(
    mercator,
    metersToMercator,
    { ...placement, elevationOffset: 0 },
  );
  return {
    lng: lngFromMercatorX(anchor.x),
    lat: latFromMercatorY(anchor.y),
  };
}

/** Normalise a heading to [0, 360). */
export function normaliseHeading(degrees: number): number {
  const wrapped = degrees % 360;
  return wrapped < 0 ? wrapped + 360 : wrapped;
}

/** Clamp a scale to a sane range — a typo must not swallow the map. */
export function clampScale(scale: number): number {
  if (!Number.isFinite(scale) || scale <= 0) return 1;
  return Math.min(Math.max(scale, 0.001), 1000);
}

/** Clamp an offset/elevation to a sane range in meters. */
export function clampOffset(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(value, -10_000), 10_000);
}

function toTriple(value: unknown): [number, number, number] | null {
  if (!Array.isArray(value) || value.length !== 3) return null;
  const [x, y, z] = value as [unknown, unknown, unknown];
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    typeof z !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(z)
  ) {
    return null;
  }
  return [x, y, z];
}

/**
 * Narrow an untyped `boundingBox` (it arrives as JSON) to the fixed
 * 3-tuple the transform maths needs. Anything malformed reads as
 * "unknown box", which simply disables the bbox-relative anchors.
 */
export function toModelBoundingBox(input: unknown): ModelBoundingBox | null {
  if (!input || typeof input !== "object") return null;
  const box = input as { min?: unknown; max?: unknown };
  const min = toTriple(box.min);
  const max = toTriple(box.max);
  if (!min || !max) return null;
  return { min, max };
}

/**
 * Narrow a persisted row — or any JSON payload, where the enum fields
 * arrive as plain strings — back to the contract's union types.
 *
 * An unrecognised value falls back to the default instead of throwing,
 * so a placement written by an older build still renders rather than
 * taking the visitor's map down with it.
 */
export function placementFromRow(row: {
  anchorType: string;
  anchorPoint?: unknown;
  unitCorrection: string;
  scale: number;
  headingDegrees: number;
  frontAxis: string;
  elevationOffset: number;
  eastOffset: number;
  northOffset: number;
  transformVersion?: number;
}): Placement {
  const anchorType: AnchorType =
    row.anchorType === "origin" || row.anchorType === "manual"
      ? row.anchorType
      : "bbox-center";
  const unitCorrection: UnitCorrection =
    row.unitCorrection === "centimeter" || row.unitCorrection === "millimeter"
      ? row.unitCorrection
      : "meter";
  const frontAxis: FrontAxis =
    row.frontAxis === "north" ||
    row.frontAxis === "south" ||
    row.frontAxis === "east" ||
    row.frontAxis === "west"
      ? row.frontAxis
      : "auto";

  return {
    anchorType,
    anchorPoint: toTriple(row.anchorPoint) ?? [0, 0, 0],
    unitCorrection,
    scale: clampScale(row.scale),
    // normaliseHeading is pure maths; guard the non-finite input here so
    // a corrupt row can never mint a NaN rotation.
    headingDegrees: Number.isFinite(row.headingDegrees)
      ? normaliseHeading(row.headingDegrees)
      : 0,
    frontAxis,
    elevationOffset: clampOffset(row.elevationOffset),
    eastOffset: clampOffset(row.eastOffset),
    northOffset: clampOffset(row.northOffset),
    transformVersion:
      typeof row.transformVersion === "number" &&
      Number.isFinite(row.transformVersion)
        ? row.transformVersion
        : PLACE_TRANSFORM_VERSION,
  };
}
