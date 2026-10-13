"use client";

import dynamic from "next/dynamic";
import * as React from "react";

import type { MapMarker } from "./property-map-browser";

/**
 * Client-only wrapper around PropertyMapBrowser.
 *
 * Leaflet touches `window` at module scope, so importing it from a
 * Server Component crashes SSR ("window is not defined"). `ssr: false`
 * keeps the module out of the server bundle; the skeleton reserves the
 * same 420px height so hydration causes no layout shift.
 */
const DeferredMap = dynamic(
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

const Skeleton = () => (
  <div className="overflow-hidden rounded-card border border-border-soft shadow-card">
    <div className="h-[420px] w-full animate-pulse bg-muted/10" />
  </div>
);

/**
 * Mount Leaflet only once the browser is idle (or the container scrolls
 * into view on mobile grids) — map tiles otherwise beat the search
 * results for LCP on /properties. Older browsers fall back to a short
 * timeout so nothing stays a skeleton forever.
 */
export function PropertyMapBrowser(props: React.ComponentProps<typeof DeferredMap>) {
  const [mount, setMount] = React.useState(false);
  const gate = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (mount) return;
    const id =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(() => setMount(true), { timeout: 1800 })
        : window.setTimeout(() => setMount(true), 600);
    return () => {
      if (typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(id as number);
      } else {
        clearTimeout(id as number);
      }
    };
  }, [mount]);

  if (!mount) return <div ref={gate}><Skeleton /></div>;
  return <DeferredMap {...props} />;
}

export type { MapMarker };
