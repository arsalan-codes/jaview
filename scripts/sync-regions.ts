/**
 * Sync the region tables (provinces + cities) with seed-data.ts —
 * run against production from a Vercel build step so the complete
 * province/city list reaches Neon WITHOUT a destructive re-seed:
 *
 *   buildCommand: "npx tsx scripts/sync-regions.ts && npm run build"
 *
 * Upserts by slug only; never touches listings, users or anything else.
 * Idempotent — repeated runs change nothing.
 */
import "dotenv/config";

import {
  POPULAR_CITIES,
  POPULAR_PROVINCE_SLUGS,
  cities,
  provinces,
} from "../prisma/seed-data";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

async function main() {
  const before = {
    provinces: await prisma.province.count(),
    cities: await prisma.city.count(),
  };

  const provinceIds = new Map<string, string>();
  for (const province of provinces) {
    const isPopular = POPULAR_PROVINCE_SLUGS.includes(province.slug);
    const row = await prisma.province.upsert({
      where: { slug: province.slug },
      update: { name: province.name, isPopular },
      create: { name: province.name, slug: province.slug, isPopular },
    });
    provinceIds.set(province.slug, row.id);
  }

  for (const city of cities) {
    const provinceId = provinceIds.get(city.provinceSlug);
    if (!provinceId) {
      throw new Error(`unknown province slug: ${city.provinceSlug}`);
    }
    const isPopular = Boolean(POPULAR_CITIES[city.slug]);
    await prisma.city.upsert({
      where: { provinceId_slug: { provinceId, slug: city.slug } },
      update: { name: city.name, isPopular },
      create: {
        name: city.name,
        slug: city.slug,
        isPopular,
        province: { connect: { id: provinceId } },
      },
    });
  }

  logger.info(
    `regions synced: ${provinces.length} provinces (was ${before.provinces}), ` +
      `${cities.length} cities (was ${before.cities})`,
  );
}

main()
  .catch((error) => {
    logger.error(`regions sync failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
