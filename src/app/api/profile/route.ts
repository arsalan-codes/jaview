import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { getProfile, updateProfile } from "@/services/auth.service";
import { profileSchema } from "@/validations/auth";

export const GET = apiHandler(async () => {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  return jsonOk({ user: profile });
});

export const PATCH = apiHandler(async (request: Request) => {
  const user = await requireUser();
  const input = await parseBody(request, profileSchema);
  const updated = await updateProfile(user.id, input);
  return jsonOk({ user: updated });
});
