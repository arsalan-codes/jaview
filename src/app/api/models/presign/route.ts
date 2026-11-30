import { apiHandler, jsonOk, parseBody, rateLimitKey } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { z } from "zod";
import { presignModelUpload } from "@/services/model.service";

/**
 * POST /api/models/presign
 * JSON `{ name, size, type }` — step 1 of the direct-to-bucket upload.
 *
 * GLB models (up to 30MiB) cannot pass through a serverless request
 * body (~4.5MB cap), so the browser PUTs straight to the bucket with a
 * short-lived pre-authorized URL, then confirms via POST /api/models
 * (JSON) where the server downloads and validates the exact bytes.
 *
 * Drivers without presigning (local) answer `{ mode: "server" }` and
 * the client falls back to the multipart upload.
 */
export const POST = apiHandler(async (request: Request) => {
  await enforceRateLimit(rateLimitKey("model-presign", request), 10, 60_000);
  const user = await requireUser();

  const input = await parseBody(
    request,
    z.object({
      name: z.string().min(1).max(255),
      size: z.number().int().positive(),
      type: z.string().max(255).default(""),
    }),
  );

  const plan = await presignModelUpload(user, input);
  return jsonOk({ upload: plan });
});
