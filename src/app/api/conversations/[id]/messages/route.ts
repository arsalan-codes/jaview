import { z } from "zod";

import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { listMessages, sendMessage } from "@/services/message.service";

const sendSchema = z.object({
  body: z.string().trim().min(1, "متن پیام الزامی است.").max(2000),
});

/** GET /api/conversations/[id]/messages — thread (marks read). */
export const GET = apiHandler(
  async (_request: Request, ctx: { params: Promise<{ id: string }> }) => {
    const { id } = await ctx.params;
    const user = await requireUser();
    const messages = await listMessages(user, id);
    return jsonOk({ messages });
  },
);

/** POST /api/conversations/[id]/messages { body } — send. */
export const POST = apiHandler(
  async (request: Request, ctx: { params: Promise<{ id: string }> }) => {
    const { id } = await ctx.params;
    const user = await requireUser();
    const input = await parseBody(request, sendSchema);
    const message = await sendMessage(user, id, input.body);
    return jsonOk({ message }, 201);
  },
);
