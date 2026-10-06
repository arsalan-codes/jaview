"use client";

import dynamic from "next/dynamic";

/**
 * Client-only wrapper around Map3DExplorer.
 *
 * MapLibre GL touches `window`/WebGL at module scope, so the engine never
 * enters the server bundle (`ssr: false`). The placeholder reserves the
 * same viewport height to avoid layout shift.
 */
const Map3DExplorer = dynamic(
  () => import("./map3d-explorer").then((m) => m.Map3DExplorer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[calc(100dvh_-_4rem)] w-full items-center justify-center bg-primary-950">
        <span className="text-sm text-white/60">
          در حال آماده‌سازی نقشه سه‌بعدی…
        </span>
      </div>
    ),
  },
);

export { Map3DExplorer };
