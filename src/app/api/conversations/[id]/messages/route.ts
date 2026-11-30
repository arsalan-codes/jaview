import { z } from "zod";

import { apiHandler, jsonOk, parseBody, parseQuery } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { listMessages, sendMessage } from "@/services/message.service";

const sendSchema = z.object({
  body: z.string().trim().min(1, "متن پیام الزامی است.").max(2000),
});

/** GET /api/conversations/[id]/messages — thread (marks read). */
export const GET = apiHandler(
  async (request: Request, ctx: { params: Promise<{ id: string }> }) => {
    const { id } = await ctx.params;
    const user = await requireUser();
    const query = parseQuery(
      request,
      z.object({
        limit: z.coerce.number().int().min(1).max(100).default(100),
        before: z.string().min(1).optional(),
        after: z.string().min(1).optional(),
      }).refine((value) => !(value.before && value.after), {
        message: "فقط یکی از نشانگرهای قبل یا بعد مجاز است.",
      }),
    );
    const page = await listMessages(user, id, {
      limit: query.limit,
      beforeId: query.before,
      afterId: query.after,
    });
    return jsonOk(page);
  },
);

/** POST /api/conversations/[id]/messages { body } — send. */
export const POST = apiHandler(
  async (request: Request, ctx: { params: Promise<{ id: string }> }) => {
    const { id } = await ctx.params;
    const user = await requireUser();
    await enforceRateLimit("message:" + user.id, 30, 60_000);
    const input = await parseBody(request, sendSchema);
    const message = await sendMessage(user, id, input.body);
    return jsonOk({ message }, 201);
  },
);
