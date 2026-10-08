import { setWorkerUrl } from "maplibre-gl";

/**
 * MapLibre's worker must be pointed at a real URL in this setup.
 *
 * Turbopack's production build does not resolve MapLibre's bundled
 * worker URL, which leaves vector tiles unparsed; pointing at the
 * served file (copied by `scripts/sync-maplibre-worker.mjs`) is
 * deterministic. The guard makes it idempotent, so every map on the
 * page — manager, location picker, placement editor — can call it.
 */
export const DEFAULT_WORKER_URL = "/maplibre/maplibre-gl-worker.mjs";

let workerUrlApplied = false;

export function ensureWorkerUrl(url: string = DEFAULT_WORKER_URL): void {
  if (workerUrlApplied) return;
  workerUrlApplied = true;
  setWorkerUrl(url);
}
