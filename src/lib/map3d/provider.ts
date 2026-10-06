/**
 * Map provider abstraction.
 *
 * Business logic never talks to a specific tile provider directly — it
 * asks the registry for a provider descriptor. Swapping OpenFreeMap for
 * self-hosted tiles (or another open provider) is a one-line registration
 * change; no renderer code is touched.
 *
 * Licensing: when using OpenStreetMap-derived tiles the OSM attribution
 * below must remain visible (MapLibre renders it via AttributionControl).
 */

export type TerrainProviderConfig = {
  /** Raster-DEM source id to create when terrain is enabled. */
  sourceId: string;
  /** Raster-DEM tile URL template. */
  tileUrl: string;
  encoding: "terrarium" | "mapbox";
  exaggeration?: number;
};

export type MapProvider = {
  id: string;
  name: string;
  styleUrl: string;
  /** Extra attribution HTML shown by the AttributionControl. */
  attribution: string;
  /** Terrain support is declared per provider; null → terrain disabled. */
  terrain: TerrainProviderConfig | null;
};

/** Mandatory OSM credit + the tile host credit. */
export const OSM_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>';

export const OPENFREEMAP_LIBERTY: MapProvider = {
  id: "openfreemap-liberty",
  name: "OpenFreeMap Liberty",
  styleUrl: "https://tiles.openfreemap.org/styles/liberty",
  attribution: OSM_ATTRIBUTION,
  terrain: null,
};

export const OPENFREEMAP_DARK: MapProvider = {
  id: "openfreemap-dark",
  name: "OpenFreeMap Dark",
  styleUrl: "https://tiles.openfreemap.org/styles/dark",
  attribution: OSM_ATTRIBUTION,
  terrain: null,
};

export const DEFAULT_MAP_PROVIDER_ID = OPENFREEMAP_LIBERTY.id;

const registry = new Map<string, MapProvider>();

for (const provider of [OPENFREEMAP_LIBERTY, OPENFREEMAP_DARK]) {
  registry.set(provider.id, provider);
}

/** Register (or replace) a provider — e.g. a self-hosted tile stack. */
export function registerMapProvider(provider: MapProvider): void {
  registry.set(provider.id, provider);
}

/** All providers currently registered (for style selectors). */
export function listMapProviders(): MapProvider[] {
  return [...registry.values()];
}

/** Resolve a provider by id, falling back to the default provider. */
export function getMapProvider(id?: string): MapProvider {
  if (id) {
    const found = registry.get(id);
    if (found) return found;
  }
  const fallback = registry.get(DEFAULT_MAP_PROVIDER_ID);
  if (!fallback) {
    throw new Error("No default map provider registered");
  }
  return fallback;
}
