import { apiHandler, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { isAdmin } from "@/lib/rbac";
import { forbidden } from "@/lib/errors";
import { getStorage } from "@/lib/storage";
import { getBaseUrl } from "@/config/site";
import { site } from "@/config/site";

/**
 * POST /api/admin/storage-cors — admin repair utility.
 *
 * Model uploads stream from the browser straight to the object bucket
 * via pre-authorized PUTs; that requires the bucket to allow PUT from
 * our origins. This installs one FIXED policy (never caller-controlled):
 * GET/HEAD/PUT from the deployed origin(s) + localhost for development.
 */
export const POST = apiHandler(async () => {
  const user = await requireUser();
  if (!isAdmin(user)) {
    throw forbidden("فقط مدیر سامانه به این عملیات دسترسی دارد.");
  }

  const origins = [
    ...new Set(
      [getBaseUrl(), `https://${site.nameEn.toLowerCase()}.vercel.app`, "http://localhost:3000"]
        .map((origin) => origin.replace(/\/$/, ""))
        .filter(Boolean),
    ),
  ];

  const storage = getStorage();
  if (!storage.putCorsPolicy) {
    return jsonOk({ applied: false, reason: "driver does not support CORS configuration" });
  }

  await storage.putCorsPolicy(origins);
  return jsonOk({ applied: true, origins });
});
