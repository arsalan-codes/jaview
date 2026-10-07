import { prisma } from "@/lib/prisma";

/**
 * Dashboard statistics — admin + agent views (spec §17, §44, §64).
 */

/** Public homepage statistics (see src/components/marketing/stats-section). */
export type PublicStats = {
  /** PUBLISHED listings currently live. */
  properties: number;
  /** Cities covered by the region tree. */
  cities: number;
  /** Provinces covered. */
  provinces: number;
  /** Active agents with a public profile. */
  agents: number;
  /** Views across published listings. */
  views: number;
};

/**
 * Marketing statistics for the public site.
 *
 * Every figure rendered in the homepage stats band is computed from the
 * database — no hard-coded social proof ("no fake UI").
 */
export async function getPublicStats(): Promise<PublicStats> {
  const [properties, cities, provinces, agents, views] = await Promise.all([
    prisma.property.count({ where: { status: "PUBLISHED" } }),
    prisma.city.count(),
    prisma.province.count(),
    prisma.agentProfile.count({ where: { user: { status: "ACTIVE" } } }),
    prisma.property.aggregate({
      where: { status: "PUBLISHED" },
      _sum: { viewCount: true },
    }),
  ]);

  return {
    properties,
    cities,
    provinces,
    agents,
    views: views._sum.viewCount ?? 0,
  };
}

export async function getAdminStats() {
  const [
    totalUsers,
    totalAgents,
    totalProperties,
    publishedProperties,
    pendingProperties,
    totalViews,
    totalFavorites,
    totalMessages,
    usersPerDay,
    propertiesPerDay,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: "AGENT" } }),
    prisma.property.count(),
    prisma.property.count({ where: { status: "PUBLISHED" } }),
    prisma.property.count({ where: { status: "PENDING" } }),
    prisma.property.aggregate({
      _sum: { viewCount: true },
    }),
    prisma.favorite.count(),
    prisma.message.count(),
    dailySeries("user", "createdAt"),
    dailySeries("property", "createdAt"),
  ]);

  return {
    totalUsers,
    totalAgents,
    totalProperties,
    publishedProperties,
    pendingProperties,
    totalViews: totalViews._sum.viewCount ?? 0,
    totalFavorites,
    totalMessages,
    usersPerDay,
    propertiesPerDay,
  };
}

export async function getAgentStats(agentId: string) {
  const [
    totalListings,
    published,
    pending,
    sold,
    rented,
    draft,
    viewsAggregate,
    favorites,
    messages,
  ] = await Promise.all([
    prisma.property.count({ where: { agentId } }),
    prisma.property.count({ where: { agentId, status: "PUBLISHED" } }),
    prisma.property.count({ where: { agentId, status: "PENDING" } }),
    prisma.property.count({ where: { agentId, status: "SOLD" } }),
    prisma.property.count({ where: { agentId, status: "RENTED" } }),
    prisma.property.count({ where: { agentId, status: "DRAFT" } }),
    prisma.property.aggregate({
      where: { agentId },
      _sum: { viewCount: true },
    }),
    prisma.favorite.count({
      where: { property: { agentId } },
    }),
    prisma.message.count({
      where: { conversation: { property: { agentId } } },
    }),
  ]);

  return {
    totalListings,
    published,
    pending,
    sold,
    rented,
    draft,
    views: viewsAggregate._sum.viewCount ?? 0,
    favorites,
    messages,
  };
}

/** Last 14 days, per-day counts for charts. */
async function dailySeries(
  table: "user" | "property",
  column: "createdAt",
) {
  const rows = await (table === "user"
    ? prisma.user.groupBy({
        by: [column],
        _count: { id: true },
        orderBy: { [column]: "asc" },
      })
    : prisma.property.groupBy({
        by: [column],
        _count: { id: true },
        orderBy: { [column]: "asc" },
      }));

  return rows.map((row) => ({
    date: row[column].toISOString().slice(0, 10),
    count: row._count.id,
  }));
}

/** Views per property for the agent dashboard (top listings). */
export async function getTopAgentProperties(agentId: string, limit = 5) {
  return prisma.property.findMany({
    where: { agentId },
    select: {
      id: true,
      slug: true,
      title: true,
      viewCount: true,
      createdAt: true,
      status: true,
      _count: { select: { favorites: true } },
    },
    orderBy: { viewCount: "desc" },
    take: limit,
  });
}
