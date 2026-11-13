import { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import type { SearchInput } from "@/validations/property";

/**
 * Property repository — Prisma queries for the property domain.
 *
 * Search is server-side with a composed where-clause (spec §7, §76)
 * so the same filters work for the public API and the UI.
 */

const publishedOnly = { status: "PUBLISHED" } as const;

const listInclude = {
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
      userId: true,
      user: { select: { name: true, avatarUrl: true, email: true } },
    },
  },
} satisfies Prisma.PropertyInclude;

export type PropertyListItem = Prisma.PropertyGetPayload<{
  include: typeof listInclude;
}>;

function buildWhere(input: SearchInput) {
  const where: Prisma.PropertyWhereInput = {
    ...publishedOnly,
  };

  if (input.q && input.q.trim()) {
    const q = input.q.trim();
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { address: { contains: q, mode: "insensitive" } },
      { city: { name: { contains: q, mode: "insensitive" } } },
      { district: { name: { contains: q, mode: "insensitive" } } },
      { neighborhood: { name: { contains: q, mode: "insensitive" } } },
    ];
  }

  if (input.transaction) where.transactionType = input.transaction;
  if (input.type) where.propertyType = input.type;

  if (input.province || input.city || input.district || input.neighborhood) {
    // Resolved by the service layer via resolveLocation().
    if (input.province) {
      where.province = { slug: input.province };
    }
    if (input.city) where.city = { slug: input.city };
    if (input.district) where.district = { slug: input.district };
    if (input.neighborhood) where.neighborhood = { slug: input.neighborhood };
  }

  if (input.minPrice !== undefined || input.maxPrice !== undefined) {
    where.price = {};
    if (input.minPrice !== undefined) where.price.gte = input.minPrice;
    if (input.maxPrice !== undefined && input.maxPrice > 0) {
      where.price.lte = input.maxPrice;
    }
  }

  if (input.minArea !== undefined || input.maxArea !== undefined) {
    where.area = {};
    if (input.minArea !== undefined) where.area.gte = input.minArea;
    if (input.maxArea !== undefined && input.maxArea > 0) {
      where.area.lte = input.maxArea;
    }
  }

  if (input.bedrooms !== undefined) where.bedrooms = { gte: input.bedrooms };
  if (input.parking !== undefined) where.parking = { gte: input.parking };

  if (input.hasElevator !== undefined) where.hasElevator = input.hasElevator;
  if (input.hasStorage !== undefined) where.hasStorage = input.hasStorage;
  if (input.hasBalcony !== undefined) where.hasBalcony = input.hasBalcony;
  if (input.hasPool !== undefined) where.hasPool = input.hasPool;
  if (input.isFurnished !== undefined) where.isFurnished = input.isFurnished;

  if (input.yearMin !== undefined || input.yearMax !== undefined) {
    where.yearBuilt = {};
    if (input.yearMin !== undefined) where.yearBuilt.gte = input.yearMin;
    if (input.yearMax !== undefined) where.yearBuilt.lte = input.yearMax;
  }

  if (input.featured !== undefined) where.featured = input.featured;

  return where;
}

const ORDER_BY: Record<SearchInput["sort"], Prisma.PropertyOrderByWithRelationInput> = {
  newest: { createdAt: "desc" },
  cheapest: { price: "asc" },
  mostExpensive: { price: "desc" },
  largestArea: { area: "desc" },
  smallestArea: { area: "asc" },
  mostViewed: { viewCount: "desc" },
};

export async function searchProperties(input: SearchInput) {
  const where = buildWhere(input);
  const [items, total] = await Promise.all([
    prisma.property.findMany({
      where,
      include: listInclude,
      orderBy: [ORDER_BY[input.sort], { id: "asc" }],
      skip: (input.page - 1) * input.limit,
      take: input.limit,
    }),
    prisma.property.count({ where }),
  ]);

  return {
    items,
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.ceil(total / input.limit),
  };
}

const detailInclude = {
  images: {
    select: { url: true, alt: true, sortOrder: true, isPrimary: true },
    orderBy: { sortOrder: "asc" },
  },
  amenities: {
    include: { amenity: { select: { name: true, slug: true, icon: true } } },
    orderBy: { sortOrder: "asc" },
  },
  features: true,
  city: {
    select: {
      name: true,
      slug: true,
      province: { select: { name: true, slug: true } },
    },
  },
  district: { select: { name: true, slug: true } },
  neighborhood: { select: { name: true, slug: true } },
  agent: {
    select: {
      id: true,
      userId: true,
      officeName: true,
      officeAddress: true,
      bio: true,
      rating: true,
      reviewCount: true,
      totalSales: true,
      isVerified: true,
      user: { select: { id: true, name: true, phone: true, avatarUrl: true, email: true } },
    },
  },
  createdBy: { select: { id: true, name: true } },
  favorites: { select: { id: true, userId: true } },
} satisfies Prisma.PropertyInclude;

export type PropertyDetailRow = Prisma.PropertyGetPayload<{
  include: typeof detailInclude;
}>;

export async function findPropertyBySlug(slug: string) {
  return prisma.property.findUnique({
    where: { slug },
    include: detailInclude,
  });
}

export async function findFeaturedProperties(limit = 8) {
  return prisma.property.findMany({
    where: { ...publishedOnly, featured: true },
    include: listInclude,
    orderBy: [{ viewCount: "desc" }, { createdAt: "desc" }],
    take: limit,
  });
}

export async function findLatestProperties(limit = 12) {
  return prisma.property.findMany({
    where: publishedOnly,
    include: listInclude,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

/**
 * Similar listings for a property page (brief §4.4): the listing itself
 * is never included, and candidates are ranked same city + same type
 * within a comparable price band first, then relaxed city/type passes
 * until the grid is full.
 */
export async function findSimilarProperties(
  input: {
    id: string;
    citySlug: string | null;
    propertyType: PropertyListItem["propertyType"];
    price: string;
    rent: string | null;
  },
  limit = 6,
): Promise<PropertyListItem[]> {
  const numericPrice = Number(input.price);
  const numericRent = input.rent ? Number(input.rent) : null;

  // ±50% for sale prices; ±100% for rents (rents vary much wider).
  const priceBand =
    numericPrice > 0
      ? {
          price: {
            gte: Math.round(numericPrice * 0.5),
            lte: Math.round(numericPrice * 1.5),
          },
        }
      : numericRent
        ? {
            rent: {
              gte: Math.round(numericRent * 0.5),
              lte: Math.round(numericRent * 2),
            },
          }
        : {};

  const base = { ...publishedOnly, id: { not: input.id } };
  const cityWhere = input.citySlug
    ? { city: { slug: input.citySlug } }
    : {};

  const tier1 = await prisma.property.findMany({
    where: {
      ...base,
      ...cityWhere,
      propertyType: input.propertyType,
      ...priceBand,
    },
    include: listInclude,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  if (tier1.length >= limit) return tier1;

  const seen = new Set(tier1.map((row) => row.id));
  const tier2 = (
    await prisma.property.findMany({
      where: { ...base, ...cityWhere, ...priceBand },
      include: listInclude,
      orderBy: { createdAt: "desc" },
      take: limit * 2,
    })
  )
    .filter((row) => !seen.has(row.id))
    .slice(0, limit - tier1.length);
  if (tier1.length + tier2.length >= limit) {
    return [...tier1, ...tier2];
  }

  const seen2 = new Set([...tier1, ...tier2].map((row) => row.id));
  const tier3 = (
    await prisma.property.findMany({
      where: base,
      include: listInclude,
      orderBy: { createdAt: "desc" },
      take: limit * 3,
    })
  )
    .filter((row) => !seen2.has(row.id))
    .slice(0, limit - tier1.length - tier2.length);

  return [...tier1, ...tier2, ...tier3];
}

export async function findAgentProperties(agentId: string, limit = 12) {
  return prisma.property.findMany({
    where: { ...publishedOnly, agentId },
    include: listInclude,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function countPublishedProperties() {
  return prisma.property.count({ where: publishedOnly });
}

/** Increment view count and (optionally) record a view row. */
export async function recordView(
  propertyId: string,
  meta?: { viewerId?: string | null; viewerIp?: string | null; userAgent?: string | null },
) {
  await prisma.$transaction([
    prisma.property.update({
      where: { id: propertyId },
      data: { viewCount: { increment: 1 } },
    }),
    prisma.propertyView.create({
      data: {
        propertyId,
        viewerId: meta?.viewerId ?? null,
        viewerIp: meta?.viewerIp ?? null,
        userAgent: meta?.userAgent ?? null,
      },
    }),
  ]);
}

export async function isFavorited(propertyId: string, userId: string) {
  const favorite = await prisma.favorite.findUnique({
    where: { userId_propertyId: { userId, propertyId } },
    select: { id: true },
  });
  return Boolean(favorite);
}
