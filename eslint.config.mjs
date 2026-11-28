import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated MapLibre worker (scripts/sync-maplibre-worker.mjs):
    "public/maplibre/**",
    // Vendored Draco decoder (three.js, copied by hand):
    "public/draco/**",
    // Local scratch workspace (gitignored, not part of the repo):
    ".arena/**",
  ]),
]);

export default eslintConfig;
