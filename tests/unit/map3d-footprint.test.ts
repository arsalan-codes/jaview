import { describe, expect, it, vi } from "vitest";

import {
  applyPropertyFootprint,
  buildPropertyFootprintFeature,
  removePropertyFootprint,
} from "@/lib/map3d/footprint";
import type { LngLat } from "@/lib/map3d/types";

const square: LngLat[] = [
  [51.4, 35.7],
  [51.4011, 35.7],
  [51.4011, 35.7009],
  [51.4, 35.7009],
];

function fakeMap() {
  return {
    getSource: vi.fn(),
    getLayer: vi.fn(),
    getStyle: vi.fn(() => ({
      layers: [
        { id: "buildings", type: "fill-extrusion" },
        { id: "labels", type: "symbol" },
      ],
    })),
    addSource: vi.fn(),
    addLayer: vi.fn(),
    removeLayer: vi.fn(),
    removeSource: vi.fn(),
  };
}

describe("buildPropertyFootprintFeature", () => {
  it("closes an open ring exactly once", () => {
    const feature = buildPropertyFootprintFeature(square)!;
    const ring = feature.geometry.coordinates[0];
    expect(ring).toHaveLength(square.length + 1);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
  });

  it("drops duplicate consecutive corners", () => {
    const feature = buildPropertyFootprintFeature([
      square[0],
      square[0],
      ...square.slice(1),
    ])!;
    expect(feature.geometry.coordinates[0]).toHaveLength(square.length + 1);
  });

  it("returns null for anything undrawable", () => {
    expect(buildPropertyFootprintFeature(null)).toBeNull();
    expect(buildPropertyFootprintFeature([])).toBeNull();
    expect(
      buildPropertyFootprintFeature([
        [51.4, 35.7],
        [51.401, 35.7],
      ]),
    ).toBeNull();
    expect(
      buildPropertyFootprintFeature([
        [181, 35.7],
        [51.401, 35.7],
        [51.401, 35.7009],
      ]),
    ).toBeNull();
    expect(
      buildPropertyFootprintFeature([
        [51.4, 35.7],
        [51.4, 35.7],
        [51.4, 35.7],
      ]),
    ).toBeNull();
  });
});

describe("applyPropertyFootprint", () => {
  it("adds the source and layers below the first symbol layer", () => {
    const map = fakeMap();
    applyPropertyFootprint(map as never, square);

    expect(map.addSource).toHaveBeenCalledWith(
      "app-property-footprint",
      expect.objectContaining({ type: "geojson" }),
    );
    expect(map.addLayer).toHaveBeenCalledTimes(2);
    for (const [layer, beforeId] of map.addLayer.mock.calls) {
      expect(beforeId).toBe("labels");
      expect((layer as { source: string }).source).toBe(
        "app-property-footprint",
      );
    }
  });

  it("updates existing source data instead of re-adding layers", () => {
    const map = fakeMap();
    const setData = vi.fn();
    map.getSource.mockReturnValue({ setData });
    applyPropertyFootprint(map as never, square);

    expect(setData).toHaveBeenCalledWith(
      expect.objectContaining({ type: "FeatureCollection" }),
    );
    expect(map.addSource).not.toHaveBeenCalled();
    expect(map.addLayer).not.toHaveBeenCalled();
  });

  it("clears data for a null ring and does nothing when no source exists", () => {
    const map = fakeMap();
    const setData = vi.fn();
    map.getSource.mockReturnValue({ setData });
    applyPropertyFootprint(map as never, null);
    expect(setData).toHaveBeenCalledWith({
      type: "FeatureCollection",
      features: [],
    });

    const empty = fakeMap();
    applyPropertyFootprint(empty as never, null);
    expect(empty.addSource).not.toHaveBeenCalled();
    expect(empty.addLayer).not.toHaveBeenCalled();
  });
});

describe("removePropertyFootprint", () => {
  it("removes only layers that exist", () => {
    const map = fakeMap();
    map.getLayer.mockImplementation(
      (id: string) => id === "app-property-footprint-line",
    );
    map.getSource.mockReturnValue({});
    removePropertyFootprint(map as never);

    expect(map.removeLayer).toHaveBeenCalledTimes(1);
    expect(map.removeLayer).toHaveBeenCalledWith(
      "app-property-footprint-line",
    );
    expect(map.removeSource).toHaveBeenCalledWith(
      "app-property-footprint",
    );
  });
});
