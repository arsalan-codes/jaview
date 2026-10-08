import { apiHandler, jsonOk, rateLimitKey } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { uploadModelAsset } from "@/services/model.service";

/**
 * POST /api/models
 * multipart/form-data with one `file` entry (GLB or self-contained glTF).
 *
 * Ownership is taken from the session; the body never names an owner.
 * The server validates the bytes before anything is stored, so
 * `status: "ready"` in the response means the *server* accepted them.
 */
export const POST = apiHandler(async (request: Request) => {
  // Rate-limit before auth so an anonymous flood cannot reach storage.
  // Models are large, so the budget is tighter than for images.
  enforceRateLimit(rateLimitKey("model-upload", request), 10, 60_000);
  const user = await requireUser();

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
