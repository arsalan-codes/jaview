import { forbidden, notFound, validationError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { canManageProperty, canCreateProperty } from "@/lib/rbac";
import { buildSlug } from "@/lib/slug";
import { prisma } from "@/lib/prisma";
import { toPropertyCard, toPropertyDetail } from "@/lib/dto";
import { boundaryPin, parseBoundary, sameCoordinate } from "@/lib/geo/boundary";
import { AuthUser } from "@/lib/rbac";

import {
  findAgentProperties,
  findPropertyBySlug,
  findFeaturedProperties,
  findLatestProperties,
  findSimilarProperties,
  searchProperties,
  recordView,
} from "@/repositories/property.repo";
import { resolveLocation } from "@/repositories/region.repo";

import type {
  CreatePropertyInput,
  SearchInput,
  UpdatePropertyInput,
} from "@/validations/property";
import { PropertyStatus } from "@/generated/prisma/enums";
import { Prisma } from "@/generated/prisma/client";

/**
 * Property domain service — business rules live here,
 * repositories only touch Prisma.
 */

/**
 * Public search: resolves slugs → ids, delegates to the
 * repository and maps rows to DTOs.
 */
export async function searchPublicProperties(input: SearchInput) {
  const result = await searchProperties(input);
  return {
    items: result.items.map(toPropertyCard),
    total: result.total,
    page: result.page,
    limit: result.limit,
    totalPages: result.totalPages,
  };
}

export async function getFeaturedProperties(limit = 8) {
  const rows = await findFeaturedProperties(limit);
  return rows.map(toPropertyCard);
}

export async function getLatestProperties(limit = 12) {
  const rows = await findLatestProperties(limit);
  return rows.map(toPropertyCard);
}

/** Similar listings for a detail page (§4.4) — excludes the listing itself. */
export async function getSimilarProperties(
  input: {
    id: string;
    citySlug: string | null;
    propertyType: Parameters<typeof findSimilarProperties>[0]["propertyType"];
    price: string;
    rent: string | null;
  },
  limit = 6,
) {
  const rows = await findSimilarProperties(input, limit);
  return rows.map(toPropertyCard);
}

export async function getPropertiesByAgent(agentId: string) {
  const rows = await findAgentProperties(agentId, 12);
  return rows.map(toPropertyCard);
}

export async function getPropertyDetail(slug: string) {
  const row = await findPropertyBySlug(slug);
  if (!row || row.status !== "PUBLISHED") {
    throw notFound();
  }

  const listingCount = await prisma.property.count({
    where: { agentId: row.agentId ?? "" },
  });

  return toPropertyDetail(row, listingCount);
}

/** Server-side view tracking for detail pages. */
export async function trackPropertyView(
  slug: string,
  meta?: { viewerId?: string | null; viewerIp?: string | null; userAgent?: string | null },
) {
  const row = await findPropertyBySlug(slug);
  if (!row) return;
  await recordView(row.id, meta);
}

// ---------------------------------------------------------------------------
// Management (owner / agent / admin)
// ---------------------------------------------------------------------------

/** Location ids must exist AND nest the way the client submitted them. */
async function assertLocationLinks(input: {
  provinceId: string;
  cityId: string;
  districtId?: string | null;
  neighborhoodId?: string | null;
}): Promise<void> {
  const city = await prisma.city.findUnique({
    where: { id: input.cityId },
    select: { id: true, provinceId: true },
  });
  if (!city || city.provinceId !== input.provinceId) {
    throw validationError("شهر انتخاب‌شده با استان هم‌خوان نیست؛ دوباره انتخاب کنید.");
  }
  if (input.districtId) {
    const district = await prisma.district.findUnique({
      where: { id: input.districtId },
      select: { id: true, cityId: true },
    });
    if (!district || district.cityId !== input.cityId) {
      throw validationError("محلهٔ انتخاب‌شده با شهر هم‌خوان نیست؛ دوباره انتخاب کنید.");
    }
    if (input.neighborhoodId) {
      const neighborhood = await prisma.neighborhood.findUnique({
        where: { id: input.neighborhoodId },
        select: { id: true, districtId: true },
      });
      if (!neighborhood || neighborhood.districtId !== input.districtId) {
        throw validationError("محدودهٔ انتخاب‌شده با محله هم‌خوان نیست؛ دوباره انتخاب کنید.");
      }
    }
  } else if (input.neighborhoodId) {
    throw validationError("انتخاب محدوده بدون محله معتبر نیست.");
  }
}

/** Referenced amenities must exist — a stale id used to become a 500. */
async function assertAmenitiesExist(amenityIds: string[]): Promise<void> {
  if (amenityIds.length === 0) return;
  const found = await prisma.amenity.count({ where: { id: { in: amenityIds } } });
  if (found !== amenityIds.length) {
    throw validationError("یکی از امکانات انتخاب‌شده معتبر نیست؛ دوباره انتخاب کنید.");
  }
}

export async function createProperty(
  user: AuthUser,
  input: CreatePropertyInput,
) {
  if (!canCreateProperty(user)) {
    throw forbidden("برای ثبت آگهی ابتدا باید وارد حساب خود شوید.");
  }

  // The schema guarantees *shape*, not existence — a stale access (edited
  // away after loading the form) or a hand-crafted request would surface
  // as a raw Prisma FK 500. Name the bad link with a proper 400 instead.
  await assertLocationLinks(input);
  await assertAmenitiesExist(input.amenityIds);

  const images = input.images;
  const primaryIndex = images.findIndex((image) => image.isPrimary);
  // A footprint defines its own pin: the area-weighted centroid. This
  // also supplies coordinates when a client sends a ring without a
  // point, so the row can never hold a boundary with a null pin.
  const pin = boundaryPin(
    input.boundary,
    input.latitude ?? null,
    input.longitude ?? null,
  );

  const property = await prisma.property.create({
    data: {
      slug: buildSlug(input.title),
      title: input.title,
      description: input.description || "",
      transactionType: input.transactionType,
      propertyType: input.propertyType,
      status: input.submitAs === "DRAFT" ? "DRAFT" : "PENDING",
      price: String(input.price ?? 0),
      rent: input.rent ? String(input.rent) : null,
      deposit: input.deposit ? String(input.deposit) : null,
      area: input.area,
      bedrooms: input.bedrooms,
      bathrooms: input.bathrooms,
      parking: input.parking,
      floor: input.floor ?? null,
      totalFloors: input.totalFloors ?? null,
      yearBuilt: input.yearBuilt ?? null,
      hasElevator: input.hasElevator,
      hasStorage: input.hasStorage,
      hasBalcony: input.hasBalcony,
      hasPool: input.hasPool,
      isFurnished: input.isFurnished,
      provinceId: input.provinceId,
      cityId: input.cityId,
      districtId: input.districtId || null,
      neighborhoodId: input.neighborhoodId || null,
      address: input.address || null,
      latitude: pin.latitude,
      longitude: pin.longitude,
      boundary: input.boundary ?? Prisma.DbNull,
      locationConfirmed: input.locationConfirmed ?? false,
      createdById: user.id,
      updatedById: user.id,
      agentId: user.agentProfileId,
      images: {
        create: images.map((image, index) => ({
          url: image.url,
          key: image.key ?? null,
          alt: image.alt ?? null,
          sortOrder: index,
          isPrimary: index === (primaryIndex === -1 ? 0 : primaryIndex),
        })),
      },
      amenities: {
        create: input.amenityIds.map((amenityId, index) => ({
          amenityId,
          sortOrder: index,
        })),
      },
    },
  });

  logger.info("Property created", {
    propertyId: property.id,
    userId: user.id,
    status: property.status,
  });

  return property;
}

export async function updateProperty(
  user: AuthUser,
  slug: string,
  input: UpdatePropertyInput,
) {
  const existing = await findPropertyBySlug(slug);
  if (!existing) throw notFound();
  if (!canManageProperty(user, existing)) {
    throw forbidden("شما اجازه ویرایش این آگهی را ندارید.");
  }

  // Same link-existence guard as create — a swapped hierarchy must be a
  // readable 400, not a raw Prisma FK 500 (see createProperty).
  await assertLocationLinks({
    provinceId: input.provinceId ?? existing.provinceId,
    cityId: input.cityId ?? existing.cityId,
    districtId:
      input.districtId !== undefined ? input.districtId : existing.districtId,
    neighborhoodId:
      input.neighborhoodId !== undefined
        ? input.neighborhoodId
        : existing.neighborhoodId,
  });
  if (input.amenityIds) await assertAmenitiesExist(input.amenityIds);

  // Work out the resulting location so confirmation stays coherent
  // with the coordinates that actually land in the row. PATCH is a
  // partial update: an omitted coordinate keeps the stored one (it must
  // not silently wipe the pin), while an explicit `null` clears it.
  let nextLatitude =
    input.latitude !== undefined ? input.latitude : existing.latitude;
  let nextLongitude =
    input.longitude !== undefined ? input.longitude : existing.longitude;

  // A supplied ring owns the pin: the marker is by definition the
  // ring's centroid, and a client cannot store the two detached.
  if (input.boundary) {
    const pin = boundaryPin(input.boundary, nextLatitude, nextLongitude);
    nextLatitude = pin.latitude;
    nextLongitude = pin.longitude;
  }

  const coordsMoved =
    !sameCoordinate(nextLatitude, existing.latitude) ||
    !sameCoordinate(nextLongitude, existing.longitude);
  const hasCoordinates = nextLatitude !== null && nextLongitude !== null;
  const nextLocationConfirmed = hasCoordinates
    ? (input.locationConfirmed ?? (coordsMoved ? false : existing.locationConfirmed))
    : false;

  // A moved pin without a new ring means the old highlight no longer
  // describes this property — drop it instead of leaving it detached.
  const nextBoundary =
    input.boundary === undefined
      ? coordsMoved
        ? Prisma.DbNull
        : undefined
      : input.boundary === null
        ? Prisma.DbNull
        : input.boundary;

  // Honouring the review step's choice keeps the edit page's promise:
  // saving normally puts the listing back in the moderation queue, and
  // «پیش‌نویس» takes it off the public site. A listed row must never be
  // left published/pending with an unconfirmed location.
  const draftRequested = input.submitAs === "DRAFT";
  const submitRequested = input.submitAs === "PENDING";
  let nextStatus = existing.status;
  if (draftRequested) {
    if (existing.status === "PUBLISHED" || existing.status === "PENDING") {
      nextStatus = "DRAFT";
    }
  } else if (submitRequested) {
    if (
      existing.status === "DRAFT" ||
      existing.status === "REJECTED" ||
      existing.status === "PUBLISHED"
    ) {
      nextStatus = "PENDING";
    }
  }
  if (
    (nextStatus === "PENDING" || nextStatus === "PUBLISHED") &&
    !nextLocationConfirmed
  ) {
    throw validationError(
      "برای نگه‌داشتن آگهی در صف انتشار، موقعیت ملک را دوباره تأیید کنید یا آگهی را به‌عنوان پیش‌نویس ذخیره کنید.",
      [{ path: "locationConfirmed", message: "موقعیت تأیید نشده است." }],
    );
  }

  const property = await prisma.property.update({
    where: { id: existing.id },
    data: {
      status: nextStatus !== existing.status ? nextStatus : undefined,
      title: input.title,
      description: input.description,
      transactionType: input.transactionType,
      propertyType: input.propertyType,
      price: input.price !== undefined ? String(input.price) : undefined,
      rent: input.rent !== undefined ? String(input.rent) : undefined,
      deposit:
        input.deposit !== undefined ? String(input.deposit) : undefined,
      area: input.area,
      bedrooms: input.bedrooms,
      bathrooms: input.bathrooms,
      parking: input.parking,
      floor: input.floor ?? null,
      totalFloors: input.totalFloors ?? null,
      yearBuilt: input.yearBuilt ?? null,
      hasElevator: input.hasElevator,
      hasStorage: input.hasStorage,
      hasBalcony: input.hasBalcony,
      hasPool: input.hasPool,
      isFurnished: input.isFurnished,
      provinceId: input.provinceId,
      cityId: input.cityId,
      districtId: input.districtId || null,
      neighborhoodId: input.neighborhoodId || null,
      address: input.address || null,
      latitude: nextLatitude,
      longitude: nextLongitude,
      boundary: nextBoundary,
      locationConfirmed: nextLocationConfirmed,
      // Moving the pin invalidates any confirmed 3D placement —
      // it was approved for the old position.
      ...(coordsMoved ? { placementConfirmed: false } : {}),
      updatedById: user.id,
      images: input.images
        ? {
            deleteMany: {},
            create: (() => {
              const images = input.images!;
              const primaryIndex = images.findIndex((i) => i.isPrimary);
              return images.map((image, index) => ({
                url: image.url,
                key: image.key ?? null,
                alt: image.alt ?? null,
                sortOrder: index,
                isPrimary: index === (primaryIndex === -1 ? 0 : primaryIndex),
              }));
            })(),
          }
        : undefined,
      amenities: input.amenityIds
        ? {
            deleteMany: {},
            create: input.amenityIds.map((amenityId, index) => ({
              amenityId,
              sortOrder: index,
            })),
          }
        : undefined,
    },
  });

  // Moving the pin also un-confirms the placement row itself.
  if (coordsMoved) {
    await prisma.modelPlacement
      .updateMany({
        where: { propertyId: existing.id, confirmed: true },
        data: { confirmed: false, confirmedAt: null },
      })
      .catch(() => undefined);
  }

  logger.info("Property updated", { propertyId: property.id });
  return property;
}

export async function deleteProperty(user: AuthUser, slug: string) {
  const existing = await findPropertyBySlug(slug);
  if (!existing) throw notFound();
  if (!canManageProperty(user, existing)) {
    throw forbidden("شما اجازه حذف این آگهی را ندارید.");
  }

  await prisma.property.delete({ where: { id: existing.id } });
  logger.info("Property deleted", { propertyId: existing.id });
}

/** Owner/agent may toggle DRAFT ↔ PENDING and mark SOLD/RENTED/ARCHIVED. */
export async function setPropertyStatus(
  user: AuthUser,
  slug: string,
  status: PropertyStatus,
  rejectReason?: string,
) {
  const existing = await findPropertyBySlug(slug);
  if (!existing) throw notFound();

  const isAdmin = user.role === "ADMIN";
  const isOwner = canManageProperty(user, existing);

  if (!isOwner && !isAdmin) {
    throw forbidden("شما اجازه تغییر وضعیت این آگهی را ندارید.");
  }

  // Only admins may approve/reject other people's listings.
  if (
    (status === "PUBLISHED" || status === "REJECTED") &&
    !isAdmin &&
    existing.createdById !== user.id
  ) {
    throw forbidden("فقط مدیر می‌تواند آگهی را تأیید یا رد کند.");
  }

  // Publishing requires a confirmed location (spec: publishing is
  // blocked while the location is unconfirmed). Drafts are exempt —
  // they are private and never shown to visitors.
  if (
    (status === "PENDING" || status === "PUBLISHED") &&
    !existing.locationConfirmed
  ) {
    throw validationError(
      "برای انتشار آگهی، ابتدا موقعیت ملک را روی نقشه تأیید کنید.",
      [{ path: "locationConfirmed", message: "موقعیت تأیید نشده است." }],
    );
  }

  const property = await prisma.property.update({
    where: { id: existing.id },
    data: {
      status,
      ...(status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
      ...(rejectReason ? { description: existing.description } : {}),
    },
  });

  if (rejectReason) {
    await prisma.propertyFeature.create({
      data: {
        propertyId: existing.id,
        key: "rejectReason",
        value: rejectReason,
      },
    });
  }

  logger.info("Property status changed", {
    propertyId: existing.id,
    status,
    by: user.id,
  });

  return property;
}

/** Extend expiry by 90 days (owner/agent action). */
export async function extendProperty(user: AuthUser, slug: string) {
  const existing = await findPropertyBySlug(slug);
  if (!existing) throw notFound();
  if (!canManageProperty(user, existing)) {
    throw forbidden("شما اجازه تمدید این آگهی را ندارید.");
  }

  const newExpiry = new Date(Date.now() + 90 * 86400000);
  const property = await prisma.property.update({
    where: { id: existing.id },
    data: { expiresAt: newExpiry, updatedAt: new Date() },
  });

  logger.info("Property extended", { propertyId: existing.id });
  return property;
}

export async function listUserProperties(user: AuthUser) {
  const rows = await prisma.property.findMany({
    where: {
      OR: [{ createdById: user.id }, { agentId: user.agentProfileId ?? "" }],
    },
    include: {
      images: {
        where: { isPrimary: true },
        select: { url: true, alt: true },
        take: 1,
      },
      city: { select: { name: true, slug: true } },
      district: { select: { name: true, slug: true } },
      agent: {
        select: {
          officeName: true,
          user: { select: { name: true, avatarUrl: true, email: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return rows.map(toPropertyCard);
}

export async function getUserPropertyDetail(user: AuthUser, slug: string) {
  const row = await findPropertyBySlug(slug);
  if (!row) throw notFound();
  if (!canManageProperty(user, row)) {
    throw forbidden("شما به این آگهی دسترسی ندارید.");
  }
  return toPropertyDetail(row, 0);
}

/** Property data shaped for the multi-step edit form. */
export async function getPropertyForEdit(
  user: AuthUser,
  slug: string,
) {
  const row = await findPropertyBySlug(slug);
  if (!row) throw notFound();
  if (!canManageProperty(user, row)) {
    throw forbidden("شما به این آگهی دسترسی ندارید.");
  }

  return {
    slug: row.slug,
    title: row.title,
    description: row.description ?? "",
    transactionType: row.transactionType,
    propertyType: row.propertyType,
    provinceId: row.provinceId,
    cityId: row.cityId,
    districtId: row.districtId ?? undefined,
    neighborhoodId: row.neighborhoodId ?? undefined,
    address: row.address ?? "",
    latitude: row.latitude,
    longitude: row.longitude,
    boundary: parseBoundary(row.boundary),
    locationConfirmed: row.locationConfirmed,
    area: row.area,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    parking: row.parking,
    floor: row.floor ?? null,
    totalFloors: row.totalFloors ?? null,
    yearBuilt: row.yearBuilt ?? null,
    price: row.price ? Number(row.price) : undefined,
    deposit: row.deposit ? Number(row.deposit) : undefined,
    rent: row.rent ? Number(row.rent) : undefined,
    hasElevator: row.hasElevator,
    hasStorage: row.hasStorage,
    hasBalcony: row.hasBalcony,
    hasPool: row.hasPool,
    isFurnished: row.isFurnished,
    amenityIds: row.amenities.map(({ amenityId }) => amenityId),
    images: row.images.map((image) => ({
      url: image.url,
      key: undefined,
      alt: image.alt ?? "",
      isPrimary: image.isPrimary,
    })),
    submitAs: "PENDING" as const,
  };
}

/** Resolve locations for forms (admin + property form). */
export async function resolveSearchLocation(input: SearchInput) {
  return resolveLocation({
    province: input.province,
    city: input.city,
    district: input.district,
    neighborhood: input.neighborhood,
  });
}
