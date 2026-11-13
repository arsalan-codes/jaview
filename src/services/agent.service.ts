import { notFound } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { toPropertyCard } from "@/lib/dto";
import { isDemoAccount } from "@/config/demo";

/**
 * Agent directory service.
 */

export async function listAgents(limit = 24) {
  const agents = await prisma.agentProfile.findMany({
    where: {
      user: { status: "ACTIVE" },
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
  const agent = await prisma.agentProfile.findUnique({
    where: { id },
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

/** Register/complete the agent profile for the current user. */
export async function upsertAgentProfile(
  userId: string,
  input: {
    officeName: string;
    officeAddress?: string;
    licenseNumber?: string;
    bio?: string;
    whatsapp?: string;
    website?: string;
  },
) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { id: true, role: true },
  });

  if (user.role === "USER") {
    await prisma.user.update({
      where: { id: userId },
      data: { role: "AGENT" },
    });
  }

  const profile = await prisma.agentProfile.upsert({
    where: { userId },
    update: input,
    create: { userId, ...input },
  });

  return profile;
}
