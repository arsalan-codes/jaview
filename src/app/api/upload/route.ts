import { apiHandler, jsonOk } from "@/lib/api";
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
  enforceRateLimit(`upload:${request.headers.get("x-forwarded-for") ?? "local"}`, 20, 60_000);
  await requireUser();

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonOk({ error: "فرمت درخواست نامعتبر است." }, 400);
  }

  const files = formData.getAll("files");
  if (!files.length || typeof files[0] === "string") {
    return jsonOk({ error: "فایلی انتخاب نشده است." }, 400);
  }

  if (files.length > MAX_IMAGES_PER_PROPERTY) {
    return jsonOk(
      { error: `حداکثر ${MAX_IMAGES_PER_PROPERTY} تصویر مجاز است.` },
      400,
    );
  }

  const results = [];
  for (const file of files) {
    if (!(file instanceof File)) continue;
    try {
      const uploaded = await uploadImage(file);
      results.push(uploaded);
    } catch (error) {
      return jsonOk({ error: error instanceof Error ? error.message : "آپلود ناموفق" }, 400);
    }
  }

  return jsonOk({ images: results }, 201);
});
