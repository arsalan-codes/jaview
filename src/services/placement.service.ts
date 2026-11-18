import { boundaryPin, sameCoordinate } from "@/lib/geo/boundary";
import { conflict, forbidden, notFound, validationError } from "@/lib/errors";
import { PLACE_TRANSFORM_VERSION } from "@/lib/map3d/placement";
import { logger } from "@/lib/logger";
import { canManageProperty, isAdmin, type AuthUser } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import {
  toModelAssetDto,
  type ModelAssetDto,
  type ModelAssetRow,
} from "@/services/model.service";
import type {
  LocationUpdateInput,
  PlacementInput,
} from "@/validations/placement";
import { normalisePlacement } from "@/validations/placement";

/**
 * Location + 3D placement domain service.
 *
 * Three invariants are enforced here:
 *
 *  1. Ownership always comes from the session (`canManageProperty`).
 *  2. Changing the location, the file or the transform invalidates
 *     any prior placement confirmation.
 *  3. Placement saves are optimistic — a save must carry the version
 *     it read, otherwise it is a 409 instead of a silent overwrite.
 */

/* ------------------------------------------------------------------ */
/* DTOs                                                               */
/* ------------------------------------------------------------------ */

export type ModelPlacementDto = {
  id: string;
  propertyId: string;
  assetId: string;
  version: number;
  transformVersion: number;
  confirmed: boolean;
  confirmedAt: string | null;
  anchorType: string;
  anchorPoint: [number, number, number];
  unitCorrection: string;
  scale: number;
  headingDegrees: number;
  frontAxis: string;
  elevationOffset: number;
  eastOffset: number;
  northOffset: number;
  asset: ModelAssetDto | null;
};

type PlacementRow = {
  id: string;
  propertyId: string;
  assetId: string;
  version: number;
  transformVersion: number;
  confirmed: boolean;
  confirmedAt: Date | null;
  anchorType: string;
  anchorPoint: unknown;
  unitCorrection: string;
  scale: number;
  headingDegrees: number;
  frontAxis: string;
  elevationOffset: number;
  eastOffset: number;
  northOffset: number;
  asset?: ModelAssetRow | null;
};

export function toModelPlacementDto(row: PlacementRow): ModelPlacementDto {
  return {
    id: row.id,
    propertyId: row.propertyId,
    assetId: row.assetId,
    version: row.version,
    transformVersion: row.transformVersion,
    confirmed: row.confirmed,
    confirmedAt: row.confirmedAt?.toISOString() ?? null,
    anchorType: row.anchorType,
    anchorPoint: (row.anchorPoint as [number, number, number]) ?? [0, 0, 0],
    unitCorrection: row.unitCorrection,
    scale: row.scale,
    headingDegrees: row.headingDegrees,
    frontAxis: row.frontAxis,
    elevationOffset: row.elevationOffset,
    eastOffset: row.eastOffset,
    northOffset: row.northOffset,
    asset: row.asset ? toModelAssetDto(row.asset) : null,
  };
}

const placementInclude = { asset: true } as const;

/* ------------------------------------------------------------------ */
/* Location                                                           */
/* ------------------------------------------------------------------ */

/**
 * Set the property's coordinates and confirmation flag.
 * Moving the pin invalidates any confirmed 3D placement.
 */
export async function updatePropertyLocation(
  user: AuthUser,
  slug: string,
  input: LocationUpdateInput,
) {
  const existing = await prisma.property.findUnique({
    where: { slug },
    select: {
      id: true,
      latitude: true,
      longitude: true,
      boundary: true,
      status: true,
      createdById: true,
      agent: { select: { userId: true } },
    },
  });
  if (!existing) throw notFound();
  if (!canManageProperty(user, existing)) {
    throw forbidden("شما اجازه ویرایش موقعیت این آگهی را ندارید.");
  }

  // A supplied ring owns the pin: use its centroid so the stored marker
  // and highlight can never drift apart.
  const pin = input.boundary
    ? boundaryPin(input.boundary, input.latitude, input.longitude)
    : { latitude: input.latitude, longitude: input.longitude };

  const coordsMoved =
    !sameCoordinate(pin.latitude, existing.latitude) ||
    !sameCoordinate(pin.longitude, existing.longitude);

  // Same invariant as the property PATCH: a moved pin without a fresh
  // ring invalidates the old highlight rather than leaving it detached.
  const nextBoundary =
    input.boundary === undefined
      ? coordsMoved
        ? Prisma.DbNull
        : undefined
      : input.boundary === null
        ? Prisma.DbNull
        : input.boundary;

  const nextLocationConfirmed =
    pin.latitude !== null &&
    pin.longitude !== null &&
    input.locationConfirmed;

  // A published/pending row must keep a confirmed location; otherwise
  // it would stay listed with a marker the uploader never approved.
  if (
    (existing.status === "PUBLISHED" || existing.status === "PENDING") &&
    !nextLocationConfirmed
  ) {
    throw validationError(
      "برای تغییر موقعیت آگهی در صف انتشار، ابتدا موقعیت جدید را تأیید کنید.",
      [{ path: "locationConfirmed", message: "موقعیت تأیید نشده است." }],
    );
  }

  const property = await prisma.property.update({
    where: { id: existing.id },
    data: {
      latitude: pin.latitude,
      longitude: pin.longitude,
      boundary: nextBoundary,
      locationConfirmed: nextLocationConfirmed,
      ...(coordsMoved ? { placementConfirmed: false } : {}),
      updatedById: user.id,
    },
    select: { id: true, latitude: true, longitude: true, boundary: true, locationConfirmed: true, placementConfirmed: true },
  });

  if (coordsMoved) {
    await prisma.modelPlacement
      .updateMany({
        where: { propertyId: existing.id, confirmed: true },
        data: { confirmed: false, confirmedAt: null },
      })
      .catch(() => undefined);
  }

  logger.info("Property location updated", {
    propertyId: existing.id,
    userId: user.id,
    confirmed: property.locationConfirmed,
  });

  return property;
}

/* ------------------------------------------------------------------ */
/* Placement                                                          */
/* ------------------------------------------------------------------ */

async function findManageableProperty(user: AuthUser, slug: string) {
  const property = await prisma.property.findUnique({
    where: { slug },
    select: {
      id: true,
      latitude: true,
      longitude: true,
      locationConfirmed: true,
      placementConfirmed: true,
      modelAssetId: true,
      createdById: true,
      agent: { select: { userId: true } },
    },
  });
  if (!property) throw notFound();
  if (!canManageProperty(user, property)) {
    throw forbidden("شما اجازه ویرایش این آگهی را ندارید.");
  }
  return property;
}

/**
 * `anchorPoint` survives a JSONB round-trip through Postgres, which
 * reorders object keys — so compare it as the triple it is, never by
 * object identity or serialised key order.
 */
function isSameAnchorPoint(
  row: unknown,
  next: [number, number, number],
): boolean {
  if (!Array.isArray(row) || row.length !== next.length) return false;
  const point = row as unknown[];
  return point.every((value, index) => value === next[index]);
}

/**
 * Create or update the placement for a property.
 *
 * The chosen asset must exist, be `ready` and belong to the caller,
 * and `version` must match the row the client read (409 otherwise).
 * Saving a *changed* file or transform invalidates a prior
 * confirmation — the user must re-confirm the new transform. A save
 * that changes nothing is idempotent and keeps the confirmation: a
 * retried or double-clicked submit must not strand a published
 * listing without its model while its own re-confirm is still in
 * flight.
 */
export async function upsertPlacement(
  user: AuthUser,
  slug: string,
  input: PlacementInput,
) {
  const property = await findManageableProperty(user, slug);

  const asset = await prisma.modelAsset.findUnique({
    where: { id: input.assetId },
  });
  if (!asset) throw notFound("مدل سه‌بعدی پیدا نشد.");
  if (asset.ownerId !== user.id && !isAdmin(user)) {
    throw forbidden("شما اجازه استفاده از این مدل را ندارید.");
  }
  if (asset.status !== "ready") {
    throw validationError("این مدل هنوز آماده نیست؛ ابتدا بارگذاری را کامل کنید.");
  }

  const normalised = normalisePlacement(input);
  const current = await prisma.modelPlacement.findUnique({
    where: { propertyId: property.id },
  });

  if (current && current.version !== input.version) {
    throw conflict(
      "این مکان‌یابی همزمان ویرایش شده است؛ صفحه را تازه‌سازی کنید و دوباره امتحان کنید.",
    );
  }

  // File, transform version and every transform field must match for
  // the save to count as "nothing changed" — mirroring `coordsMoved`
  // in `updatePropertyLocation`: only a real change revokes trust.
  const unchanged =
    current !== null &&
    current.assetId === asset.id &&
    current.transformVersion === PLACE_TRANSFORM_VERSION &&
    current.anchorType === normalised.anchorType &&
    isSameAnchorPoint(current.anchorPoint, normalised.anchorPoint) &&
    current.unitCorrection === normalised.unitCorrection &&
    current.scale === normalised.scale &&
    current.headingDegrees === normalised.headingDegrees &&
    current.frontAxis === normalised.frontAxis &&
    current.elevationOffset === normalised.elevationOffset &&
    current.eastOffset === normalised.eastOffset &&
    current.northOffset === normalised.northOffset;

  const shared = {
    assetId: asset.id,
    ...normalised,
    transformVersion: PLACE_TRANSFORM_VERSION,
    ...(unchanged ? {} : { confirmed: false, confirmedAt: null }),
  };

  const row = current
    ? await prisma.modelPlacement.update({
        where: { id: current.id },
        data: { ...shared, version: { increment: 1 } },
        include: placementInclude,
      })
    : await prisma.modelPlacement.create({
        data: { propertyId: property.id, ...shared, version: 1 },
        include: placementInclude,
      });

  // Link the file to the property; drop a stale confirmation only when
  // this save actually moved something.
  await prisma.property.update({
    where: { id: property.id },
    data: {
      modelAssetId: asset.id,
      ...(unchanged ? {} : { placementConfirmed: false }),
      updatedById: user.id,
    },
  });

  logger.info("Placement saved", {
    propertyId: property.id,
    assetId: asset.id,
    version: row.version,
  });

  return toModelPlacementDto(row);
}

/**
 * Confirm the current placement: the file is `ready`, the location
 * is confirmed and a placement exists. Only then does the listing
 * count as 3D-ready.
 */
export async function confirmPlacement(user: AuthUser, slug: string) {
  const property = await findManageableProperty(user, slug);

  if (property.latitude === null || property.longitude === null) {
    throw validationError("ابتدا موقعیت ملک را روی نقشه تعیین کنید.");
  }
  if (!property.locationConfirmed) {
    throw validationError("ابتدا موقعیت ملک را روی نقشه تأیید کنید.");
  }

  const current = await prisma.modelPlacement.findUnique({
    where: { propertyId: property.id },
    include: placementInclude,
  });
  if (!current) {
    throw validationError("ابتدا مدل سه‌بعدی را روی نقشه تنظیم کنید.");
  }
  if (!current.asset || current.asset.status !== "ready") {
    throw validationError("فایل مدل هنوز آماده نیست.");
  }

  const row = await prisma.modelPlacement.update({
    where: { id: current.id },
    data: { confirmed: true, confirmedAt: new Date() },
    include: placementInclude,
  });

  await prisma.property.update({
    where: { id: property.id },
    data: { placementConfirmed: true, updatedById: user.id },
  });

  logger.info("Placement confirmed", { propertyId: property.id });

  return toModelPlacementDto(row);
}

/**
 * Everything the visitor-facing map needs for one property:
 * coordinates, confirmation flags and the full placement + file.
 * Returns null when the property has no placement yet.
 */
export async function getPropertyModel(slug: string) {
  const property = await prisma.property.findUnique({
    where: { slug },
    select: {
      latitude: true,
      longitude: true,
      locationConfirmed: true,
      placementConfirmed: true,
      placement: { include: placementInclude },
    },
  });
  if (!property) throw notFound();

  return {
    latitude: property.latitude,
    longitude: property.longitude,
    locationConfirmed: property.locationConfirmed,
    placementConfirmed: property.placementConfirmed,
    // Only expose a confirmed placement to visitors — an unconfirmed
    // transform is still being edited.
    placement:
      property.placementConfirmed && property.placement
        ? toModelPlacementDto(property.placement)
        : null,
  };
}
