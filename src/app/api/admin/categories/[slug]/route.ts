import { apiHandler, jsonOk } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireRole } from "@/lib/auth";
import { deleteCategory } from "@/services/admin.service";

export const DELETE = apiHandler(
  async (_request: Request, ctx: { params: Promise<{ slug: string }> }) => {
    const user = await requireRole("ADMIN");
    await enforceRateLimit(`admin:${user.id}:category-delete`, 10, 60_000);
    const { slug } = await ctx.params;
    await deleteCategory(user, slug);
    return jsonOk({ success: true });
  },
);
