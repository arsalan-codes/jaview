import { apiHandler, jsonOk } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { deleteModelAsset, getModelAsset } from "@/services/model.service";

/**
 * /api/models/[id]
 *   GET    — owner/admin read (status, bounding box, checksum)
 *   DELETE — owner/admin delete (unlinks properties, cascades
 *            placements, removes the file)
 */
export const GET = apiHandler(
  async (_request: Request, ctx: { params: Promise<{ id: string }> }) => {
    const { id } = await ctx.params;
    const user = await requireUser();
    const model = await getModelAsset(user, id);
    return jsonOk({ model });
  },
);

export const DELETE = apiHandler(
  async (_request: Request, ctx: { params: Promise<{ id: string }> }) => {
    const { id } = await ctx.params;
    const user = await requireUser();
    await enforceRateLimit(`user:${user.id}:model-delete`, 10, 60_000);
    await deleteModelAsset(user, id);
    return jsonOk({ success: true });
  },
);
