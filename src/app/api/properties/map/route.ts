import { z } from "zod";

import { apiHandler, jsonOk, parseQuery } from "@/lib/api";
import { searchSchema } from "@/validations/property";
import { listMapMarkers } from "@/services/map.service";

const querySchema = searchSchema.extend({
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

/**
 * GET /api/properties/map — lightweight coordinates for
 * the satellite map. Applies the same filters as the
 * listing search (spec §35).
 */
export const GET = apiHandler(async (request: Request) => {
  const { limit, ...filters } = parseQuery(request, querySchema);
  const markers = await listMapMarkers(filters as never, limit);
  return jsonOk({ markers });
});
