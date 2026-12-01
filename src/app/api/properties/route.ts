import { apiHandler, jsonOk, parseBody, parseQuery } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { createProperty } from "@/services/property.service";
import { searchPublicProperties } from "@/services/property.service";
import { createPropertySchema, searchSchema } from "@/validations/property";

/**
 * GET /api/properties — public search (shareable via URL, spec §35)
 * POST /api/properties — create a new listing
 */

export const GET = apiHandler(async (request: Request) => {
  const filters = parseQuery(request, searchSchema);
  const result = await searchPublicProperties(filters);
  return jsonOk(result);
});

export const POST = apiHandler(async (request: Request) => {
  const user = await requireUser();
  await enforceRateLimit(`user:${user.id}:property-create`, 10, 60_000);
  const input = await parseBody(request, createPropertySchema);
  const property = await createProperty(user, input);
  return jsonOk({ property }, 201);
});
