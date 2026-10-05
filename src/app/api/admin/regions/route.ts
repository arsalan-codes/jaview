import { apiHandler, jsonOk, parseQuery } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { listRegionsAdmin } from "@/services/admin.service";
import { z } from "zod";

export const GET = apiHandler(async (request: Request) => {
  const user = await requireRole("ADMIN");
  parseQuery(request, z.object({ unused: z.string().optional() }));
  const regions = await listRegionsAdmin(user);
  return jsonOk(regions);
});
