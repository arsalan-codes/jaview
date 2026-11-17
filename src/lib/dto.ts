import type { Prisma } from "@/generated/prisma/client";
import { isDemoAccount } from "@/config/demo";
import { toServingUrl } from "@/lib/file-url";
import { parseBoundary, type BoundaryPoint } from "@/lib/geo/boundary";

/**
 * DTO mapping — the only place that turns Prisma rows into
 * JSON-safe payloads.
 *
 * Prisma Decimal is serialized as a plain string (e.g. "12500000000")
 * so money survives JSON.stringify without BigInt issues.
 */

type Money = string;

export function toMoney(value: Prisma.Decimal | number | null | undefined): Money | null {
  if (value === null || value === undefined) return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return null;
  return String(Math.round(n));
}

export type PropertyCardDto = {
  id: string;
  slug: string;
  title: string;
  transactionType: string;
  propertyType: string;
  status: string;
  price: Money;
  rent: Money | null;
  deposit: Money | null;
  area: number;
  bedrooms: number;
  bathrooms: number;
  parking: number;
  yearBuilt: number | null;
  featured: boolean;
  viewCount: number;
  imageUrl: string | null;
  imageAlt: string | null;
  city: string | null;
  citySlug: string | null;
  district: string | null;
  districtSlug: string | null;
  agentName: string | null;
  agentOffice: string | null;
  agentAvatar: string | null;
  /** True when the listing belongs to the seeded demo dataset. */
  isDemo: boolean;
  createdAt: string;
  publishedAt: string | null;
};

const imageUrl = (
  images: Array<{ url: string }> | undefined,
): string | null => {
  const url = images?.[0]?.url;
  // Legacy rows may hold raw (private) bucket URLs — rewrite them to the
  // same-origin proxy so they render for visitors.
  return url ? toServingUrl(url) || null : null;
};

export function toPropertyCard(
  row: {
    id: string;
    slug: string;
    title: string;
    transactionType: string;
    propertyType: string;
    status: string;
    price: Prisma.Decimal;
    rent: Prisma.Decimal | null;
    deposit: Prisma.Decimal | null;
    area: number;
    bedrooms: number;
    bathrooms: number;
    parking: number;
    yearBuilt: number | null;
    featured: boolean;
    viewCount: number;
    images: Array<{ url: string; alt: string | null }>;
    city: { name: string; slug: string } | null;
    district: { name: string; slug: string } | null;
    agent:
      | {
          officeName: string | null;
          user: { name: string; avatarUrl: string | null; email: string };
        }
      | null;
    createdAt: Date;
    publishedAt: Date | null;
  },
): PropertyCardDto {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    transactionType: row.transactionType,
    propertyType: row.propertyType,
    status: row.status,
    price: toMoney(row.price)!,
    rent: toMoney(row.rent),
    deposit: toMoney(row.deposit),
    area: row.area,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    parking: row.parking,
    yearBuilt: row.yearBuilt,
    featured: row.featured,
    viewCount: row.viewCount,
    imageUrl: imageUrl(row.images),
    imageAlt: row.images?.[0]?.alt ?? null,
    city: row.city?.name ?? null,
    citySlug: row.city?.slug ?? null,
    district: row.district?.name ?? null,
    districtSlug: row.district?.slug ?? null,
    agentName: row.agent?.user.name ?? null,
    agentOffice: row.agent?.officeName ?? null,
    agentAvatar: row.agent?.user.avatarUrl ?? null,
    isDemo: isDemoAccount(row.agent?.user.email),
    createdAt: row.createdAt.toISOString(),
    publishedAt: row.publishedAt?.toISOString() ?? null,
  };
}

import type { PropertyDetailRow } from "@/repositories/property.repo";

export type PropertyDetailDto = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  transactionType: string;
  propertyType: string;
  status: string;
  featured: boolean;
  price: Money;
  rent: Money | null;
  deposit: Money | null;
  area: number;
  pricePerMeter: Money;
  bedrooms: number;
  bathrooms: number;
  parking: number;
  floor: number | null;
  totalFloors: number | null;
  yearBuilt: number | null;
  hasElevator: boolean;
  hasStorage: boolean;
  hasBalcony: boolean;
  hasPool: boolean;
  isFurnished: boolean;
  images: { url: string; alt: string | null }[];
  amenities: { name: string; slug: string }[];
  features: { key: string; value: string }[];
  province: string | null;
  provinceSlug: string | null;
  city: string | null;
  citySlug: string | null;
  district: string | null;
  districtSlug: string | null;
  neighborhood: string | null;
  neighborhoodSlug: string | null;
  latitude: number | null;
  longitude: number | null;
  /** Hand-drawn property footprint, or null when only a pin exists. */
  boundary: BoundaryPoint[] | null;
  address: string | null;
  agent: {
    id: string;
    userId: string;
    officeName: string | null;
    officeAddress: string | null;
    bio: string | null;
    rating: number;
    reviewCount: number;
    totalSales: number;
    isVerified: boolean;
    name: string;
    phone: string | null;
    avatar: string | null;
    listingCount: number;
  } | null;
  /** True when the listing belongs to the seeded demo dataset. */
  isDemo: boolean;
  viewCount: number;
  createdAt: string;
  publishedAt: string | null;
  expiresAt: string | null;
};

export function toPropertyDetail(
  row: PropertyDetailRow,
  listingCount = 0,
): PropertyDetailDto {
  const price = toMoney(row.price) ?? "0";
  const area = row.area || 1;
  // Per-meter price is only meaningful for sales — rent/mortgage rows
  // carry no sale price, and dividing their placeholder 0 would poison
  // specs and metadata with a bogus «۰ تومان».
  const pricePerMeter =
    row.transactionType === "SALE"
      ? String(Math.round(Number(price) / area))
      : "0";

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    transactionType: row.transactionType,
    propertyType: row.propertyType,
    status: row.status,
    featured: row.featured,
    price,
    rent: toMoney(row.rent),
    deposit: toMoney(row.deposit),
    area: row.area,
    pricePerMeter,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    parking: row.parking,
    floor: row.floor,
    totalFloors: row.totalFloors,
    yearBuilt: row.yearBuilt,
    hasElevator: row.hasElevator,
    hasStorage: row.hasStorage,
    hasBalcony: row.hasBalcony,
    hasPool: row.hasPool,
    isFurnished: row.isFurnished,
    images: row.images.map((image) => ({
      url: toServingUrl(image.url),
      alt: image.alt,
    })),
    amenities: row.amenities.map(({ amenity }) => ({
      name: amenity.name,
      slug: amenity.slug,
    })),
    features: row.features.map((f) => ({ key: f.key, value: f.value })),
    province: row.city?.province?.name ?? null,
    provinceSlug: row.city?.province?.slug ?? null,
    city: row.city?.name ?? null,
    citySlug: row.city?.slug ?? null,
    district: row.district?.name ?? null,
    districtSlug: row.district?.slug ?? null,
    neighborhood: row.neighborhood?.name ?? null,
    neighborhoodSlug: row.neighborhood?.slug ?? null,
    latitude: row.latitude,
    longitude: row.longitude,
    boundary: parseBoundary(row.boundary),
    address: row.address,
    agent: row.agent
      ? {
          id: row.agent.id,
          userId: row.agent.userId,
          officeName: row.agent.officeName,
          officeAddress: row.agent.officeAddress,
          bio: row.agent.bio,
          rating: Number(row.agent.rating),
          reviewCount: row.agent.reviewCount,
          totalSales: row.agent.totalSales,
          isVerified: row.agent.isVerified,
          name: row.agent.user.name,
          phone: row.agent.user.phone,
          avatar: row.agent.user.avatarUrl,
          listingCount,
        }
      : null,
    isDemo: isDemoAccount(row.agent?.user.email),
    viewCount: row.viewCount,
    createdAt: row.createdAt.toISOString(),
    publishedAt: row.publishedAt?.toISOString() ?? null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
  };
}
