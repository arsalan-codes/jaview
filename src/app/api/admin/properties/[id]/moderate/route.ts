import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireRole } from "@/lib/auth";
import { moderateProperty } from "@/services/admin.service";
import { z } from "zod";

export const POST = apiHandler(
  async (
    request: Request,
    ctx: { params: Promise<{ id: string }> },
  ) => {
    const user = await requireRole("ADMIN");
    await enforceRateLimit(`admin:${user.id}:property-moderation`, 60, 60_000);
    const { id } = await ctx.params;
    const body = await parseBody(
      request,
      z.object({
        action: z.enum(["APPROVE", "REJECT", "ARCHIVE", "PUBLISH", "DELETE"]),
        rejectReason: z.string().max(500).optional(),
      }),
    );
    const result = await moderateProperty(
      user,
      id,
      body.action,
      body.rejectReason,
    );
    return jsonOk({ result });
  },
);
