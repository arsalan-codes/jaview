import { forbidden, notFound } from "@/lib/errors";
import type { AuthUser } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { toPropertyCard } from "@/lib/dto";
import { isDemoAccount } from "@/config/demo";

/**
 * Agent directory service.
 */

export async function listAgents(limit = 24) {
  const agents = await prisma.agentProfile.findMany({
    where: {
      isVerified: true,
      user: { status: "ACTIVE", role: "AGENT" },
    },
    include: {
      user: {
        select: { name: true, phone: true, avatarUrl: true, email: true },
      },
      _count: {
        select: {
          properties: { where: { status: "PUBLISHED" } },
        },
      },
    },
    orderBy: [{ isVerified: "desc" }, { rating: "desc" }],
    take: limit,
  });

  return agents.map((agent) => ({
    id: agent.id,
    userId: agent.userId,
    officeName: agent.officeName,
    officeAddress: agent.officeAddress,
    bio: agent.bio,
    licenseNumber: agent.licenseNumber,
    whatsapp: agent.whatsapp,
    website: agent.website,
    rating: Number(agent.rating),
    reviewCount: agent.reviewCount,
    totalSales: agent.totalSales,
    isVerified: agent.isVerified,
    name: agent.user.name,
    phone: agent.user.phone,
    avatar: agent.user.avatarUrl,
    listingCount: agent._count.properties,
    isDemo: isDemoAccount(agent.user.email),
  }));
}

export async function getAgentById(id: string) {
  const agent = await prisma.agentProfile.findFirst({
    where: {
      id,
      isVerified: true,
      user: { status: "ACTIVE", role: "AGENT" },
    },
    include: {
      user: {
        select: { name: true, phone: true, avatarUrl: true, bio: true, email: true },
      },
      _count: {
        select: {
          properties: { where: { status: "PUBLISHED" } },
        },
      },
    },
  });

  if (!agent) throw notFound();

  return {
    id: agent.id,
    userId: agent.userId,
    officeName: agent.officeName,
    officeAddress: agent.officeAddress,
    bio: agent.bio ?? agent.user.bio ?? null,
    licenseNumber: agent.licenseNumber,
    whatsapp: agent.whatsapp,
    website: agent.website,
    rating: Number(agent.rating),
    reviewCount: agent.reviewCount,
    totalSales: agent.totalSales,
    isVerified: agent.isVerified,
    name: agent.user.name,
    phone: agent.user.phone,
    avatar: agent.user.avatarUrl,
    listingCount: agent._count.properties,
    isDemo: isDemoAccount(agent.user.email),
  };
}

export async function getAgentProperties(agentId: string) {
  const rows = await prisma.property.findMany({
    where: { agentId, status: "PUBLISHED" },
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
    take: 24,
  });

  return rows.map(toPropertyCard);
}


export type AgentProfileInput = {
  officeName: string;
  officeAddress: string;
  licenseNumber: string;
  whatsapp: string;
  website: string;
  bio: string;
};

function requireAgent(user: AuthUser): void {
  if (user.role !== "AGENT" || !user.agentProfileId) {
    throw forbidden("فقط حساب مشاور املاک می‌تواند پروفایل مشاور را مدیریت کند.");
  }
}

export async function getOwnAgentProfile(user: AuthUser) {
  requireAgent(user);
  return prisma.agentProfile.findUnique({
    where: { userId: user.id },
    select: {
      id: true,
      officeName: true,
      officeAddress: true,
      licenseNumber: true,
      whatsapp: true,
      website: true,
      bio: true,
      isVerified: true,
    },
  });
}

export async function updateOwnAgentProfile(
  user: AuthUser,
  input: AgentProfileInput,
) {
  if (user.role !== "AGENT") {
    throw forbidden("فقط حساب مشاور املاک می‌تواند پروفایل مشاور را مدیریت کند.");
  }

  const current = await prisma.agentProfile.findUnique({
    where: { userId: user.id },
    select: { id: true, licenseNumber: true },
  });
  const clean = {
    officeName: input.officeName.trim() || null,
    officeAddress: input.officeAddress.trim() || null,
    licenseNumber: input.licenseNumber.trim() || null,
    whatsapp: input.whatsapp.trim() || null,
    website: input.website.trim() || null,
    bio: input.bio.trim() || null,
  };
  const licenseChanged =
    current !== null && current.licenseNumber !== clean.licenseNumber;

  return prisma.agentProfile.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      ...clean,
      isVerified: false,
    },
    update: {
      ...clean,
      ...(licenseChanged ? { isVerified: false } : {}),
    },
    select: {
      id: true,
      officeName: true,
      officeAddress: true,
      licenseNumber: true,
      whatsapp: true,
      website: true,
      bio: true,
      isVerified: true,
    },
  });
}
