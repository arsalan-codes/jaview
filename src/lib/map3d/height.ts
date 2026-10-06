import {
  DEFAULT_HEIGHT_CONFIG,
  type HeightBasis,
  type HeightConfig,
} from "./types";

/**
 * Building height resolution.
 *
 * Two parallel implementations of the same fallback chain exist:
 *  1. `resolveBuildingHeight` — pure TS, used for info panels, tests and
 *     highlight features.
 *  2. `buildingHeightExpression` — the equivalent MapLibre expression so
 *     OSM buildings extrude correctly even when heights are patchy.
 *
 * Fallback hierarchy (spec §2):
 *   render_height → height → building:levels × floorHeight → default
 */

export type ResolvedHeight = {
  height: number;
  basis: HeightBasis;
};

function toPositiveNumber(value: unknown): number | null {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Resolve the extrusion height of a building from its properties. */
export function resolveBuildingHeight(
  properties: Record<string, unknown> | null | undefined,
  config: HeightConfig = DEFAULT_HEIGHT_CONFIG,
): ResolvedHeight {
  const props = properties ?? {};

  const renderHeight = toPositiveNumber(props["render_height"]);
  if (renderHeight !== null) {
    return { height: renderHeight, basis: "render_height" };
  }

  const height = toPositiveNumber(props["height"]);
  if (height !== null) {
    return { height, basis: "height" };
  }

  const levels =
    toPositiveNumber(props["building:levels"]) ??
    toPositiveNumber(props["levels"]);
  if (levels !== null) {
    return { height: levels * config.floorHeight, basis: "levels" };
  }

  return { height: config.defaultHeight, basis: "default" };
}

/** Resolve the base (bottom) of a building above ground level. */
export function resolveBaseHeight(
  properties: Record<string, unknown> | null | undefined,
): number {
  const props = properties ?? {};
  return (
    toPositiveNumber(props["render_min_height"]) ??
    toPositiveNumber(props["min_height"]) ??
    0
  );
}

/** Building levels when explicitly present, else derived from height. */
export function resolveLevels(
  properties: Record<string, unknown> | null | undefined,
  config: HeightConfig = DEFAULT_HEIGHT_CONFIG,
): number | null {
  const props = properties ?? {};
  const explicit =
    toPositiveNumber(props["building:levels"]) ??
    toPositiveNumber(props["levels"]);
  if (explicit !== null) return Math.round(explicit);
  const { height, basis } = resolveBuildingHeight(props, config);
  if (basis === "default") return null;
  return Math.round(height / config.floorHeight);
}

/* ---------------------------------------------------------------------------
   MapLibre expressions (same chain, evaluated per feature by the GPU path)
--------------------------------------------------------------------------- */

/** `to-number` with a 0 fallback so strings/missing values never break. */
function num(key: string): unknown {
  return ["to-number", ["get", key], 0];
}

function positive(key: string): unknown {
  return [">", num(key), 0];
}

/**
 * fill-extrusion-height expression honouring the configurable chain.
 * Note: `floorHeight` is inlined as a literal — config changes rebuild layers.
 */
export function buildingHeightExpression(
  config: HeightConfig = DEFAULT_HEIGHT_CONFIG,
): unknown {
  return [
    "case",
    positive("render_height"),
    num("render_height"),
    positive("height"),
    num("height"),
    positive("building:levels"),
    ["*", num("building:levels"), config.floorHeight],
    positive("levels"),
    ["*", num("levels"), config.floorHeight],
    config.defaultHeight,
  ];
}

/** fill-extrusion-base expression (render_min_height → min_height → 0). */
export function buildingBaseHeightExpression(): unknown {
  return [
    "case",
    positive("render_min_height"),
    num("render_min_height"),
    positive("min_height"),
    num("min_height"),
    0,
  ];
}
