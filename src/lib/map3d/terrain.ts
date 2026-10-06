import type { Map as MapLibreMap } from "maplibre-gl";

import type { MapProvider } from "./provider";

/**
 * Terrain controller (spec §10).
 *
 * Terrain support is declared by the provider descriptor. When the
 * provider has no DEM source the controller reports `supported=false`
 * and `enable()` is a no-op — terrain is never faked with visual tricks.
 */

export class TerrainController {
  constructor(
    private readonly map: MapLibreMap,
    private readonly provider: MapProvider,
  ) {}

  get supported(): boolean {
    return this.provider.terrain != null;
  }

  /** Returns true when terrain was actually enabled. */
  async enable(): Promise<boolean> {
    const config = this.provider.terrain;
    if (!config) return false;
    try {
      if (!this.map.getSource(config.sourceId)) {
        this.map.addSource(config.sourceId, {
          type: "raster-dem",
          tiles: [config.tileUrl],
          encoding: config.encoding,
          tileSize: 256,
        });
      }
      this.map.setTerrain({
        source: config.sourceId,
        exaggeration: config.exaggeration ?? 1,
      });
      return true;
    } catch {
      return false;
    }
  }

  disable(): void {
    const config = this.provider.terrain;
    if (!config) return;
    this.map.setTerrain(null);
    if (this.map.getSource(config.sourceId)) {
      this.map.removeSource(config.sourceId);
    }
  }
}
