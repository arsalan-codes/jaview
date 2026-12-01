import { apiHandler, jsonOk, parseBody, rateLimitKey } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { z } from "zod";
import { initChunkedUpload } from "@/services/model.service";

/**
 * POST /api/models/chunks/init — step 1 of the chunked fallback.
 *
 * Models over the ~4.5MB serverless request-body cap travel as ≤4MiB
 * slices (PUT /api/models/chunks/part) that the final "complete" call
 * assembles, validates and stores. This registers the plan and hands
 * out an HMAC token binding the slices to the session. Nothing stored.
 */
export const POST = apiHandler(async (request: Request) => {
  await enforceRateLimit(rateLimitKey("model-chunk-init", request), 10, 60_000);
  const user = await requireUser();

  const input = await parseBody(
    request,
    z.object({
      name: z.string().min(1).max(255),
      size: z.number().int().positive(),
      type: z.string().max(255).default(""),
    }),
  );

  return jsonOk({ upload: initChunkedUpload(user, input) });
});
