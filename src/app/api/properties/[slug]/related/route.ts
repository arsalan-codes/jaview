import { apiHandler, jsonOk } from "@/lib/api";
import { getPropertiesByAgent, getPropertyDetail } from "@/services/property.service";

export const GET = apiHandler(
  async (_request: Request, ctx: { params: Promise<{ slug: string }> }) => {
    const { slug } = await ctx.params;
    const property = await getPropertyDetail(slug);
    const related = property.agent
      ? await getPropertiesByAgent(property.agent.id)
      : [];
    return jsonOk({ property, related });
  },
);
