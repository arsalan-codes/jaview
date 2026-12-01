import { apiHandler, jsonOk, rateLimitKey } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { MAX_IMAGES_PER_PROPERTY } from "@/lib/upload";
import { uploadImage } from "@/services/upload.service";

/**
 * POST /api/upload
 * multipart/form-data with one or more `files` entries.
 * Returns uploaded image descriptors for the property form.
 */

export const POST = apiHandler(async (request: Request) => {
  // The limit runs before auth so an anonymous flood cannot reach storage.
  await enforceRateLimit(rateLimitKey("upload", request), 20, 60_000);
  await requireUser();

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: { code: "BAD_REQUEST", message: "فرمت درخواست نامعتبر است." } }, { status: 400 });
  }

  const files = formData.getAll("files");
  if (!files.length || typeof files[0] === "string") {
    return Response.json({ error: { code: "BAD_REQUEST", message: "فایلی انتخاب نشده است." } }, { status: 400 });
  }

  if (files.length > MAX_IMAGES_PER_PROPERTY) {
    return Response.json(
      { error: { code: "BAD_REQUEST", message: `حداکثر ${MAX_IMAGES_PER_PROPERTY} تصویر مجاز است.` } },
      { status: 400 },
    );
  }

  const results = [];
  for (const file of files) {
    if (!(file instanceof File)) continue;
    try {
      const uploaded = await uploadImage(file);
      results.push(uploaded);
    } catch (error) {
      return Response.json({ error: { code: "UPLOAD_FAILED", message: error instanceof Error ? error.message : "آپلود ناموفق" } }, { status: 400 });
    }
  }

  return jsonOk({ images: results }, 201);
});
