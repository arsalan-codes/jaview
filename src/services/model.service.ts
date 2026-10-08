import { AppError, forbidden, notFound, validationError } from "@/lib/errors";
import {
  DEFAULT_GLT_LIMITS,
  validateGltf,
  type GltfBoundingBox,
} from "@/lib/gltf/validate";
import { logger } from "@/lib/logger";
import { isAdmin, type AuthUser } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { getStorage } from "@/lib/storage";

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

function assertAcceptable(file: File): void {
  const name = (file.name ?? "").toLowerCase();
  const dot = name.lastIndexOf(".");
  const extension = dot >= 0 ? name.slice(dot) : "";
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    throw validationError("فقط فایل‌های GLB یا glTF مجاز هستند.");
  }

  const type = (file.type ?? "").toLowerCase();
  if (type && !ALLOWED_MIME_TYPES.has(type)) {
    throw validationError(
      "نوع فایل مجاز نیست؛ خروجی GLB با تکسچرهای جاسازی‌شده بگیرید.",
    );
  }

  const limit = modelSizeLimitBytes();
  if (file.size > limit) {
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
