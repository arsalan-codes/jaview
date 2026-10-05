"use client";

import dynamic from "next/dynamic";

import type { MapMarker } from "./property-map-browser";

/**
 * Client-only wrapper around PropertyMapBrowser.
 *
 * Leaflet touches `window` at module scope, so importing it from a
 * Server Component crashes SSR ("window is not defined"). `ssr: false`
 * keeps the module out of the server bundle; the skeleton reserves the
 * same 420px height so hydration causes no layout shift.
 */
const PropertyMapBrowser = dynamic(
  () => import("./property-map-browser").then((m) => m.PropertyMapBrowser),
  {
    ssr: false,
    loading: () => (
      <div className="overflow-hidden rounded-card border border-border-soft shadow-card">
        <div className="h-[420px] w-full animate-pulse bg-muted/10" />
      </div>
    ),
  },
);

export { PropertyMapBrowser };
export type { MapMarker };
