import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireRole } from "@/lib/auth";
import { getOwnAgentProfile, updateOwnAgentProfile } from "@/services/agent.service";
import { agentProfileSchema } from "@/validations/agent";

export const GET = apiHandler(async () => {
  const user = await requireRole("AGENT");
  const agent = await getOwnAgentProfile(user);
  return jsonOk({ agent });
});

export const PATCH = apiHandler(async (request: Request) => {
  const user = await requireRole("AGENT");
  await enforceRateLimit(`user:${user.id}:agent-profile-update`, 10, 60_000);
  const input = await parseBody(request, agentProfileSchema);
  const agent = await updateOwnAgentProfile(user, input);
  return jsonOk({ agent });
});
