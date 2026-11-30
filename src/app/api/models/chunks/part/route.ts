import { apiHandler, jsonOk, rateLimitKey } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { z } from "zod";
import { storeModelChunk } from "@/services/model.service";

/**
 * PUT /api/models/chunks/part?uploadId=…&token=…&index=… — step 2.
 *
 * The raw request body is one ≤4MiB slice of the model file. It is
 * stored as a temporary object; the "complete" call assembles them.
 * A short query keeps the slice parsing trivial at the body cap.
 */
export const PUT = apiHandler(async (request: Request) => {
  await enforceRateLimit(rateLimitKey("model-chunk-part", request), 60, 60_000);
  const user = await requireUser();

  const url = new URL(request.url);
  const params = z
    .object({
      uploadId: z.string().min(4).max(64),
      token: z.string().min(16).max(128),
      index: z.coerce.number().int().min(0),
    })
    .safeParse({
      uploadId: url.searchParams.get("uploadId") ?? "",
      token: url.searchParams.get("token") ?? "",
      index: url.searchParams.get("index") ?? "",
    });
  if (!params.success) {
    return Response.json(
      { error: { code: "BAD_REQUEST", message: "پارامترهای بخش نامعتبر است." } },
      { status: 400 },
    );
  }

  const bytes = Buffer.from(await request.arrayBuffer());
  const result = await storeModelChunk(user, { ...params.data, bytes });
  return jsonOk({ part: result });
});
