import { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import type { SearchInput } from "@/validations/property";

export type MapMarkerRow = {
  id: string;
  slug: string;
  title: string;
  transactionType: string;
  propertyType: string;
  price: string;
  rent: string | null;
  deposit: string | null;
  area: number;
  bedrooms: number;
  bathrooms: number;
  parking: number;
  city: string | null;
  district: string | null;
  latitude: number | null;
  longitude: number | null;
  image: string | null;
};

/** Marker payload for the satellite map (same filters as search). */
export async function listMapMarkers(
  input: SearchInput,
  limit = 100,
): Promise<MapMarkerRow[]> {
  const where: Prisma.PropertyWhereInput = {
    status: "PUBLISHED",
    latitude: { not: null },
    longitude: { not: null },
  };

  if (input.q && input.q.trim()) {
    const q = input.q.trim();
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { address: { contains: q, mode: "insensitive" } },
      { city: { name: { contains: q, mode: "insensitive" } } },
    ];
  }
  if (input.transaction) where.transactionType = input.transaction;
  if (input.type) where.propertyType = input.type;
  if (input.province) where.province = { slug: input.province };
  if (input.city) where.city = { slug: input.city };
  if (input.district) where.district = { slug: input.district };
  if (input.minPrice !== undefined) where.price = { gte: input.minPrice };
  if (input.maxPrice !== undefined && input.maxPrice > 0) {
    where.price = { ...(where.price as object), lte: input.maxPrice };
  }
  if (input.minArea !== undefined) where.area = { gte: input.minArea };
  if (input.maxArea !== undefined && input.maxArea > 0) {
    where.area = { ...(where.area as object), lte: input.maxArea };
  }
  if (input.hasElevator !== undefined) where.hasElevator = input.hasElevator;
  if (input.hasStorage !== undefined) where.hasStorage = input.hasStorage;
  if (input.hasBalcony !== undefined) where.hasBalcony = input.hasBalcony;
  if (input.hasPool !== undefined) where.hasPool = input.hasPool;
  if (input.isFurnished !== undefined) where.isFurnished = input.isFurnished;

  const rows = await prisma.property.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      slug: true,
      title: true,
      transactionType: true,
      propertyType: true,
      price: true,
      rent: true,
      deposit: true,
      area: true,
      bedrooms: true,
      bathrooms: true,
      parking: true,
      city: { select: { name: true } },
      district: { select: { name: true } },
      latitude: true,
      longitude: true,
      images: {
        where: { isPrimary: true },
        select: { url: true },
        take: 1,
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    transactionType: row.transactionType,
    propertyType: row.propertyType,
    price: row.price.toString(),
    rent: row.rent?.toString() ?? null,
    deposit: row.deposit?.toString() ?? null,
    area: row.area,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    parking: row.parking,
    city: row.city?.name ?? null,
    district: row.district?.name ?? null,
    latitude: row.latitude,
    longitude: row.longitude,
    image: row.images[0]?.url ?? null,
  }));
}
