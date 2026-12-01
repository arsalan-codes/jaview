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

export type MapStyleFallback = {
  /** Secondary style URL, preferably self-hosted or covered by a provider plan. */
  styleUrl: string;
  /** Attribution required by the secondary style/tile source. */
  attribution: string;
};

export type MapProvider = {
  id: string;
  name: string;
  styleUrl: string;
  /** Extra attribution HTML shown by the AttributionControl. */
  attribution: string;
  /** Optional, operator-configured fallback style for unreliable tile networks. */
  fallback?: MapStyleFallback;
  /** Terrain support is declared per provider; null → terrain disabled. */
  terrain: TerrainProviderConfig | null;
};

export function createMapStyleFallback(
  styleUrl: string | undefined,
  attribution: string | undefined,
): MapStyleFallback | undefined {
  const candidate = styleUrl?.trim();
  const credit = attribution?.trim();
  if (!candidate || !credit) return undefined;
  const sameOriginPath = candidate.startsWith("/") && !candidate.startsWith("//");
  if (!sameOriginPath) {
    try {
      if (new URL(candidate).protocol !== "https:") return undefined;
    } catch {
      return undefined;
    }
  }
  return { styleUrl: candidate, attribution: credit };
}

const CONFIGURED_FALLBACK = createMapStyleFallback(
  process.env.NEXT_PUBLIC_MAP_FALLBACK_STYLE_URL,
  process.env.NEXT_PUBLIC_MAP_FALLBACK_ATTRIBUTION,
);

/** Mandatory OSM credit + the tile host credit. */
export const OSM_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>';

/**
 * The Jaview house style — a hand-written vector style over the
 * OpenFreeMap planet tiles (OpenMapTiles schema) in the brand palette:
 * soft blue-gray ground, light water, accent-tinted motorways and navy
 * place labels with Persian names first. Hosted under `public/styles/`
 * so no key and no build step is involved. The OSM attribution below
 * must remain visible (MapLibre renders it via AttributionControl).
 * Registered first so it is also the default provider.
 */
export const JAVIEW_MAP: MapProvider = {
  id: "jaview-map",
  name: "نقشه جاویو",
  styleUrl: "/styles/jaview.json",
  attribution: OSM_ATTRIBUTION,
  fallback: CONFIGURED_FALLBACK,
  terrain: null,
};

/**
 * Satellite imagery for the street/satellite toggle.
 *
 * The style is a static file under `public/` so no key and no
 * build-time step is involved. It layers Esri World Imagery
 * (the same tiles the 2D satellite maps already use) over the
 * OpenFreeMap vector source, so the satellite view keeps the
 * 3D building extrusions, roads and place labels instead of
 * going flat — the renderer detects the vector `building`
 * layer and adds its own extrusion on top, exactly as it does
 * for the Jaview style. The Esri credit travels with the raster
 * source itself (MapLibre renders it next to the OSM credit below).
 */
export const SATELLITE_IMAGERY: MapProvider = {
  id: "satellite-imagery",
  name: "ماهواره‌ای",
  styleUrl: "/styles/satellite.json",
  attribution: OSM_ATTRIBUTION,
  fallback: CONFIGURED_FALLBACK,
  terrain: null,
};

export const DEFAULT_MAP_PROVIDER_ID = JAVIEW_MAP.id;

const registry = new Map<string, MapProvider>();

for (const provider of [JAVIEW_MAP, SATELLITE_IMAGERY]) {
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
