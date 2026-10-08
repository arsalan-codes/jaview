import { apiHandler, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { confirmPlacement } from "@/services/placement.service";

/**
 * POST /api/properties/[slug]/placement/confirm
 * Owner/agent/admin signs off the current placement.
 *
 * Requires a confirmed location, a `ready` file and an existing
 * placement — only then does the listing count as 3D-ready.
 */
export const POST = apiHandler(
  async (_request: Request, ctx: { params: Promise<{ slug: string }> }) => {
    const { slug } = await ctx.params;
    const user = await requireUser();
    const placement = await confirmPlacement(user, slug);
    return jsonOk({ placement });
  },
);
