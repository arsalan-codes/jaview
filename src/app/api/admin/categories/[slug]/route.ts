import { apiHandler, jsonOk } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { deleteCategory } from "@/services/admin.service";

export const DELETE = apiHandler(
  async (_request: Request, ctx: { params: Promise<{ slug: string }> }) => {
    const user = await requireRole("ADMIN");
    const { slug } = await ctx.params;
    await deleteCategory(user, slug);
    return jsonOk({ success: true });
  },
);
