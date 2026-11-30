import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireRole } from "@/lib/auth";
import {
  changeUserRole,
  deleteUser,
  setUserStatus,
  setAgentVerification,
} from "@/services/admin.service";
import { z } from "zod";
import { ROLE_VALUES } from "@/config/catalog";

export const POST = apiHandler(
  async (
    request: Request,
    ctx: { params: Promise<{ id: string }> },
  ) => {
    const user = await requireRole("ADMIN");
    await enforceRateLimit(`admin:${user.id}:user-write`, 30, 60_000);
    const { id } = await ctx.params;
    const body = await parseBody(
      request,
      z.object({
        action: z.enum(["role", "status", "agentVerification"]),
        verified: z.boolean().optional(),
        role: z.enum(ROLE_VALUES).optional(),
        status: z.enum(["ACTIVE", "PENDING", "DISABLED"]).optional(),
      }),
    );

    if (body.action === "role" && body.role) {
      const updated = await changeUserRole(user, id, body.role);
      return jsonOk({ user: updated });
    }
    if (body.action === "status" && body.status) {
      const updated = await setUserStatus(user, id, body.status);
      return jsonOk({ user: updated });
    }
    if (body.action === "agentVerification" && body.verified !== undefined) {
      const agent = await setAgentVerification(user, id, body.verified);
      return jsonOk({ agent });
    }
    return Response.json({ error: { code: "BAD_REQUEST", message: "عملیات نامعتبر است." } }, { status: 400 });
  },
);

export const DELETE = apiHandler(
  async (_request: Request, ctx: { params: Promise<{ id: string }> }) => {
    const user = await requireRole("ADMIN");
    await enforceRateLimit(`admin:${user.id}:user-delete`, 10, 60_000);
    const { id } = await ctx.params;
    await deleteUser(user, id);
    return jsonOk({ success: true });
  },
);
