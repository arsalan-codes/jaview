import { apiHandler, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { getPropertyForEdit } from "@/services/property.service";

/** GET /api/dashboard/properties/[slug] — edit form data. */
export const GET = apiHandler(
  async (_request: Request, ctx: { params: Promise<{ slug: string }> }) => {
    const { slug } = await ctx.params;
    const user = await requireUser();
    const property = await getPropertyForEdit(user, slug);
    return jsonOk({ property });
  },
);
