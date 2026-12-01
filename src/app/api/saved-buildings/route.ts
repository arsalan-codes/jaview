import { apiHandler, jsonOk } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import {
  deleteSavedBuilding,
  listSavedBuildings,
  upsertSavedBuilding,
} from "@/services/saved-building.service";
import {
  deleteSavedBuildingSchema,
  savedBuildingSchema,
} from "@/validations/saved-building";

/**
 * /api/saved-buildings — per-user 3D map pins (spec: نشان‌کردن ملک).
 *
 *   GET    → list current user's pins
 *   POST   → upsert a pin (pinId is the idempotency key)
 *   DELETE → remove by ?pinId= (pinIds may contain "/", hence query)
 */

export const GET = apiHandler(async () => {
  const user = await requireUser();
  const pins = await listSavedBuildings(user);
  return jsonOk({ pins });
});

export const POST = apiHandler(async (request: Request) => {
  const user = await requireUser();
  await enforceRateLimit(`user:${user.id}:saved-building-write`, 40, 60_000);
  const body = await request.json().catch(() => null);
  const parsed = savedBuildingSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        error: {
          code: "BAD_REQUEST",
          message: "داده‌ی ملک نشان‌شده نامعتبر است.",
        },
      },
      { status: 400 },
    );
  }
  const pin = await upsertSavedBuilding(user, parsed.data);
  return jsonOk({ pin });
});

export const DELETE = apiHandler(async (request: Request) => {
  const user = await requireUser();
  await enforceRateLimit(`user:${user.id}:saved-building-write`, 40, 60_000);
  const url = new URL(request.url);
  const parsed = deleteSavedBuildingSchema.safeParse({
    pinId: url.searchParams.get("pinId") ?? "",
  });
  if (!parsed.success) {
    return Response.json(
      { error: { code: "BAD_REQUEST", message: "pinId الزامی است." } },
      { status: 400 },
    );
  }
  await deleteSavedBuilding(user, parsed.data.pinId);
  return jsonOk({ success: true });
});
