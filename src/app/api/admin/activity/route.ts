import { apiHandler, jsonOk, parseQuery } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { listActivityLogs } from "@/services/admin.service";
import { z } from "zod";

export const GET = apiHandler(async (request: Request) => {
  const user = await requireRole("ADMIN");
  const query = parseQuery(
    request,
    z.object({
      action: z.string().max(60).optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(30),
    }),
  );
  const logs = await listActivityLogs(user, query);
  return jsonOk(logs);
});
