import { z } from "zod";

import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import {
  getOrCreateConversation,
  listMyConversations,
} from "@/services/message.service";

const createSchema = z.object({
  userId: z.string().min(1),
  propertyId: z.string().optional().nullable(),
});

/** GET /api/conversations — my conversations. */
export const GET = apiHandler(async () => {
  const user = await requireUser();
  const conversations = await listMyConversations(user);
  return jsonOk({ conversations });
});

/** POST /api/conversations { userId, propertyId? } — get-or-create. */
export const POST = apiHandler(async (request: Request) => {
  const user = await requireUser();
  await enforceRateLimit("conversation:" + user.id, 20, 60_000);
  const input = await parseBody(request, createSchema);
  const conversation = await getOrCreateConversation(
    user,
    input.userId,
    input.propertyId,
  );
  return jsonOk({ conversation }, 201);
});
