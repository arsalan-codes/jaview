import { forbidden, notFound, validationError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { toPropertyCard } from "@/lib/dto";
import { AuthUser } from "@/lib/rbac";
import type { Role } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Admin domain service — every operation here requires ADMIN role,
 * enforced at the route layer and re-checked here (defense in depth).
 */

function requireAdmin(user: AuthUser) {
  if (user.role !== "ADMIN" || user.status !== "ACTIVE") {
    throw forbidden("فقط مدیر فعال سیستم به این بخش دسترسی دارد.");
  }
}

/**
 * Serialize changes to the active-admin roster. The transaction-scoped
 * PostgreSQL advisory lock prevents concurrent requests from demoting,
 * disabling or deleting the last administrators at the same time.
 */
async function lockActiveAdminRoster(tx: Prisma.TransactionClient): Promise<void> {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(1246645833, 42)`;
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export async function listUsersAdmin(
  user: AuthUser,
  input: {
    search?: string;
    role?: string;
    status?: string;
    page: number;
    limit: number;
  },
) {
  requireAdmin(user);

  const where: Record<string, unknown> = {};
  if (input.search) {
    where.OR = [
      { name: { contains: input.search, mode: "insensitive" } },
      { email: { contains: input.search, mode: "insensitive" } },
      { phone: { contains: input.search, mode: "insensitive" } },
    ];
  }
  if (input.role) where.role = input.role;
  if (input.status) where.status = input.status;

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        avatarUrl: true,
        createdAt: true,
        lastLoginAt: true,
        _count: {
          select: {
            properties: true,
          },
        },
        agentProfile: { select: { id: true, isVerified: true, licenseNumber: true, officeName: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (input.page - 1) * input.limit,
      take: input.limit,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items: items.map((row) => ({
      ...row,
      listingCount: row._count.properties,
      isAgent: Boolean(row.agentProfile),
      agentVerified: row.agentProfile?.isVerified ?? false,
      agentLicenseNumber: row.agentProfile?.licenseNumber ?? null,
      agentOfficeName: row.agentProfile?.officeName ?? null,
    })),
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.ceil(total / input.limit),
  };
}

export async function setAgentVerification(
  user: AuthUser,
  targetId: string,
  verified: boolean,
) {
  requireAdmin(user);
  const target = await prisma.user.findUniqueOrThrow({
    where: { id: targetId },
    select: {
      id: true,
      role: true,
      status: true,
      agentProfile: {
        select: { id: true, licenseNumber: true },
      },
    },
  });

  if (target.role !== "AGENT" || !target.agentProfile) {
    throw validationError("این کاربر پروفایل مشاور املاک ندارد.");
  }
  if (verified && target.status !== "ACTIVE") {
    throw validationError("فقط حساب فعال قابل تأیید است.");
  }
  if (verified && !target.agentProfile.licenseNumber?.trim()) {
    throw validationError("پیش از تأیید، شماره مجوز مشاور باید ثبت شده باشد.");
  }

  const profile = await prisma.agentProfile.update({
    where: { userId: targetId },
    data: { isVerified: verified },
    select: {
      id: true,
      isVerified: true,
      licenseNumber: true,
      officeName: true,
    },
  });

  await prisma.activityLog.create({
    data: {
      action: "VERIFY_AGENT",
      actorId: user.id,
      targetType: "USER",
      targetId,
      metadata: { isVerified: verified },
    },
  });

  logger.info("Agent verification changed", {
    targetId,
    verified,
    by: user.id,
  });
  return profile;
}

export async function changeUserRole(
  user: AuthUser,
  targetId: string,
  role: Role,
) {
  requireAdmin(user);
  if (targetId === user.id) throw validationError("نقش خودتان را نمی‌توانید تغییر دهید.");

  const updated = await prisma.$transaction(async (tx) => {
    await lockActiveAdminRoster(tx);
    const target = await tx.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { id: true, role: true, status: true },
    });

    if (target.role === "ADMIN" && target.status === "ACTIVE" && role !== "ADMIN") {
      const activeAdmins = await tx.user.count({
        where: { role: "ADMIN", status: "ACTIVE" },
      });
      if (activeAdmins <= 1) {
        throw validationError("آخرین مدیر فعال سیستم را نمی‌توانید عزل کنید.");
      }
    }

    const result = await tx.user.update({
      where: { id: targetId },
      data: {
        role,
        ...(role === "AGENT"
          ? { agentProfile: { upsert: { create: {}, update: {} } } }
          : {}),
      },
      select: {
        id: true, name: true, email: true, phone: true, role: true,
        status: true, avatarUrl: true, createdAt: true, lastLoginAt: true,
      },
    });

    await tx.activityLog.create({
      data: {
        action: "CHANGE_ROLE", actorId: user.id, targetType: "USER", targetId,
        metadata: { from: target.role, to: role },
      },
    });
    return result;
  });

  logger.info("User role changed", { targetId, role, by: user.id });
  return updated;
}

export async function setUserStatus(
  user: AuthUser,
  targetId: string,
  status: "ACTIVE" | "PENDING" | "DISABLED",
) {
  requireAdmin(user);
  if (targetId === user.id) throw validationError("وضعیت خودتان را نمی‌توانید تغییر دهید.");

  const updated = await prisma.$transaction(async (tx) => {
    await lockActiveAdminRoster(tx);
    const target = await tx.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { id: true, role: true, status: true },
    });

    if (target.role === "ADMIN" && target.status === "ACTIVE" && status !== "ACTIVE") {
      const activeAdmins = await tx.user.count({
        where: { role: "ADMIN", status: "ACTIVE" },
      });
      if (activeAdmins <= 1) {
        throw validationError("آخرین مدیر فعال سیستم را نمی‌توانید غیرفعال کنید.");
      }
    }

    const result = await tx.user.update({
      where: { id: targetId },
      data: {
        status,
        ...(status !== "ACTIVE" ? { sessions: { deleteMany: {} } } : {}),
      },
      select: {
        id: true, name: true, email: true, phone: true, role: true,
        status: true, avatarUrl: true, createdAt: true, lastLoginAt: true,
      },
    });

    await tx.activityLog.create({
      data: {
        action: status === "ACTIVE" ? "ENABLE_USER" : "DISABLE_USER",
        actorId: user.id, targetType: "USER", targetId,
      },
    });
    return result;
  });

  logger.info("User status changed", { targetId, status, by: user.id });
  return updated;
}

export async function deleteUser(user: AuthUser, targetId: string) {
  requireAdmin(user);
  if (targetId === user.id) throw validationError("خودتان را نمی‌توانید حذف کنید.");

  await prisma.$transaction(async (tx) => {
    await lockActiveAdminRoster(tx);
    const target = await tx.user.findUnique({
      where: { id: targetId },
      select: { id: true, role: true, status: true },
    });
    if (!target) throw notFound("کاربر پیدا نشد.");

    if (target.role === "ADMIN" && target.status === "ACTIVE") {
      const activeAdmins = await tx.user.count({
        where: { role: "ADMIN", status: "ACTIVE" },
      });
      if (activeAdmins <= 1) {
        throw validationError("آخرین مدیر فعال سیستم را نمی‌توانید حذف کنید.");
      }
    }

    await tx.user.delete({ where: { id: target.id } });
    await tx.activityLog.create({
      data: {
        action: "DELETE_USER", actorId: user.id, targetType: "USER", targetId,
      },
    });
  });

  logger.info("User deleted", { targetId, by: user.id });
}

// ---------------------------------------------------------------------------
// Properties moderation
// ---------------------------------------------------------------------------

export async function listPropertiesAdmin(
  user: AuthUser,
  input: {
    search?: string;
    status?: string;
    transactionType?: string;
    propertyType?: string;
    page: number;
    limit: number;
  },
) {
  requireAdmin(user);

  const where: Record<string, unknown> = {};
  if (input.search) {
    where.OR = [
      { title: { contains: input.search, mode: "insensitive" } },
      { slug: { contains: input.search, mode: "insensitive" } },
      { address: { contains: input.search, mode: "insensitive" } },
    ];
  }
  if (input.status) where.status = input.status;
  if (input.transactionType) where.transactionType = input.transactionType;
  if (input.propertyType) where.propertyType = input.propertyType;

  const [items, total] = await Promise.all([
    prisma.property.findMany({
      where,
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
        createdBy: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (input.page - 1) * input.limit,
      take: input.limit,
    }),
    prisma.property.count({ where }),
  ]);

  return {
    items: items.map((row) => ({
      ...toPropertyCard(row),
      status: row.status,
      createdBy: row.createdBy,
    })),
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.ceil(total / input.limit),
  };
}

export async function moderateProperty(
  user: AuthUser,
  propertyId: string,
  action: "APPROVE" | "REJECT" | "ARCHIVE" | "DELETE" | "PUBLISH",
  rejectReason?: string,
) {
  requireAdmin(user);

  const property = await prisma.property.findUniqueOrThrow({
    where: { id: propertyId },
    select: { id: true, slug: true, createdById: true },
  });

  if (action === "DELETE") {
    await prisma.property.delete({ where: { id: propertyId } });
    await logModeration(user, property, "DELETE_PROPERTY");
    logger.info("Property deleted by admin", { propertyId, by: user.id });
    return { success: true };
  }

  const status =
    action === "APPROVE" || action === "PUBLISH"
      ? "PUBLISHED"
      : action === "REJECT"
        ? "REJECTED"
        : "ARCHIVED";

  const updated = await prisma.property.update({
    where: { id: propertyId },
    data: {
      status,
      ...(status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
    },
  });

  if (action === "REJECT" && rejectReason) {
    await prisma.propertyFeature.create({
      data: {
        propertyId,
        key: "rejectReason",
        value: rejectReason.slice(0, 500),
      },
    });

    await prisma.notification.create({
      data: {
        userId: property.createdById,
        type: "PROPERTY_REJECTED",
        title: "آگهی شما رد شد",
        body: rejectReason.slice(0, 500),
        link: `/properties/${property.slug}`,
      },
    });
  }

  if (action === "APPROVE" || action === "PUBLISH") {
    await prisma.notification.create({
      data: {
        userId: property.createdById,
        type: "PROPERTY_APPROVED",
        title: "آگهی شما تأیید شد",
        body: "آگهی شما بررسی و منتشر شد.",
        link: `/properties/${property.slug}`,
      },
    });
  }

  const auditAction =
    action === "REJECT" ? "REJECT_PROPERTY"
      : action === "ARCHIVE" ? "ARCHIVE_PROPERTY"
        : action === "PUBLISH" ? "PUBLISH_PROPERTY"
          : "APPROVE_PROPERTY";
  await logModeration(user, property, auditAction);

  logger.info("Property moderated", { propertyId, action, by: user.id });
  return updated;
}

async function logModeration(
  user: AuthUser,
  property: { id: string; slug: string },
  action: string,
) {
  await prisma.activityLog.create({
    data: {
      // The activity enum is typed — cast for the generic moderation actions.
      action: action as Parameters<
        typeof prisma.activityLog.create
      >[0]["data"]["action"],
      actorId: user.id,
      targetType: "PROPERTY",
      targetId: property.id,
    },
  });
}

// ---------------------------------------------------------------------------
// Categories & regions management
// ---------------------------------------------------------------------------

export async function listCategoriesAdmin(user: AuthUser) {
  requireAdmin(user);
  return prisma.category.findMany({ orderBy: { sortOrder: "asc" } });
}

export async function upsertCategory(
  user: AuthUser,
  input: {
    slug: string;
    name: string;
    description?: string;
    icon?: string;
    href?: string;
    color?: string;
    sortOrder?: number;
    isActive?: boolean;
  },
) {
  requireAdmin(user);
  const category = await prisma.category.upsert({
    where: { slug: input.slug },
    update: { ...input, slug: input.slug },
    create: input,
  });
  logger.info("Category upserted", { slug: input.slug, by: user.id });
  return category;
}

export async function deleteCategory(user: AuthUser, slug: string) {
  requireAdmin(user);
  await prisma.category.delete({ where: { slug } });
  logger.info("Category deleted", { slug, by: user.id });
}

export async function listRegionsAdmin(user: AuthUser) {
  requireAdmin(user);
  const [provinces, cities, districts, neighborhoods] = await Promise.all([
    prisma.province.findMany({ orderBy: { name: "asc" } }),
    prisma.city.findMany({ orderBy: { name: "asc" } }),
    prisma.district.findMany({ orderBy: { name: "asc" } }),
    prisma.neighborhood.findMany({ orderBy: { name: "asc" } }),
  ]);
  return { provinces, cities, districts, neighborhoods };
}

// ---------------------------------------------------------------------------
// Activity log & settings
// ---------------------------------------------------------------------------

export async function listActivityLogs(
  user: AuthUser,
  input: { page: number; limit: number; action?: string },
) {
  requireAdmin(user);
  const where: Record<string, unknown> = {};
  if (input.action) where.action = input.action;

  const [items, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      include: { actor: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      skip: (input.page - 1) * input.limit,
      take: input.limit,
    }),
    prisma.activityLog.count({ where }),
  ]);

  return {
    items,
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.ceil(total / input.limit),
  };
}

export async function getSettings(user: AuthUser) {
  requireAdmin(user);
  const settings = await prisma.systemSetting.findMany();
  return Object.fromEntries(settings.map((s) => [s.key, s.value]));
}

export async function updateSettings(
  user: AuthUser,
  input: Record<string, string>,
) {
  requireAdmin(user);
  await prisma.$transaction(
    Object.entries(input).map(([key, value]) =>
      prisma.systemSetting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      }),
    ),
  );

  await prisma.activityLog.create({
    data: {
      action: "UPDATE_SETTINGS",
      actorId: user.id,
      targetType: "SYSTEM",
    },
  });

  logger.info("Settings updated", { by: user.id, keys: Object.keys(input) });
  return { success: true };
}
