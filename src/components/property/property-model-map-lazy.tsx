"use client";

import dynamic from "next/dynamic";

/**
 * Client-only wrapper around PropertyModelMap.
 *
 * MapLibre and three.js touch `window`/WebGL at module scope, so the 3D
 * map never enters the server bundle; the skeleton reserves the same
 * height the map takes so hydration causes no layout shift. The chunk
 * is also deferred — a listing page that a visitor never scrolls to
 * never pays for the engine.
 */
const PropertyModelMap = dynamic(
  () => import("./property-model-map").then((m) => m.PropertyModelMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 w-full animate-pulse rounded-card bg-muted/10 sm:h-96" />
    ),
  },
);

export { PropertyModelMap };
