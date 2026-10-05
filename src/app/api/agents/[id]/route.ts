import { apiHandler, jsonOk } from "@/lib/api";
import { getAgentById } from "@/services/agent.service";
import { getAgentProperties } from "@/services/agent.service";

export const GET = apiHandler(
  async (_request: Request, ctx: { params: Promise<{ id: string }> }) => {
    const { id } = await ctx.params;
    const agent = await getAgentById(id);
    const properties = await getAgentProperties(id);
    return jsonOk({ agent, properties });
  },
);
