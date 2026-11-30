import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { forbidden, notFound } from "@/lib/errors";
import { canManageProperty } from "@/lib/rbac";
import {
  toModelPlacementDto,
  upsertPlacement,
} from "@/services/placement.service";
import { placementSchema } from "@/validations/placement";

/**
 * GET /api/properties/[slug]/placement
 * Owner/agent/admin read of the *current* placement — including an
 * unconfirmed one — so the editor knows the `version` it must send
 * back for optimistic concurrency.
 *
 * Returns `{ placement: null }` when the property has none yet.
 */
export const GET = apiHandler(
  async (_request: Request, ctx: { params: Promise<{ slug: string }> }) => {
    const { slug } = await ctx.params;
    const user = await requireUser();

    const property = await prisma.property.findUnique({
      where: { slug },
      select: {
        id: true,
        createdById: true,
        agent: { select: { userId: true } },
        placement: { include: { asset: true } },
      },
    });
    if (!property) throw notFound();
    if (!canManageProperty(user, property)) {
      throw forbidden("شما به این آگهی دسترسی ندارید.");
    }

    return jsonOk({
      placement: property.placement ? toModelPlacementDto(property.placement) : null,
    });
  },
);

/**
 * PUT /api/properties/[slug]/placement
 * Create or update where the model sits (anchor, unit, scale,
 * heading, front axis, elevation and east/north offsets).
 *
 * Carries the `version` the client read; a mismatch is a 409
 * instead of a silent overwrite of a concurrent edit.
 */
export const PUT = apiHandler(
  async (request: Request, ctx: { params: Promise<{ slug: string }> }) => {
    const { slug } = await ctx.params;
    const user = await requireUser();
    await enforceRateLimit(`user:${user.id}:placement-update`, 30, 60_000);
    const input = await parseBody(request, placementSchema);
    const placement = await upsertPlacement(user, slug, input);
    return jsonOk({ placement });
  },
);
