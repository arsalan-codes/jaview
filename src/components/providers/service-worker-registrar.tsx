"use client";

import * as React from "react";

/** Registers the service worker once on mount (production only). */
export function ServiceWorkerRegistrar() {
  React.useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Registration failures are non-fatal.
    });
  }, []);

  return null;
}
