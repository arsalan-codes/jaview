/**
 * Upload validation rules (spec §75).
 */

export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ALLOWED_EXTENSIONS = [
  "jpg",
  "jpeg",
  "png",
  "webp",
] as const;

/** 10 MB */
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

/** Up to 10 images per property (spec §15). */
export const MAX_IMAGES_PER_PROPERTY = 10;

export function isAllowedMime(mimeType: string): boolean {
  return (ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType);
}

export function isAllowedExtension(fileName: string): boolean {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  return (ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
}

/** Strip anything that is not a safe filename character. */
export function sanitizeFileName(name: string): string {
  const clean = name
    .replace(/[/\\?%*:|"<>]/g, "-")
    .replace(/[^\w.\-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return clean.slice(0, 120) || "image";
}

/**
 * Throws VALIDATION_ERROR with a Persian message.
 */
export function assertValidUpload(file: {
  name: string;
  type: string;
  size: number;
}): void {
  if (!file.type || !isAllowedMime(file.type)) {
    throw new Error(
      `نوع فایل «${file.name}» مجاز نیست. فقط jpg، jpeg، png و webp قابل قبول است.`,
    );
  }
  if (!isAllowedExtension(file.name)) {
    throw new Error(
      `پسوند فایل «${file.name}» مجاز نیست. فقط jpg، jpeg، png و webp قابل قبول است.`,
    );
  }
  if (!Number.isFinite(file.size) || file.size === 0) {
    throw new Error("فایل خالی است.");
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `حجم فایل «${file.name}» بیشتر از ۱۰ مگابایت است.`,
    );
  }
}
