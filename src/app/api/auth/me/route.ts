import { apiHandler, jsonOk } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { getProfile } from "@/services/auth.service";

export const GET = apiHandler(async () => {
  const session = await getSessionUser();
  if (!session) return jsonOk({ user: null });

  const user = await getProfile(session.id);
  return jsonOk({ user });
});
