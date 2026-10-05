import { apiHandler, jsonOk, parseQuery } from "@/lib/api";
import { listAgents } from "@/services/agent.service";
import { z } from "zod";

export const GET = apiHandler(async (request: Request) => {
  const query = parseQuery(
    request,
    z.object({
      limit: z.coerce.number().int().min(1).max(100).default(24),
    }),
  );
  const agents = await listAgents(query.limit);
  return jsonOk({ agents });
});
