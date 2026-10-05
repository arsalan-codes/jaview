import "dotenv/config";

import { generateSeedImages } from "./generate-images";
import {
  buildSeedActivity,
  buildSeedCategories,
  buildSeedProperties,
  buildSeedUsers,
  DEMO_PASSWORD,
} from "./seed-generators";
import {
  amenities,
  cities,
  districts,
  neighborhoods,
  POPULAR_CITIES,
  POPULAR_PROVINCE_SLUGS,
  provinces,
} from "./seed-data";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { logger } from "@/lib/logger";

/**
 * Seed script — run with: npm run db:seed
 *
 * Produces the demo dataset (spec §45–§46):
 *   regions, amenities, categories,
 *   1 admin + 5 agents + 20 users,
 *   50 properties with images, amenities and features,
 *   activity log entries.
 */

async function cleanup() {
  await prisma.propertyImage.deleteMany();
  await prisma.propertyAmenity.deleteMany();
  await prisma.propertyFeature.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.propertyView.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.conversationParticipant.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.session.deleteMany();
  await prisma.agentProfile.deleteMany();
  await prisma.user.deleteMany();
  await prisma.property.deleteMany();
  await prisma.amenity.deleteMany();
  await prisma.category.deleteMany();
  await prisma.neighborhood.deleteMany();
  await prisma.district.deleteMany();
  await prisma.city.deleteMany();
  await prisma.province.deleteMany();
}

async function seedRegions() {
  logger.info("Seeding regions…");
  for (const province of provinces) {
    const isPopular = POPULAR_PROVINCE_SLUGS.includes(province.slug);
    await prisma.province.upsert({
      where: { slug: province.slug },
      update: { isPopular },
      create: { ...province, isPopular },
    });
  }
  for (const city of cities) {
    const province = await prisma.province.findUniqueOrThrow({
      where: { slug: city.provinceSlug },
    });
    const imageUrl = POPULAR_CITIES[city.slug] ?? null;
    await prisma.city.upsert({
      where: { provinceId_slug: { provinceId: province.id, slug: city.slug } },
      update: { isPopular: Boolean(imageUrl), imageUrl },
      create: {
        name: city.name,
        slug: city.slug,
        provinceId: province.id,
        isPopular: Boolean(imageUrl),
        imageUrl,
      },
    });
  }
  for (const district of districts) {
    const city = await prisma.city.findFirstOrThrow({
      where: { slug: district.citySlug },
    });
    await prisma.district.upsert({
      where: { cityId_slug: { cityId: city.id, slug: district.slug } },
      update: {},
      create: {
        name: district.name,
        slug: district.slug,
        cityId: city.id,
      },
    });
  }
  for (const neighborhood of neighborhoods) {
    const district = await prisma.district.findFirstOrThrow({
      where: { slug: neighborhood.districtSlug },
    });
    await prisma.neighborhood.upsert({
      where: {
        districtId_slug: { districtId: district.id, slug: neighborhood.slug },
      },
      update: {},
      create: {
        name: neighborhood.name,
        slug: neighborhood.slug,
        districtId: district.id,
      },
    });
  }
}

async function seedAmenities() {
  logger.info("Seeding amenities…");
  for (const amenity of amenities) {
    await prisma.amenity.upsert({
      where: { slug: amenity.slug },
      update: {},
      create: amenity,
    });
  }
}

async function seedCategories() {
  logger.info("Seeding categories…");
  for (const category of buildSeedCategories()) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: category,
    });
  }
}

async function seedUsers() {
  logger.info("Seeding users…");
  for (const input of buildSeedUsers()) {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
    const user = await prisma.user.upsert({
      where: { email: input.email },
      update: {},
      create: {
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash,
        role: input.role,
        status: "ACTIVE",
      },
    });

    if (input.role === "AGENT") {
      await prisma.agentProfile.upsert({
        where: { userId: user.id },
        update: {},
        create: {
          userId: user.id,
          officeName: input.officeName,
          bio: input.bio,
          rating: "4.8",
          reviewCount: 32,
          totalSales: 15,
          isVerified: true,
        },
      });
    }
  }
}

async function seedProperties() {
  logger.info("Generating seed images…");
  const images = await generateSeedImages(
    new URL("../public/uploads/seed", import.meta.url).pathname,
  );

  logger.info("Seeding properties…");
  const properties = await buildSeedProperties(images);
  for (const property of properties) {
    await prisma.property.create({ data: property });
  }
  logger.info(`Seeded ${properties.length} properties.`, {
    count: properties.length,
  });
}

async function seedActivity() {
  logger.info("Seeding activity log…");
  const users = await prisma.user.findMany({
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  const activities = await buildSeedActivity(users.map((u) => u.id));
  for (const activity of activities) {
    await prisma.activityLog.create({
      data: {
        action: activity.action,
        actorId: activity.userId,
        targetType: "USER",
        targetId: activity.userId,
        ip: activity.ip,
      },
    });
  }
}

async function main() {
  logger.info("Starting database seed…");
  await cleanup();
  await seedRegions();
  await seedAmenities();
  await seedCategories();
  await seedUsers();
  await seedProperties();
  await seedActivity();
  logger.info("✅ Seed finished successfully.");
}

main()
  .catch((error) => {
    logger.error("Seed failed", { message: error.message });
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
