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
    // Cities with more live listings first — most useful for the picker.
    orderBy: [{ properties: { _count: "desc" } }, { name: "asc" }],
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

/** A single city (+ province) for the city map header. */
export async function findCityBySlug(slug: string) {
  return prisma.city.findFirst({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      province: { select: { name: true, slug: true } },
      _count: {
        select: {
          properties: {
            where: {
              status: "PUBLISHED",
              latitude: { not: null },
              longitude: { not: null },
            },
          },
        },
      },
    },
  });
}

/** All provinces with their cities — for the city picker. */
export async function findProvincesWithCities() {
  return prisma.province.findMany({
    where: { cities: { some: {} } },
    select: {
      id: true,
      name: true,
      slug: true,
      isPopular: true,
      cities: {
        select: { id: true, name: true, slug: true, isPopular: true },
        orderBy: { name: "asc" },
      },
    },
    orderBy: [{ isPopular: "desc" }, { name: "asc" }],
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
