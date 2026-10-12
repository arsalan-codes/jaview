import { AppError, forbidden, notFound, validationError } from "@/lib/errors";
import {
  DEFAULT_GLT_LIMITS,
  validateGltf,
  type GltfBoundingBox,
} from "@/lib/gltf/validate";
import { logger } from "@/lib/logger";
import { isAdmin, type AuthUser } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { generateStorageKey, getStorage } from "@/lib/storage";
import { isStorableKey } from "@/lib/file-url";

/**
 * 3D model asset domain service.
 *
 * The upload path is deliberately server-authoritative: the browser's
 * own checks are ignored, the bytes are validated here (size, GLB
 * structure, external references, budgets), and `ready` is only ever
 * set after *this* validation passes. Ownership always comes from the
 * session — never from the request body.
 */

/** Default 30 MiB, overridable with MODEL_MAX_MB. */
export function modelSizeLimitBytes(): number {
  const raw = process.env.MODEL_MAX_MB;
  if (raw !== undefined && raw.trim() !== "") {
    const mb = Number(raw);
    if (Number.isFinite(mb) && mb > 0) return Math.round(mb * 1024 * 1024);
  }
  return DEFAULT_GLT_LIMITS.maxSizeBytes;
}

const ALLOWED_EXTENSIONS = new Set([".glb", ".gltf"]);
const ALLOWED_MIME_TYPES = new Set([
  "model/gltf-binary",
  "model/gltf+json",
  "application/octet-stream",
  "",
]);

function assertAcceptable(input: { name?: unknown; type?: unknown; size?: unknown }): void {
  const name = String(input.name ?? "").toLowerCase();
  const dot = name.lastIndexOf(".");
  const extension = dot >= 0 ? name.slice(dot) : "";
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    throw validationError("فقط فایل‌های GLB یا glTF مجاز هستند.");
  }

  const type = String(input.type ?? "").toLowerCase();
  if (type && !ALLOWED_MIME_TYPES.has(type)) {
    throw validationError(
      "نوع فایل مجاز نیست؛ خروجی GLB با تکسچرهای جاسازی‌شده بگیرید.",
    );
  }

  const size = Number(input.size);
  if (!Number.isFinite(size) || size <= 0) {
    throw validationError("فایل خالی است.");
  }

  const limit = modelSizeLimitBytes();
  if (size > limit) {
    throw new AppError(
      "PAYLOAD_TOO_LARGE",
      `حجم فایل از ${Math.round(limit / 1024 / 1024)} مگابایت بیشتر است.`,
    );
  }
}

/* ------------------------------------------------------------------ */
/* DTOs                                                               */
/* ------------------------------------------------------------------ */

export type ModelAssetDto = {
  id: string;
  name: string;
  url: string;
  key: string;
  size: number;
  mimeType: string;
  checksum: string;
  status: string;
  error: string | null;
  version: number;
  boundingBox: GltfBoundingBox | null;
  triangleCount: number | null;
  textureCount: number | null;
  createdAt: string;
  updatedAt: string;
};

export type ModelAssetRow = {
  id: string;
  key: string;
  name: string;
  size: number;
  mimeType: string;
  checksum: string;
  status: string;
  error: string | null;
  version: number;
  boundingBox: unknown;
  triangleCount: number | null;
  textureCount: number | null;
  createdAt: Date;
  updatedAt: Date;
};

export function toModelAssetDto(row: ModelAssetRow): ModelAssetDto {
  return {
    id: row.id,
    name: row.name,
    url: getStorage().publicUrl(row.key),
    key: row.key,
    size: row.size,
    mimeType: row.mimeType,
    checksum: row.checksum,
    status: row.status,
    error: row.error,
    version: row.version,
    boundingBox: (row.boundingBox as GltfBoundingBox | null) ?? null,
    triangleCount: row.triangleCount,
    textureCount: row.textureCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* Upload                                                             */
/* ------------------------------------------------------------------ */

/**
 * Stage → validate → ready.
 *
 * The file is only written to storage once the server's own
 * validation has passed; a rejected upload stores nothing and
 * leaves no record. `ready` therefore means "the server checked
 * these exact bytes", never "the browser said so".
 */
export async function uploadModelAsset(user: AuthUser, file: File) {
  assertAcceptable(file);

  const bytes = Buffer.from(await file.arrayBuffer());
  const report = validateGltf(bytes, { maxSizeBytes: modelSizeLimitBytes() });

  if (!report.valid) {
    logger.warn("Model validation failed", {
      userId: user.id,
      name: file.name,
      errors: report.errors,
    });
    throw validationError(
      "فایل مدل از اعتبارسنجی سرور رد نشد.",
      report.errors.map((message) => ({ path: "file", message })),
    );
  }

  const name = file.name || "model.glb";
  const mimeType =
    file.type || (name.toLowerCase().endsWith(".gltf") ? "model/gltf+json" : "model/gltf-binary");

  const stored = await getStorage().store(bytes, {
    originalName: name,
    contentType: mimeType,
  });

  const asset = await prisma.modelAsset.create({
    data: {
      ownerId: user.id,
      key: stored.key,
      name,
      size: bytes.length,
      mimeType,
      checksum: report.checksum,
      status: "ready",
      boundingBox: report.boundingBox
        ? (JSON.parse(JSON.stringify(report.boundingBox)) as object)
        : undefined,
      triangleCount: report.triangles,
      textureCount: report.textureCount,
    },
  });

  logger.info("Model asset uploaded", {
    assetId: asset.id,
    userId: user.id,
    size: bytes.length,
    triangles: report.triangles,
  });

  return toModelAssetDto(asset);
}

/* ------------------------------------------------------------------ */
/* Direct-to-bucket upload (models exceed platform body limits)       */
/* ------------------------------------------------------------------ */

/**
 * Step 1 of the direct flow: hand out a short-lived pre-authorized PUT
 * URL so the browser can stream the file straight to the bucket.
 * Serverless platforms cap request bodies (~4.5MB on Vercel) while the
 * GLB limit is 30MiB — so big models must not pass through the API.
 * Drivers without presigning (local) answer `mode: "server"` and the
 * client falls back to the multipart upload above.
 */
export async function presignModelUpload(
  user: AuthUser,
  input: { name: string; size: number; type: string },
) {
  assertAcceptable({
    name: input.name,
    type: input.type,
    size: input.size,
  });

  const mimeType =
    input.type ||
    (input.name.toLowerCase().endsWith(".gltf")
      ? "model/gltf+json"
      : "model/gltf-binary");

  const key = generateStorageKey(mimeType, input.name);
  const uploadUrl = await getStorage().presignPut?.(key, mimeType);

  if (!uploadUrl) {
    return { mode: "server" as const };
  }

  logger.info("Model presigned upload issued", {
    userId: user.id,
    key,
    size: input.size,
  });
  return { mode: "direct" as const, key, uploadUrl, contentType: mimeType };
}

/**
 * Step 2 of the direct flow: the bytes are already in the bucket under
 * `key` (placed via the pre-authorized PUT). Download them, run the
 * exact same server validation as the multipart path, and only then
 * create the record. A rejected confirm deletes the stored object —
 * rejected uploads leave nothing behind.
 */
export async function confirmModelUpload(
  user: AuthUser,
  input: { key: string; name: string; size: number },
) {
  const key = input.key;
  if (!isStorableKey(key)) {
    throw validationError("کلید فایل نامعتبر است.");
  }

  const bytes = await getStorage().readBuffer(key);
  if (!bytes) {
    throw notFound("فایل در انبار پیدا نشد؛ دوباره آپلود کنید.");
  }
  if (bytes.length !== input.size) {
    await getStorage().delete(key);
    throw validationError("حجم فایل با ثبت اولیه هم‌خوان نیست؛ دوباره آپلود کنید.");
  }

  const report = validateGltf(bytes, { maxSizeBytes: modelSizeLimitBytes() });
  if (!report.valid) {
    await getStorage().delete(key);
    logger.warn("Direct model validation failed", {
      userId: user.id,
      key,
      errors: report.errors,
    });
    throw validationError(
      "فایل مدل از اعتبارسنجی سرور رد نشد.",
      report.errors.map((message) => ({ path: "file", message })),
    );
  }

  const name = input.name || "model.glb";
  const mimeType =
    name.toLowerCase().endsWith(".gltf") ? "model/gltf+json" : "model/gltf-binary";

  const asset = await prisma.modelAsset.create({
    data: {
      ownerId: user.id,
      key,
      name,
      size: bytes.length,
      mimeType,
      checksum: report.checksum,
      status: "ready",
      boundingBox: report.boundingBox
        ? (JSON.parse(JSON.stringify(report.boundingBox)) as object)
        : undefined,
      triangleCount: report.triangles,
      textureCount: report.textureCount,
    },
  });

  logger.info("Model asset confirmed (direct upload)", {
    assetId: asset.id,
    userId: user.id,
    size: bytes.length,
    triangles: report.triangles,
  });

  return toModelAssetDto(asset);
}

/* ------------------------------------------------------------------ */
/* Read / delete                                                      */
/* ------------------------------------------------------------------ */

async function findOwnedAsset(user: AuthUser, id: string) {
  const asset = await prisma.modelAsset.findUnique({ where: { id } });
  if (!asset) throw notFound("مدل سه‌بعدی پیدا نشد.");
  if (asset.ownerId !== user.id && !isAdmin(user)) {
    throw forbidden("شما به این فایل دسترسی ندارید.");
  }
  return asset;
}

export async function getModelAsset(user: AuthUser, id: string) {
  const asset = await findOwnedAsset(user, id);
  return toModelAssetDto(asset);
}

/**
 * Delete an asset: unlink it from every property (clearing their
 * placement confirmation, because a confirmed placement cannot
 * survive the file it pointed at), cascade away the placement rows,
 * then remove the bytes from storage.
 */
export async function deleteModelAsset(user: AuthUser, id: string) {
  const asset = await findOwnedAsset(user, id);

  // Properties whose placement referenced this file (direct link
  // and via the placement row) lose their confirmation.
  const placements = await prisma.modelPlacement.findMany({
    where: { assetId: asset.id },
    select: { propertyId: true },
  });
  const affectedPropertyIds = new Set<string>(placements.map((p) => p.propertyId));

  await prisma.$transaction([
    prisma.property.updateMany({
      where: {
        OR: [{ modelAssetId: asset.id }, { id: { in: [...affectedPropertyIds] } }],
      },
      data: { modelAssetId: null, placementConfirmed: false },
    }),
    // Placement rows cascade with the asset delete below; reset the
    // confirmation flag first so nothing is left dangling.
    prisma.modelPlacement.updateMany({
      where: { assetId: asset.id, confirmed: true },
      data: { confirmed: false, confirmedAt: null },
    }),
    prisma.modelAsset.delete({ where: { id: asset.id } }),
  ]);

  await getStorage()
    .delete(asset.key)
    .catch((error: unknown) =>
      logger.warn("Model file delete failed", {
        key: asset.key,
        message: error instanceof Error ? error.message : String(error),
      }),
    );

  logger.info("Model asset deleted", { assetId: asset.id, userId: user.id });
}
