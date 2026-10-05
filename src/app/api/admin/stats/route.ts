import { apiHandler, jsonOk } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getAdminStats } from "@/services/stats.service";

export const GET = apiHandler(async () => {
  await requireRole("ADMIN");
  const stats = await getAdminStats();
  return jsonOk({ stats });
});
