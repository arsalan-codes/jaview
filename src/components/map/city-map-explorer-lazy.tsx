"use client";

import dynamic from "next/dynamic";

/**
 * Client-only wrapper around CityMapExplorer.
 *
 * Leaflet touches `window` at module scope, so importing it from a
 * Server Component crashes SSR ("window is not defined"). `ssr: false`
 * keeps the module out of the server bundle; the placeholder reserves
 * the same viewport height so there is no layout shift.
 */
const CityMapExplorer = dynamic(
  () => import("./city-map-explorer").then((m) => m.CityMapExplorer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[calc(100dvh_-_4rem)] w-full items-center justify-center bg-primary-950">
        <span className="text-sm text-white/60">در حال بارگذاری نقشه…</span>
      </div>
    ),
  },
);

export { CityMapExplorer };
