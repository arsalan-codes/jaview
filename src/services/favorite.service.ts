import { conflict, notFound } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { toPropertyCard } from "@/lib/dto";
import { AuthUser } from "@/lib/rbac";

/**
 * Favorites domain service.
 */

export async function listFavorites(user: AuthUser) {
  const rows = await prisma.property.findMany({
    where: {
      favorites: { some: { userId: user.id } },
      status: "PUBLISHED",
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
      favorites: { select: { userId: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return rows.map(toPropertyCard);
}

export async function addFavorite(user: AuthUser, propertyId: string) {
  const property = await prisma.property.findUnique({
    where: { id: propertyId },
    select: { id: true, status: true },
  });
  if (!property) throw notFound();
  if (property.status !== "PUBLISHED") {
    throw conflict("این آگهی در حال حاضر قابل ذخیره نیست.");
  }

  const existing = await prisma.favorite.findUnique({
    where: { userId_propertyId: { userId: user.id, propertyId } },
    select: { id: true },
  });
  if (existing) {
    throw conflict("این آگهی از قبل در علاقه‌مندی‌های شماست.");
  }

  await prisma.favorite.create({
    data: { userId: user.id, propertyId },
  });

  logger.info("Property favorited", { userId: user.id, propertyId });
  return { success: true };
}

export async function removeFavorite(
  user: AuthUser,
  propertyId: string,
) {
  const favorite = await prisma.favorite.findUnique({
    where: { userId_propertyId: { userId: user.id, propertyId } },
    select: { id: true, userId: true },
  });
  if (!favorite || favorite.userId !== user.id) {
    throw notFound("این آگهی در علاقه‌مندی‌های شما نیست.");
  }

  await prisma.favorite.delete({ where: { id: favorite.id } });
  logger.info("Property removed from favorites", {
    userId: user.id,
    propertyId,
  });
  return { success: true };
}

export async function isFavorite(
  user: AuthUser | null,
  propertyId: string,
) {
  if (!user) return false;
  const favorite = await prisma.favorite.findUnique({
    where: { userId_propertyId: { userId: user.id, propertyId } },
    select: { id: true },
  });
  return Boolean(favorite);
}
