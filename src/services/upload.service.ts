import sharp from "sharp";

import { getStorage } from "@/lib/storage";
import { assertValidUpload, sanitizeFileName } from "@/lib/upload";
import { validationError } from "@/lib/errors";

/**
 * Image processing + storage service.
 *
 * Accepts a browser File, validates it, normalizes it to a
 * reasonably sized WebP, then hands it to the configured
 * storage adapter (local / S3 / R2).
 */

const MAX_EDGE = 1600;
const WEBP_QUALITY = 82;

export interface UploadedImage {
  url: string;
  key: string;
  size: number;
  width: number | null;
  height: number | null;
}

export async function uploadImage(file: File): Promise<UploadedImage> {
  assertValidUpload({ name: file.name, type: file.type, size: file.size });

  const raw = Buffer.from(await file.arrayBuffer());

  let processed: Buffer = raw;
  let width: number | null = null;
  let height: number | null = null;

  try {
    const image = sharp(raw);
    const metadata = await image.metadata();
    width = metadata.width ?? null;
    height = metadata.height ?? null;

    let pipeline = sharp(raw, { failOn: "none" });
    if (metadata.width && metadata.width > MAX_EDGE) {
      pipeline = pipeline.resize({ width: MAX_EDGE, withoutEnlargement: true });
    }
    processed = await pipeline.webp({ quality: WEBP_QUALITY, effort: 4 }).toBuffer();
  } catch {
    // Not an image sharp can read — let storage store the original bytes.
    processed = raw;
  }

  const stored = await getStorage().store(processed, {
    originalName: sanitizeFileName(file.name),
    contentType: "image/webp",
  });

  return {
    url: stored.url,
    key: stored.key,
    size: processed.length,
    width,
    height,
  };
}

export async function deleteImage(key: string): Promise<void> {
  await getStorage().delete(key);
}

export function toValidationError(error: unknown) {
  const message = error instanceof Error ? error.message : "آپلود فایل ناموفق بود.";
  return validationError(message);
}
