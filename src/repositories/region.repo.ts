import { z } from "zod";

import { prisma } from "@/lib/prisma";

/**
 * Repository layer — raw Prisma queries, no business rules.
 */

export async function findAllProvinces() {
  return prisma.province.findMany({
    where: { cities: { some: {} } },
    select: {
      id: true,
      name: true,
      slug: true,
      isPopular: true,
      _count: { select: { cities: true } },
    },
    orderBy: [{ isPopular: "desc" }, { name: "asc" }],
  });
}

export async function findPopularCities(limit = 12) {
  return prisma.city.findMany({
    where: { isPopular: true },
    select: {
      id: true,
      name: true,
      slug: true,
      imageUrl: true,
      provinceId: true,
      province: { select: { name: true, slug: true } },
      _count: { select: { properties: { where: { status: "PUBLISHED" } } } },
    },
    orderBy: [{ isPopular: "desc" }, { name: "asc" }],
    take: limit,
  });
}

export async function findCitiesByProvince(provinceSlug: string) {
  return prisma.city.findMany({
    where: { province: { slug: provinceSlug } },
    select: {
      id: true,
      name: true,
      slug: true,
      provinceId: true,
      _count: { select: { properties: { where: { status: "PUBLISHED" } } } },
    },
    orderBy: { name: "asc" },
  });
}

export async function findDistrictsByCity(citySlug: string) {
  return prisma.district.findMany({
    where: { city: { slug: citySlug } },
    select: {
      id: true,
      name: true,
      slug: true,
      _count: { select: { properties: { where: { status: "PUBLISHED" } } } },
    },
    orderBy: { name: "asc" },
  });
}

export async function findNeighborhoodsByDistrict(districtSlug: string) {
  return prisma.neighborhood.findMany({
    where: { district: { slug: districtSlug } },
    select: { id: true, name: true, slug: true },
    orderBy: { name: "asc" },
  });
}

/** Resolve a slug chain to ids for filtering. */
export async function resolveLocation(input: {
  province?: string | null;
  city?: string | null;
  district?: string | null;
  neighborhood?: string | null;
}) {
  let provinceId: string | null = null;
  let cityId: string | null = null;
  let districtId: string | null = null;
  let neighborhoodId: string | null = null;

  if (input.province) {
    const province = await prisma.province.findUnique({
      where: { slug: input.province },
      select: { id: true },
    });
    provinceId = province?.id ?? null;
  }
  if (input.city) {
    const city = await prisma.city.findFirst({
      where: { slug: input.city, ...(provinceId ? { provinceId } : {}) },
      select: { id: true },
    });
    cityId = city?.id ?? null;
  }
  if (input.district) {
    const district = await prisma.district.findFirst({
      where: { slug: input.district, ...(cityId ? { cityId } : {}) },
      select: { id: true },
    });
    districtId = district?.id ?? null;
  }
  if (input.neighborhood) {
    const neighborhood = await prisma.neighborhood.findFirst({
      where: {
        slug: input.neighborhood,
        ...(districtId ? { districtId } : {}),
      },
      select: { id: true },
    });
    neighborhoodId = neighborhood?.id ?? null;
  }

  return { provinceId, cityId, districtId, neighborhoodId };
}

export const locationQuerySchema = z.object({
  province: z.string().max(80).optional(),
  city: z.string().max(80).optional(),
  district: z.string().max(80).optional(),
  neighborhood: z.string().max(80).optional(),
});

/** Full nested region tree for the property form. */
export async function findFullRegionTree() {
  return prisma.province.findMany({
    select: {
      id: true,
      name: true,
      slug: true,
      cities: {
        select: {
          id: true,
          name: true,
          slug: true,
          districts: {
            select: {
              id: true,
              name: true,
              slug: true,
              neighborhoods: {
                select: { id: true, name: true, slug: true },
                orderBy: { name: "asc" },
              },
            },
            orderBy: { name: "asc" },
          },
        },
        orderBy: { name: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });
}
