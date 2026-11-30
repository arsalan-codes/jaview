import { apiHandler, jsonOk, parseBody, rateLimitKey } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { z } from "zod";
import { abortChunkedUpload, completeChunkedUpload } from "@/services/model.service";

/**
 * POST /api/models/chunks/complete — step 3 of the chunked fallback.
 * Assembles every stored slice, validates the assembled bytes with the
 * same rules as all upload paths, stores the file and creates the
 * record. `mode: "abort"` instead cancels and cleans up.
 */
export const POST = apiHandler(async (request: Request) => {
  await enforceRateLimit(rateLimitKey("model-chunk-complete", request), 12, 60_000);
  const user = await requireUser();

  const input = await parseBody(
    request,
    z.object({
      uploadId: z.string().min(4).max(64),
      token: z.string().min(16).max(128),
      name: z.string().min(1).max(255),
      size: z.number().int().positive(),
      totalParts: z.number().int().positive().max(16),
      mode: z.literal("abort").optional(),
    }),
  );

  if (input.mode === "abort") {
    const result = await abortChunkedUpload(user, input);
    return jsonOk(result);
  }

  const asset = await completeChunkedUpload(user, input);
  return jsonOk({ model: asset }, 201);
});
