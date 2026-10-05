"use client";

import dynamic from "next/dynamic";

/**
 * Client-only wrapper around MapView.
 *
 * Leaflet touches `window` at module scope, so importing it from a
 * Server Component crashes SSR ("window is not defined"). `ssr: false`
 * keeps the module out of the server bundle; the skeleton reserves the
 * same height (h-64) so hydration causes no layout shift.
 */
const MapView = dynamic(() => import("./map-view").then((m) => m.MapView), {
  ssr: false,
  loading: () => (
    <div className="h-64 w-full animate-pulse rounded-card bg-muted/10" />
  ),
});

export { MapView };
