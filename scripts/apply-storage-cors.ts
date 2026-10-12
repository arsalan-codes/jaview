/**
 * One-shot CLI wrapper around applyStorageCorsPolicy (see
 * src/lib/storage-cors.ts). Run during a temporary buildCommand patch
 * or locally with STORAGE_* env: `npx tsx scripts/apply-storage-cors.ts`.
 */
import { applyStorageCorsPolicy } from "../src/lib/storage-cors";

applyStorageCorsPolicy()
  .then((result) => {
    console.log(`CORS policy applied via ${result.via}.`);
  })
  .catch((error) => {
    console.error("apply-storage-cors FAILED:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
