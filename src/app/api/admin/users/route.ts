import { apiHandler, jsonOk, parseQuery } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { listUsersAdmin } from "@/services/admin.service";
import { z } from "zod";

export const GET = apiHandler(async (request: Request) => {
  const user = await requireRole("ADMIN");
  const query = parseQuery(
    request,
    z.object({
      search: z.string().max(120).optional(),
      role: z.enum(["ADMIN", "AGENT", "USER"]).optional(),
      status: z.enum(["ACTIVE", "PENDING", "DISABLED"]).optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }),
  );
  const result = await listUsersAdmin(user, query);
  return jsonOk(result);
});
