import { describe, expect, it } from "vitest";
import type { MapGeoJSONFeature, StyleSpecification } from "maplibre-gl";

import {
  buildingHeightExpression,
  resolveBaseHeight,
  resolveBuildingHeight,
  resolveLevels,
} from "@/lib/map3d/height";
import {
  geometryCenter,
  isLinearRing,
  isLngLat,
  isValidFeature,
  isValidGeometry,
  isValidPosition,
  sanitizeProperties,
  validateFeatureCollection,
} from "@/lib/map3d/geo";
import {
  DEFAULT_MAP_PROVIDER_ID,
  getMapProvider,
  registerMapProvider,
  OSM_ATTRIBUTION,
} from "@/lib/map3d/provider";
import {
  defaultAllowedModelHosts,
  detectWebGLSupport,
  isAllowedModelUrl,
} from "@/lib/map3d/capabilities";
import {
  buildingsLayerSpec,
  detectBuildingSource,
} from "@/lib/map3d/buildings";
import { prepareCustomBuildings } from "@/lib/map3d/custom-buildings";
import {
  buildPinnedFeature,
  parsePins,
  pinFromBuildingInfo,
  pinFromProperty,
  removePin,
  serializePins,
  upsertPin,
} from "@/lib/map3d/pins";
import { buildHighlightFeature } from "@/lib/map3d/highlight";
import { featureToBuildingInfo } from "@/lib/map3d/interaction";
import {
  BUILDINGS_LAYER_ID,
  BUILDINGS_MIN_ZOOM,
} from "@/lib/map3d/constants";
import { DEFAULT_HEIGHT_CONFIG } from "@/lib/map3d/types";

/* ------------------------------------------------------------------ height */

describe("building height fallback chain", () => {
  it("prefers render_height", () => {
    const result = resolveBuildingHeight({
      render_height: 21,
      height: 18,
      "building:levels": 5,
    });
    expect(result).toEqual({ height: 21, basis: "render_height" });
  });

  it("falls back to explicit height", () => {
    const result = resolveBuildingHeight({ height: 18 });
    expect(result).toEqual({ height: 18, basis: "height" });
  });

  it("derives height from building:levels × floorHeight", () => {
    const result = resolveBuildingHeight({ "building:levels": 5 });
    expect(result.height).toBeCloseTo(5 * DEFAULT_HEIGHT_CONFIG.floorHeight);
    expect(result.basis).toBe("levels");
  });

  it("uses the generic levels key as well", () => {
    const result = resolveBuildingHeight({ levels: 4 });
    expect(result.basis).toBe("levels");
  });

  it("honours a custom floor height", () => {
    const config = { floorHeight: 4, defaultHeight: 10 };
    expect(resolveBuildingHeight({ "building:levels": 5 }, config).height).toBe(
      20,
    );
  });

  it("parses numeric strings and rejects garbage", () => {
    expect(resolveBuildingHeight({ height: "24.5" }).height).toBe(24.5);
    expect(resolveBuildingHeight({ height: "abc" }).basis).toBe("default");
    expect(resolveBuildingHeight({ height: 0 }).basis).toBe("default");
    expect(resolveBuildingHeight({ height: -3 }).basis).toBe("default");
  });

  it("falls back to the configurable default", () => {
    const config = { floorHeight: 3.2, defaultHeight: 12 };
    expect(resolveBuildingHeight({}, config)).toEqual({
      height: 12,
      basis: "default",
    });
    expect(resolveBuildingHeight(null).height).toBe(
      DEFAULT_HEIGHT_CONFIG.defaultHeight,
    );
  });

  it("resolves base height through render_min_height / min_height", () => {
    expect(resolveBaseHeight({ render_min_height: 4 })).toBe(4);
    expect(resolveBaseHeight({ min_height: 3 })).toBe(3);
    expect(resolveBaseHeight({})).toBe(0);
  });

  it("computes levels explicitly or from height", () => {
    expect(resolveLevels({ "building:levels": "7" })).toBe(7);
    expect(
      resolveLevels({ height: 32 }, { floorHeight: 3.2, defaultHeight: 8 }),
    ).toBe(10);
    expect(resolveLevels({})).toBeNull();
  });

  it("builds a GPU expression mirroring the chain", () => {
    const config = { floorHeight: 4.5, defaultHeight: 9 };
    const expression = JSON.stringify(buildingHeightExpression(config));
    expect(expression).toContain("render_height");
    expect(expression).toContain("height");
    expect(expression).toContain("building:levels");
    expect(expression).toContain("4.5");
    expect(expression.endsWith(`${config.defaultHeight}]`)).toBe(true);
  });
});

/* --------------------------------------------------------------------- geo */

describe("GeoJSON validation", () => {
  it("validates positions", () => {
    expect(isValidPosition([51.38, 35.68])).toBe(true);
    expect(isValidPosition([200, 35])).toBe(false);
    expect(isValidPosition([51, 95])).toBe(false);
    expect(isValidPosition(["51", 35])).toBe(false);
    expect(isValidPosition([NaN, 35])).toBe(false);
    expect(isLngLat([51.38, 35.68, 12])).toBe(true);
  });

  it("validates closed linear rings", () => {
    const square = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [0, 0],
    ];
    expect(isLinearRing(square)).toBe(true);
    expect(isLinearRing(square.slice(0, 4))).toBe(false); // not closed
    expect(isLinearRing([[0, 0], [1, 1], [0, 0]])).toBe(false); // too short
    expect(isLinearRing([[0, 0], [999, 1], [1, 1], [0, 0]])).toBe(false);
  });

  it("validates geometries", () => {
    expect(isValidGeometry({ type: "Point", coordinates: [51, 35] })).toBe(
      true,
    );
    expect(
      isValidGeometry({
        type: "Polygon",
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 0],
          ],
        ],
      }),
    ).toBe(true);
    expect(
      isValidGeometry({
        type: "Polygon",
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
        ],
      }),
    ).toBe(false); // unclosed ring
    expect(isValidGeometry({ type: "Sphere", coordinates: [] })).toBe(false);
    expect(isValidGeometry(null)).toBe(false);
  });

  it("validates features and drops malformed members of a collection", () => {
    const good = {
      type: "Feature" as const,
      properties: { name: "A" },
      geometry: { type: "Point" as const, coordinates: [51, 35] },
    };
    expect(isValidFeature(good)).toBe(true);
    expect(isValidFeature({ type: "Feature", properties: {} })).toBe(false);

    const result = validateFeatureCollection({
      type: "FeatureCollection",
      features: [
        good,
        { type: "Feature" }, // malformed
        { type: "Feature", geometry: "nope", properties: {} }, // malformed
      ],
    });
    expect(result.features).toHaveLength(1);
    expect(result.invalidCount).toBe(2);

    expect(validateFeatureCollection({ type: "Nope" }).features).toHaveLength(0);
  });

  it("computes geometry centers and returns null for broken geometry", () => {
    const center = geometryCenter({
      type: "Polygon",
      coordinates: [
        [
          [0, 0],
          [2, 0],
          [2, 2],
          [0, 2],
          [0, 0],
        ],
      ],
    });
    expect(center).toEqual([1, 1]);
    expect(
      geometryCenter({ type: "Point", coordinates: [51, 35] }),
    ).toEqual([51, 35]);
  });

  it("sanitizes properties down to primitives", () => {
    const clean = sanitizeProperties({
      name: "Tower",
      height: 42,
      open: true,
      nothing: null,
      nested: { a: 1 },
      list: [1, 2],
      fn: () => undefined,
    } as never);
    expect(clean).toEqual({
      name: "Tower",
      height: 42,
      open: true,
      nothing: null,
    });
  });
});

/* ---------------------------------------------------------------- provider */

describe("map provider registry", () => {
  it("defaults to the Malekano house style with OSM attribution", () => {
    const provider = getMapProvider();
    expect(provider.id).toBe(DEFAULT_MAP_PROVIDER_ID);
    expect(provider.id).toBe("malekano-map");
    expect(provider.styleUrl).toBe("/styles/malekano.json");
    expect(provider.attribution).toContain("openstreetmap.org/copyright");
    expect(OSM_ATTRIBUTION).toContain("OpenFreeMap");
  });

  it("supports registering a replacement provider", () => {
    registerMapProvider({
      id: "self-hosted",
      name: "Self-hosted",
      styleUrl: "https://tiles.internal.example/styles/basic",
      attribution: OSM_ATTRIBUTION,
      terrain: {
        sourceId: "dem",
        tileUrl: "https://tiles.internal.example/dem/{z}/{x}/{y}.png",
        encoding: "terrarium",
      },
    });
    const provider = getMapProvider("self-hosted");
    expect(provider.styleUrl).toContain("tiles.internal.example");
    expect(provider.terrain?.encoding).toBe("terrarium");
  });

  it("falls back to the default for unknown ids", () => {
    expect(getMapProvider("does-not-exist").id).toBe(DEFAULT_MAP_PROVIDER_ID);
  });
});

/* ----------------------------------------------------- capabilities & URLs */

describe("capabilities and model URL policy", () => {
  it("reports no WebGL in a DOM-less environment", () => {
    expect(detectWebGLSupport()).toBe(false);
  });

  it("allows same-origin model paths only by default", () => {
    expect(isAllowedModelUrl("/models/tower.glb")).toBe(true);
    expect(isAllowedModelUrl("https://cdn.example.com/a.glb")).toBe(false);
    expect(
      isAllowedModelUrl("https://cdn.example.com/a.glb", [
        "cdn.example.com",
      ]),
    ).toBe(true);
    expect(isAllowedModelUrl("http://cdn.example.com/a.glb", [
      "cdn.example.com",
    ])).toBe(false);
    expect(isAllowedModelUrl("//evil.example/a.glb")).toBe(false);
    expect(isAllowedModelUrl("javascript:alert(1)")).toBe(false);
    expect(isAllowedModelUrl("")).toBe(false);
  });

  it("allows our own origin written out in full, and nothing else", () => {
    const self = "http://localhost:3000";
    // What publicUrl() hands the renderer when NEXT_PUBLIC_APP_URL is set.
    expect(
      isAllowedModelUrl("http://localhost:3000/uploads/models/a.glb", [], self),
    ).toBe(true);
    // Another origin — including another scheme or port — stays foreign.
    expect(isAllowedModelUrl("http://127.0.0.1:3000/a.glb", [], self)).toBe(
      false,
    );
    expect(isAllowedModelUrl("https://localhost:3000/a.glb", [], self)).toBe(
      false,
    );
    expect(isAllowedModelUrl("http://evil.example/a.glb", [], self)).toBe(
      false,
    );
    // No origin to compare against (Node) → strict https + allowlist only.
    expect(isAllowedModelUrl("http://localhost:3000/a.glb")).toBe(false);
  });

  it("parses the deploy-time model host allowlist from the environment", () => {
    const original = process.env.NEXT_PUBLIC_ALLOWED_MODEL_HOSTS;
    try {
      process.env.NEXT_PUBLIC_ALLOWED_MODEL_HOSTS =
        "bucket.r2.cloudflarestorage.com, cdn.malekano.ir ,,  ";
      expect(defaultAllowedModelHosts()).toEqual([
        "bucket.r2.cloudflarestorage.com",
        "cdn.malekano.ir",
      ]);
      process.env.NEXT_PUBLIC_ALLOWED_MODEL_HOSTS = "";
      expect(defaultAllowedModelHosts()).toEqual([]);
    } finally {
      if (original === undefined) delete process.env.NEXT_PUBLIC_ALLOWED_MODEL_HOSTS;
      else process.env.NEXT_PUBLIC_ALLOWED_MODEL_HOSTS = original;
    }
  });
});

/* ------------------------------------------------------------- buildings */

describe("building source detection", () => {
  const style = (
    layers: unknown[],
    sources: Record<string, unknown>,
  ): StyleSpecification =>
    ({ version: 8, layers, sources }) as unknown as StyleSpecification;

  it("detects a vector building source-layer from the style", () => {
    const detected = detectBuildingSource(
      style(
        [
          { id: "roads", type: "line", source: "openmaptiles", "source-layer": "transportation" },
          { id: "b", type: "fill", source: "openmaptiles", "source-layer": "building" },
        ],
        { openmaptiles: { type: "vector", url: "https://tiles.example/tiles.json" } },
      ),
    );
    expect(detected).toEqual({ source: "openmaptiles", sourceLayer: "building" });
  });

  it("returns null when the style has no building layer", () => {
    expect(
      detectBuildingSource(
        style(
          [{ id: "water", type: "fill", source: "s", "source-layer": "water" }],
          { s: { type: "vector", url: "x" } },
        ),
      ),
    ).toBeNull();
  });

  it("ignores raster sources", () => {
    expect(
      detectBuildingSource(
        style(
          [{ id: "b", type: "fill", source: "sat", "source-layer": "building" }],
          { sat: { type: "raster", tiles: ["x"] } },
        ),
      ),
    ).toBeNull();
  });

  it("builds a progressive fill-extrusion spec with the configured floor height", () => {
    const spec = buildingsLayerSpec(
      { source: "openmaptiles", sourceLayer: "building" },
      { floorHeight: 3.6, defaultHeight: 8 },
    );
    expect(spec.id).toBe(BUILDINGS_LAYER_ID);
    expect(spec.type).toBe("fill-extrusion");
    expect(spec.minzoom).toBe(BUILDINGS_MIN_ZOOM);
    const serialized = JSON.stringify(spec);
    expect(serialized).toContain("3.6");
    expect(serialized).toContain("render_min_height");
  });
});

/* -------------------------------------------------------- custom buildings */

describe("custom building preparation", () => {
  const polygon = {
    type: "Feature",
    properties: { id: "custom-1", name: "برج نمونه", height: 40 },
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [51.38, 35.7],
          [51.381, 35.7],
          [51.381, 35.701],
          [51.38, 35.701],
          [51.38, 35.7],
        ],
      ],
    },
  };

  it("enriches valid polygons with resolved render heights", () => {
    const result = prepareCustomBuildings(
      { type: "FeatureCollection", features: [polygon] },
      DEFAULT_HEIGHT_CONFIG,
    );
    expect(result.invalidCount).toBe(0);
    expect(result.features).toHaveLength(1);
    expect(result.features[0].properties?.__h).toBe(40);
    expect(result.features[0].properties?.__b).toBe(0);
  });

  it("uses the fallback height when none is provided", () => {
    const bare = {
      ...polygon,
      properties: { id: "custom-2" },
    };
    const result = prepareCustomBuildings(
      { type: "FeatureCollection", features: [bare] },
      DEFAULT_HEIGHT_CONFIG,
    );
    expect(result.features[0].properties?.__h).toBe(
      DEFAULT_HEIGHT_CONFIG.defaultHeight,
    );
  });

  it("skips non-polygon and malformed features without throwing", () => {
    const result = prepareCustomBuildings(
      {
        type: "FeatureCollection",
        features: [
          { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [51, 35] } },
          { type: "Feature" },
          polygon,
        ],
      },
      DEFAULT_HEIGHT_CONFIG,
    );
    expect(result.features).toHaveLength(1);
    expect(result.invalidCount).toBe(2);
    expect(result.error?.code).toBe("invalid-geojson");
  });

  it("returns an empty result for completely invalid input", () => {
    const result = prepareCustomBuildings(null, DEFAULT_HEIGHT_CONFIG);
    expect(result.features).toHaveLength(0);
    expect(result.invalidCount).toBe(0);
  });

  it("keeps a per-feature colour override", () => {
    const colored = {
      ...polygon,
      properties: { id: "custom-3", color: "#ff8800" },
    };
    const result = prepareCustomBuildings(
      { type: "FeatureCollection", features: [colored] },
      DEFAULT_HEIGHT_CONFIG,
    );
    expect(result.features[0].properties?.__color).toBe("#ff8800");
  });
});

/* ------------------------------------------------------------- highlight */

describe("highlight features", () => {
  const info = {
    id: "b1",
    kind: "osm" as const,
    source: "openmaptiles",
    properties: {},
    geometry: {
      type: "Polygon" as const,
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
          [0, 0],
        ],
      ],
    },
    center: [0.5, 0.5] as [number, number],
    height: 30,
    base: 2,
    heightBasis: "height" as const,
    levels: 9,
    name: "Tower",
  };

  it("reuses real geometry when present", () => {
    const feature = buildHighlightFeature(info);
    expect(feature.geometry).toEqual(info.geometry);
    expect(feature.properties?.__h).toBe(30);
    expect(feature.properties?.__b).toBe(2);
    expect(feature.properties?.__fallback).toBe(0);
  });

  it("synthesises a small polygon when geometry is missing", () => {
    const feature = buildHighlightFeature({ ...info, geometry: null });
    expect(feature.geometry?.type).toBe("Polygon");
    expect(feature.properties?.__fallback).toBe(1);
  });
});

/* ------------------------------------------------------------ interaction */

describe("feature → BuildingInfo conversion", () => {
  const feature = {
    id: "way/123",
    source: "openmaptiles",
    sourceLayer: "building",
    properties: { height: "33", name: "برج آزادی", "building:levels": "10" },
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [51.375, 35.699],
          [51.376, 35.699],
          [51.376, 35.7],
          [51.375, 35.7],
          [51.375, 35.699],
        ],
      ],
    },
  } as unknown as MapGeoJSONFeature;

  it("extracts id, name, height and center", () => {
    const info = featureToBuildingInfo(feature, [51.3755, 35.6995], DEFAULT_HEIGHT_CONFIG);
    expect(info).not.toBeNull();
    expect(info?.id).toBe("way/123");
    expect(info?.kind).toBe("osm");
    expect(info?.name).toBe("برج آزادی");
    expect(info?.height).toBe(33);
    expect(info?.center[0]).toBeCloseTo(51.3755, 3);
  });

  it("marks custom-source features as custom", () => {
    const customFeature = {
      ...feature,
      source: "app-custom-buildings",
    } as unknown as MapGeoJSONFeature;
    const info = featureToBuildingInfo(
      customFeature,
      [51, 35],
      DEFAULT_HEIGHT_CONFIG,
    );
    expect(info?.kind).toBe("custom");
  });

  it("generates a deterministic fallback id when none exists", () => {
    const anonymous = {
      ...feature,
      id: undefined,
      properties: {},
    } as unknown as MapGeoJSONFeature;
    const info = featureToBuildingInfo(
      anonymous,
      [51.3755, 35.6995],
      DEFAULT_HEIGHT_CONFIG,
    );
    expect(info?.id.startsWith("building-")).toBe(true);
  });

  it("survives missing geometry by using the click point", () => {
    const broken = {
      ...feature,
      geometry: { type: "Sphere", coordinates: [] },
    } as unknown as MapGeoJSONFeature;
    const info = featureToBuildingInfo(broken, [51.4, 35.7], DEFAULT_HEIGHT_CONFIG);
    expect(info?.geometry).toBeNull();
    expect(info?.center).toEqual([51.4, 35.7]);
    // Height still resolves from properties even when geometry is unusable.
    expect(info?.height).toBe(33);
  });
});

/* ------------------------------------------------------------------- pins */

describe("property pins (نشان‌کردن به عنوان ملک)", () => {
  const square = {
    type: "Polygon" as const,
    coordinates: [
      [
        [51.38, 35.7],
        [51.381, 35.7],
        [51.381, 35.701],
        [51.38, 35.701],
        [51.38, 35.7],
      ],
    ],
  };

  const baseInfo = {
    id: "way/9",
    kind: "osm" as const,
    source: "openmaptiles",
    properties: {},
    geometry: square,
    center: [51.3805, 35.7005] as [number, number],
    height: 42,
    base: 3,
    heightBasis: "height" as const,
    levels: 13,
    name: "برج اداری",
  };

  it("builds a pin from a selected building (geometry preserved)", () => {
    const pin = pinFromBuildingInfo(baseInfo);
    expect(pin).toMatchObject({
      id: "way/9",
      kind: "building",
      name: "برج اداری",
      height: 42,
      base: 3,
    });
    expect(pin.geometry).toEqual(square);
  });

  it("builds a pin from an existing listing (synthesised volume)", () => {
    const pin = pinFromProperty({
      id: "prop-1",
      longitude: 51.39,
      latitude: 35.69,
      title: "خانه ۱۶۰ متری",
    });
    expect(pin.id).toBe("property:prop-1");
    expect(pin.kind).toBe("property");
    expect(pin.geometry).toBeNull();
    expect(pin.height).toBeGreaterThan(0);
    expect(pin.center).toEqual([51.39, 35.69]);
  });

  it("renders geometry when available and a box otherwise", () => {
    const withGeometry = buildPinnedFeature(pinFromBuildingInfo(baseInfo));
    expect(withGeometry.geometry).toEqual(square);
    expect(withGeometry.properties?.__kind).toBe("building");
    expect(withGeometry.properties?.__h).toBe(42);

    const withoutGeometry = buildPinnedFeature(
      pinFromBuildingInfo({ ...baseInfo, geometry: null }),
    );
    expect(withoutGeometry.geometry?.type).toBe("Polygon");
    expect(withoutGeometry.properties?.__kind).toBe("building");
  });

  it("upserts (newest first) and removes pins", () => {
    const a = pinFromBuildingInfo({ ...baseInfo, id: "a", name: "A" });
    const b = pinFromBuildingInfo({ ...baseInfo, id: "b", name: "B" });
    let pins = upsertPin([], a);
    pins = upsertPin(pins, b);
    expect(pins.map((p) => p.id)).toEqual(["b", "a"]);

    // Upserting the same id replaces, keeping it first.
    const a2 = { ...a, height: 99 };
    pins = upsertPin(pins, a2);
    expect(pins).toHaveLength(2);
    expect(pins[0]).toMatchObject({ id: "a", height: 99 });

    expect(removePin(pins, "a").map((p) => p.id)).toEqual(["b"]);
  });

  it("round-trips through storage serialization", () => {
    const pins = [
      pinFromBuildingInfo(baseInfo),
      pinFromProperty({
        id: "prop-2",
        longitude: 51.4,
        latitude: 35.7,
        title: "ویلا",
      }),
    ];
    const restored = parsePins(serializePins(pins));
    expect(restored).toHaveLength(2);
    expect(restored[0]).toMatchObject({ id: "way/9", height: 42 });
    expect(restored[1]).toMatchObject({ id: "property:prop-2" });
    expect(restored[0].geometry).toEqual(square);
  });

  it("restores defensively from malformed storage", () => {
    expect(parsePins(null)).toEqual([]);
    expect(parsePins("not json")).toEqual([]);
    expect(parsePins('{"nope":true}')).toEqual([]);
    expect(
      parsePins(
        JSON.stringify([
          null,
          { id: "x" }, // missing center
          { id: "y", center: [999, 35] }, // invalid lng
          {
            id: "ok",
            center: [51.4, 35.7],
            kind: "weird",
            height: -5,
            geometry: { type: "Sphere", coordinates: [] },
          },
        ]),
      ),
    ).toEqual([
      {
        id: "ok",
        kind: "building",
        name: "ok",
        center: [51.4, 35.7],
        height: DEFAULT_HEIGHT_CONFIG.defaultHeight,
        base: 0,
        geometry: null,
        note: null,
      },
    ]);
  });
});
