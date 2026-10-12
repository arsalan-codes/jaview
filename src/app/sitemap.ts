import type { MetadataRoute } from "next";

import { getBaseUrl } from "@/config/site";
import { prisma } from "@/lib/prisma";

/**
 * Dynamic sitemap: static routes + all published listings.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getBaseUrl();

  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/properties",
    "/map",
    "/agents",
    "/about",
    "/contact",
    "/services",
    "/services/architecture",
    "/services/utm-surveying",
    "/services/aerial-photography",
    "/services/3d-design",
    "/rules",
    "/privacy",
    "/terms",
    "/login",
    "/register",
  ].map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "" ? "daily" : "weekly",
    priority: path === "" ? 1 : 0.6,
  }));

  try {
    const [properties, agents] = await Promise.all([
      prisma.property.findMany({
        where: { status: "PUBLISHED" },
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 5000,
      }),
      prisma.agentProfile.findMany({
        where: { user: { status: "ACTIVE" } },
        select: { id: true, updatedAt: true },
        take: 500,
      }),
    ]);

    const propertyRoutes: MetadataRoute.Sitemap = properties.map(
      (property) => ({
        url: `${baseUrl}/properties/${property.slug}`,
        lastModified: property.updatedAt,
        changeFrequency: "daily",
        priority: 0.8,
      }),
    );

    const agentRoutes: MetadataRoute.Sitemap = agents.map((agent) => ({
      url: `${baseUrl}/agents/${agent.id}`,
      lastModified: agent.updatedAt,
      changeFrequency: "weekly",
      priority: 0.5,
    }));

    return [...staticRoutes, ...propertyRoutes, ...agentRoutes];
  } catch {
    // DB unavailable at build time — static routes only.
    return staticRoutes;
  }
}
