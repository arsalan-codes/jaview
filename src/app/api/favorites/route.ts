import { apiHandler, jsonOk } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { addFavorite, listFavorites } from "@/services/favorite.service";
import { z } from "zod";

export const GET = apiHandler(async () => {
  const user = await requireUser();
  const favorites = await listFavorites(user);
  return jsonOk({ properties: favorites });
});

export const POST = apiHandler(async (request: Request) => {
  const user = await requireUser();
  await enforceRateLimit(`user:${user.id}:favorite-write`, 60, 60_000);
  const body = await request.json().catch(() => ({}));
  const parsed = z.object({ propertyId: z.string().min(1) }).safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: { code: "BAD_REQUEST", message: "propertyId الزامی است." } }, { status: 400 });
  }
  await addFavorite(user, parsed.data.propertyId);
  return jsonOk({ success: true });
});
