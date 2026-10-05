import { apiHandler, jsonOk, parseQuery } from "@/lib/api";
import {
  getCities,
  getDistricts,
  getNeighborhoods,
  getProvinces,
} from "@/services/region.service";
import { z } from "zod";

/**
 * Region tree endpoints.
 *   GET /api/regions/provinces
 *   GET /api/regions/cities?province=tehran
 *   GET /api/regions/districts?city=tehran
 *   GET /api/regions/neighborhoods?district=district-1
 */

const slugParam = z.object({
  province: z.string().max(80).optional(),
  city: z.string().max(80).optional(),
  district: z.string().max(80).optional(),
});

export const GET = apiHandler(
  async (request: Request, ctx: { params: Promise<{ kind: string }> }) => {
    const { kind } = await ctx.params;
    const query = parseQuery(request, slugParam);

    switch (kind) {
      case "provinces":
        return jsonOk({ items: await getProvinces() });
      case "cities":
        return jsonOk({ items: await getCities(query.province) });
      case "districts":
        if (!query.city) return jsonOk({ items: [] });
        return jsonOk({ items: await getDistricts(query.city) });
      case "neighborhoods":
        if (!query.district) return jsonOk({ items: [] });
        return jsonOk({ items: await getNeighborhoods(query.district) });
      default:
        return jsonOk({ items: [] });
    }
  },
);
