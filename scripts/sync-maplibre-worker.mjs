import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Copies the MapLibre worker (and its shared chunk) into `public/` so the
 * engine can point `setWorkerUrl` at a self-hosted module worker.
 *
 * Turbopack's production build does not bundle MapLibre's worker URL
 * correctly (the worker request falls back to HTML), which breaks vector
 * tile parsing. Serving the worker from `public/maplibre` is deterministic
 * across dev/prod. Files are version-locked to the installed package —
 * they are regenerated on every build, never edited by hand.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules", "maplibre-gl", "dist");
const target = join(root, "public", "maplibre");

const FILES = ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"];

if (!existsSync(source)) {
  console.error("[sync-maplibre-worker] maplibre-gl is not installed");
  process.exit(1);
}

mkdirSync(target, { recursive: true });
for (const file of FILES) {
  copyFileSync(join(source, file), join(target, file));
  console.log(`[sync-maplibre-worker] ${file} → public/maplibre/${file}`);
}
