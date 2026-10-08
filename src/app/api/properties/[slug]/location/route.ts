import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { updatePropertyLocation } from "@/services/placement.service";
import { locationUpdateSchema } from "@/validations/placement";

/**
 * PUT /api/properties/[slug]/location
 * Owner/agent/admin sets the coordinates and the confirmation flag.
 *
 * Every number is checked server-side (finite + WGS84 bounds +
 * configurable service area) inside `locationUpdateSchema`.
 */
export const PUT = apiHandler(
  async (request: Request, ctx: { params: Promise<{ slug: string }> }) => {
    const { slug } = await ctx.params;
    const user = await requireUser();
    const input = await parseBody(request, locationUpdateSchema);
    const property = await updatePropertyLocation(user, slug, input);
    return jsonOk({ property });
  },
);
