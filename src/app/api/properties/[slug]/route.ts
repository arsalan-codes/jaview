import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import {
  deleteProperty,
  getPropertyDetail,
  updateProperty,
} from "@/services/property.service";
import { updatePropertySchema } from "@/validations/property";

/**
 * /api/properties/[slug]
 *   GET    — public detail
 *   PATCH  — owner/agent/admin update
 *   DELETE — owner/agent/admin delete
 */

export const GET = apiHandler(
  async (request: Request, ctx: { params: Promise<{ slug: string }> }) => {
    const { slug } = await ctx.params;
    // Track the view (best effort — never blocks the response).
    const url = new URL(request.url);
    if (url.searchParams.get("track") === "1") {
      const user = await requireUser().catch(() => null);
      await import("@/services/property.service").then((mod) =>
        mod.trackPropertyView(slug, {
          viewerId: user?.id ?? null,
          viewerIp: request.headers.get("x-forwarded-for") ?? null,
          userAgent: request.headers.get("user-agent"),
        }),
      );
    }

    const detail = await getPropertyDetail(slug);
    return jsonOk({ property: detail });
  },
);

export const PATCH = apiHandler(
  async (request: Request, ctx: { params: Promise<{ slug: string }> }) => {
    const { slug } = await ctx.params;
    const user = await requireUser();
    await enforceRateLimit(`user:${user.id}:property-update`, 20, 60_000);
    const input = await parseBody(request, updatePropertySchema);
    const property = await updateProperty(user, slug, input);
    return jsonOk({ property });
  },
);

export const DELETE = apiHandler(
  async (_request: Request, ctx: { params: Promise<{ slug: string }> }) => {
    const { slug } = await ctx.params;
    const user = await requireUser();
    await enforceRateLimit(`user:${user.id}:property-delete`, 10, 60_000);
    await deleteProperty(user, slug);
    return jsonOk({ success: true });
  },
);
