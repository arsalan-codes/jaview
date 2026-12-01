import { apiHandler, jsonOk, parseBody, rateLimitKey } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import {
  confirmModelUpload,
  uploadModelAsset,
} from "@/services/model.service";
import { z } from "zod";

/**
 * POST /api/models — two request shapes:
 *
 * 1. multipart/form-data with one `file` entry — the classic server-side
 *    upload (used by drivers without presigning, e.g. local storage).
 * 2. JSON `{ key, name, size, uploadToken }` — step 2 of the direct-to-bucket flow:
 *    the bytes were already PUT to the bucket via a pre-authorized URL
 *    (models are too large for a serverless request body); the server
 *    downloads and validates the exact bytes before creating the record.
 *
 * Ownership is taken from the session; the body never names an owner.
 * `status: "ready"` in the response means the *server* accepted the
 * bytes it fetched itself.
 */
export const POST = apiHandler(async (request: Request) => {
  // Rate-limit before auth so an anonymous flood cannot reach storage.
  // Models are large, so the budget is tighter than for images.
  await enforceRateLimit(rateLimitKey("model-upload", request), 10, 60_000);
  const user = await requireUser();

  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    const input = await parseBody(
      request,
      z.object({
        key: z.string().min(1).max(255),
        name: z.string().min(1).max(255),
        size: z.number().int().positive(),
        uploadToken: z.string().min(20).max(2048),
      }),
    );
    const asset = await confirmModelUpload(user, input);
    return jsonOk({ model: asset }, 201);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json(
      { error: { code: "BAD_REQUEST", message: "فرمت درخواست نامعتبر است." } },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return Response.json(
      { error: { code: "BAD_REQUEST", message: "فایلی انتخاب نشده است." } },
      { status: 400 },
    );
  }

  const asset = await uploadModelAsset(user, file);
  return jsonOk({ model: asset }, 201);
});
