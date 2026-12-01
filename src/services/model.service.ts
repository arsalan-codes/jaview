import { AppError, conflict, forbidden, notFound, validationError } from "@/lib/errors";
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
import { createPrivateFileUrl } from "@/lib/private-file-token";
import { createModelUploadToken, verifyModelUploadToken } from "@/lib/model-upload-token";
import {
  chunkKey,
  chunkPrefix,
  chunkUploadToken,
  verifyChunkUploadToken,
} from "@/lib/upload-chunks";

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
function modelSizeLimitBytes(): number {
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
  ownerId: string;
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
    // Models always use the authenticated same-origin proxy, even when
    // image uploads are configured with a public CDN base URL.
    url: createPrivateFileUrl(row.key, row.ownerId),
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

  // The browser receives a PUT URL for a temporary staging key only.
  // The permanent key is signed into the token but is never the PUT target,
  // so an unexpired URL cannot mutate a validated ModelAsset after confirm.
  const key = generateStorageKey(mimeType, input.name);
  let finalKey = generateStorageKey(mimeType, input.name);
  while (finalKey === key) finalKey = generateStorageKey(mimeType, input.name);
  const uploadUrl = await getStorage().presignPut?.(key, mimeType);

  if (!uploadUrl) {
    return { mode: "server" as const };
  }

  const uploadToken = createModelUploadToken({
    key, finalKey, ownerId: user.id, name: input.name, size: input.size, mimeType,
  });
  logger.info("Model presigned upload issued", { userId: user.id, key, size: input.size });
  return { mode: "direct" as const, key, uploadUrl, contentType: mimeType, uploadToken };
}

/**
 * Step 2 of the direct flow: bytes arrive at a temporary key. The server
 * validates the bytes and copies them into a different, server-only final
 * key before the database record is created.
 */
export async function confirmModelUpload(
  user: AuthUser,
  input: { key: string; name: string; size: number; uploadToken: string },
) {
  const key = input.key;
  const claims = verifyModelUploadToken(input.uploadToken, {
    key, ownerId: user.id, name: input.name, size: input.size,
  });
  if (!claims) throw forbidden("مجوز تأیید این آپلود معتبر نیست یا منقضی شده است.");
  if (!isStorableKey(key) || !isStorableKey(claims.finalKey)) {
    throw validationError("کلید فایل آپلود نامعتبر است.");
  }

  const finalKey = claims.finalKey;
  const existing = await prisma.modelAsset.findUnique({
    where: { key: finalKey },
    select: { id: true },
  });
  if (existing) throw conflict("این آپلود قبلاً تأیید شده است.");

  assertAcceptable({ name: claims.name, type: claims.mimeType, size: claims.size });
  const storage = getStorage();
  const metadata = await storage.head(key);
  if (!metadata) throw notFound("فایل موقت آپلود پیدا نشد؛ دوباره آپلود کنید.");
  if (metadata.contentLength !== claims.size) {
    await storage.delete(key);
    throw validationError("حجم فایل با ثبت اولیه هم‌خوانی ندارد؛ دوباره آپلود کنید.");
  }

  // Read at most the declared size plus one byte. If the still-valid PUT
  // URL replaced the staging object with a larger file after HEAD, this
  // bounded range catches it without buffering an unbounded object.
  const bytes = await storage.readBuffer(key, { start: 0, end: claims.size });
  if (!bytes) throw notFound("فایل موقت آپلود پیدا نشد؛ دوباره آپلود کنید.");
  if (bytes.length !== claims.size) {
    await storage.delete(key);
    throw validationError("حجم فایل با ثبت اولیه هم‌خوانی ندارد؛ دوباره آپلود کنید.");
  }

  const report = validateGltf(bytes, { maxSizeBytes: modelSizeLimitBytes() });
  if (!report.valid) {
    await storage.delete(key);
    logger.warn("Direct model validation failed", { userId: user.id, key, errors: report.errors });
    throw validationError(
      "فایل مدل از اعتبارسنجی سرور رد نشد.",
      report.errors.map((message) => ({ path: "file", message })),
    );
  }

  // The presigned URL can only mutate the staging key. The final key is
  // written server-side after validation and never exposed to the browser.
  await storage.put(finalKey, bytes, claims.mimeType);

  let asset;
  try {
    asset = await prisma.modelAsset.create({
      data: {
        ownerId: user.id, key: finalKey, name: claims.name, size: bytes.length,
        mimeType: claims.mimeType, checksum: report.checksum, status: "ready",
        boundingBox: report.boundingBox
          ? (JSON.parse(JSON.stringify(report.boundingBox)) as object)
          : undefined,
        triangleCount: report.triangles, textureCount: report.textureCount,
      },
    });
  } catch (error) {
    // Concurrent confirmation can race on the same unique final key.
    // Keep the object if another request successfully registered it.
    const committed = await prisma.modelAsset.findUnique({
      where: { key: finalKey },
      select: { id: true },
    }).catch(() => null);
    if (!committed) await storage.delete(finalKey).catch(() => undefined);
    throw error;
  }

  // The URL remains valid only for the staging key. Delete its object after
  // registration; a late PUT can recreate only an unreferenced temp object.
  await storage.delete(key).catch((error) => {
    logger.warn("Temporary model upload cleanup failed", {
      userId: user.id,
      key,
      message: error instanceof Error ? error.message : String(error),
    });
  });

  logger.info("Model asset confirmed (direct upload)", {
    assetId: asset.id, userId: user.id, size: bytes.length, triangles: report.triangles,
  });
  return toModelAssetDto(asset);
}

/* ------------------------------------------------------------------ */
/* Chunked upload (server-relayed slices; no CORS dependency)         */
/* ------------------------------------------------------------------ */

/** 4MiB slices stay well under the ~4.5MB serverless request-body cap. */
const MODEL_CHUNK_PART_SIZE = 4 * 1024 * 1024;

const MAX_MODEL_PARTS = Math.ceil(32 * 1024 * 1024 / MODEL_CHUNK_PART_SIZE);

async function deleteChunkObjects(prefix: string, totalParts: number): Promise<void> {
  const storage = getStorage();
  for (let index = 0; index < totalParts; index += 1) {
    try {
      await storage.delete(chunkKey(prefix, index));
    } catch {
      // Best-effort cleanup; orphans are harmless temporary objects.
    }
  }
}

/**
 * Step 1 of the chunked fallback: register an upload plan and hand out
 * an HMAC token binding the slices to this session. Nothing is stored.
 */
export function initChunkedUpload(user: AuthUser, input: { name: string; size: number; type: string }) {
  assertAcceptable({
    name: input.name,
    type: input.type,
    size: input.size,
  });

  const uploadId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return {
    uploadId,
    token: chunkUploadToken(uploadId, user.id),
    partSize: MODEL_CHUNK_PART_SIZE,
    totalParts: Math.max(1, Math.ceil(input.size / MODEL_CHUNK_PART_SIZE)),
  };
}

/**
 * Step 2: store one ≤4MiB slice as a temporary object. The raw body is
 * the slice — no multipart parsing. Throws when the slice is empty or
 * oversized, or the token does not bind this upload to this session.
 */
export async function storeModelChunk(
  user: AuthUser,
  input: { uploadId: string; token: string; index: number; bytes: Buffer },
) {
  if (!verifyChunkUploadToken(input.uploadId, user.id, input.token)) {
    throw forbidden("توکن آپلود نامعتبر است.");
  }
  if (!Number.isInteger(input.index) || input.index < 0 || input.index >= MAX_MODEL_PARTS) {
    throw validationError("شمارهٔ بخش نامعتبر است.");
  }
  if (input.bytes.length === 0 || input.bytes.length > MODEL_CHUNK_PART_SIZE + 1024) {
    throw validationError("حجم بخش نامعتبر است.");
  }

  const key = chunkKey(chunkPrefix(input.uploadId), input.index);
  await getStorage().put(key, input.bytes, "application/octet-stream");
  return { index: input.index, size: input.bytes.length };
}

/**
 * Step 3: assemble the slices, run the exact same server validation as
 * every other path, store the assembled file and create the record.
 * Rejected or incomplete uploads clean their chunks up.
 */
export async function completeChunkedUpload(
  user: AuthUser,
  input: { uploadId: string; token: string; name: string; size: number; totalParts: number },
) {
  if (!verifyChunkUploadToken(input.uploadId, user.id, input.token)) {
    throw forbidden("توکن آپلود نامعتبر است.");
  }
  assertAcceptable({ name: input.name, type: "", size: input.size });

  const totalParts = Math.floor(input.totalParts);
  if (
    !Number.isInteger(totalParts) ||
    totalParts < 1 ||
    totalParts > MAX_MODEL_PARTS ||
    totalParts !== Math.ceil(input.size / MODEL_CHUNK_PART_SIZE)
  ) {
    throw validationError("تعداد بخش‌ها با حجم فایل هم‌خوان نیست.");
  }

  const prefix = chunkPrefix(input.uploadId);
  const storage = getStorage();
  const parts: Buffer[] = [];
  for (let index = 0; index < totalParts; index += 1) {
    const chunk = await storage.readBuffer(chunkKey(prefix, index));
    if (!chunk) {
      await deleteChunkObjects(prefix, totalParts);
      throw validationError("بخشی از فایل دریافت نشد؛ دوباره تلاش کنید.");
    }
    parts.push(chunk);
  }
  const bytes = Buffer.concat(parts);

  if (bytes.length !== input.size) {
    await deleteChunkObjects(prefix, totalParts);
    throw validationError("حجم فایل دریافتی با ثبت اولیه هم‌خوان نیست؛ دوباره تلاش کنید.");
  }

  const name = input.name || "model.glb";
  const mimeType = name.toLowerCase().endsWith(".gltf") ? "model/gltf+json" : "model/gltf-binary";
  const report = validateGltf(bytes, { maxSizeBytes: modelSizeLimitBytes() });
  if (!report.valid) {
    await deleteChunkObjects(prefix, totalParts);
    logger.warn("Chunked model validation failed", {
      userId: user.id,
      name,
      errors: report.errors,
    });
    throw validationError(
      "فایل مدل از اعتبارسنجی سرور رد نشد.",
      report.errors.map((message) => ({ path: "file", message })),
    );
  }

  const stored = await storage.store(bytes, { originalName: name, contentType: mimeType });
  await deleteChunkObjects(prefix, totalParts);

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

  logger.info("Model asset uploaded (chunked)", {
    assetId: asset.id,
    userId: user.id,
    size: bytes.length,
    parts: totalParts,
    triangles: report.triangles,
  });

  return toModelAssetDto(asset);
}

/** Cancel an in-flight chunked upload: delete every stored slice. */
export async function abortChunkedUpload(
  user: AuthUser,
  input: { uploadId: string; token: string; totalParts: number },
) {
  if (!verifyChunkUploadToken(input.uploadId, user.id, input.token)) {
    throw forbidden("توکن آپلود نامعتبر است.");
  }
  const totalParts = Math.min(Math.max(1, Math.floor(input.totalParts) || 1), MAX_MODEL_PARTS);
  await deleteChunkObjects(chunkPrefix(input.uploadId), totalParts);
  return { aborted: true };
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
 * The signed-in user's own 3D model assets, newest first — the
 * specialist workspace listing. Ownership comes from the session.
 */
export async function listUserModels(user: AuthUser, limit = 24) {
  return prisma.modelAsset.findMany({
    where: { ownerId: user.id },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      name: true,
      size: true,
      status: true,
      error: true,
      triangleCount: true,
      textureCount: true,
      createdAt: true,
      _count: { select: { properties: true } },
    },
  });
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
