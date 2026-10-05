import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import {
  extendProperty,
  setPropertyStatus,
} from "@/services/property.service";
import { z } from "zod";

/**
 * /api/dashboard/properties/[slug]/status
 *   POST — change status (DRAFT/PENDING/SOLD/RENTED/ARCHIVED) or extend
 */

const statusBody = z.object({
  action: z.enum(["STATUS", "EXTEND"]),
  status: z
    .enum(["DRAFT", "PENDING", "SOLD", "RENTED", "ARCHIVED"])
    .optional(),
});

export const POST = apiHandler(
  async (request: Request, ctx: { params: Promise<{ slug: string }> }) => {
    const { slug } = await ctx.params;
    const user = await requireUser();
    const body = await parseBody(request, statusBody);

    if (body.action === "EXTEND") {
      const property = await extendProperty(user, slug);
      return jsonOk({ property });
    }

    const property = await setPropertyStatus(user, slug, body.status!);
    return jsonOk({ property });
  },
);
