import { apiHandler, jsonOk } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import {
  addFavorite,
  isFavorite,
  listFavorites,
  removeFavorite,
} from "@/services/favorite.service";
import { z } from "zod";

/**
 * Favorites API (spec §12, §34)
 *   GET /api/favorites            — list my favorites
 *   POST /api/favorites           — add
 *   DELETE /api/favorites/:id     — remove
 *   GET /api/favorites/check?id=  — check state
 */

export const GET = apiHandler(async (request: Request) => {
  const user = await requireUser();

  const url = new URL(request.url);
  const checkId = url.searchParams.get("id");
  if (checkId) {
    return jsonOk({ isFavorite: await isFavorite(user, checkId) });
  }

  const favorites = await listFavorites(user);
  return jsonOk({ properties: favorites });
});

export const POST = apiHandler(async (request: Request) => {
  const user = await requireUser();
  await enforceRateLimit(`user:${user.id}:favorite-write`, 60, 60_000);
  const body = await request.json().catch(() => ({}));
  const parsed = z.object({ propertyId: z.string().min(1) }).safeParse(body);
  if (!parsed.success) {
    return jsonOk(
      { error: "propertyId الزامی است." },
      400,
    );
  }
  await addFavorite(user, parsed.data.propertyId);
  return jsonOk({ success: true });
});

export const DELETE = apiHandler(
  async (_request: Request, ctx: { params: Promise<{ propertyId: string }> }) => {
    const { propertyId } = await ctx.params;
    const user = await requireUser();
    await enforceRateLimit(`user:${user.id}:favorite-write`, 60, 60_000);
    await removeFavorite(user, propertyId);
    return jsonOk({ success: true });
  },
);
