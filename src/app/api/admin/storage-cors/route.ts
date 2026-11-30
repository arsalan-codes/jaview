import { apiHandler, jsonOk, rateLimitKey } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { isAdmin } from "@/lib/rbac";
import { forbidden } from "@/lib/errors";
import { applyStorageCorsPolicy, storageCorsOrigins } from "@/lib/storage-cors";

/**
 * POST /api/admin/storage-cors — admin repair utility.
 *
 * Model uploads stream from the browser straight to the object bucket
 * via pre-authorized PUTs; that requires the bucket to allow PUT from
 * our origins. This installs one FIXED policy (never caller-controlled):
 * GET/HEAD/PUT from the deployed origin(s) + localhost for development.
 *
 * Access: an admin session, or a request carrying
 * `x-repair-token: $CORS_REPAIR_TOKEN` (emergency break-glass when no
 * admin credentials are at hand; the token lives only in server env).
 */
export const POST = apiHandler(async (request: Request) => {
  await enforceRateLimit(rateLimitKey("cors-repair", request), 3, 10 * 60_000);
  const repairToken = process.env.CORS_REPAIR_TOKEN;
  const provided = request.headers.get("x-repair-token");
  if (!(repairToken && provided && provided === repairToken)) {
    const user = await requireUser();
    if (!isAdmin(user)) {
      throw forbidden("فقط مدیر سامانه به این عملیات دسترسی دارد.");
    }
  }

  const origins = storageCorsOrigins();
  const result = await applyStorageCorsPolicy(origins);
  return jsonOk({ applied: true, via: result.via, origins });
});
