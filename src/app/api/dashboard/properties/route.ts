import { apiHandler, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { listUserProperties } from "@/services/property.service";

/**
 * /api/dashboard/properties
 *   GET  — current user's listings
 */

export const GET = apiHandler(async () => {
  const user = await requireUser();
  const properties = await listUserProperties(user);
  return jsonOk({ properties });
});
