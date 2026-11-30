import { apiHandler, jsonOk, parseQuery } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

/**
 * Notification center API.
 *   GET  /api/notifications            — list (newest first)
 *   PATCH /api/notifications           — mark all as read
 */

export const GET = apiHandler(async (request: Request) => {
  const user = await requireUser();
  const query = parseQuery(
    request,
    z.object({
      limit: z.coerce.number().int().min(1).max(100).default(30),
      unreadOnly: z.string().optional(),
    }),
  );

  const where = {
    userId: user.id,
    ...(query.unreadOnly === "1" ? { readAt: null } : {}),
  };

  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: query.limit,
    }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);

  return jsonOk({
    notifications: items,
    unreadCount,
  });
});

export const PATCH = apiHandler(async () => {
  const user = await requireUser();
  await enforceRateLimit(`user:${user.id}:notifications-mark-read`, 20, 60_000);
  await prisma.notification.updateMany({
    where: { userId: user.id, readAt: null },
    data: { readAt: new Date() },
  });
  return jsonOk({ success: true });
});
