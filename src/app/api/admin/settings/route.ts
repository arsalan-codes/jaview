import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { getSettings, updateSettings } from "@/services/admin.service";
import { z } from "zod";

export const GET = apiHandler(async () => {
  const user = await requireRole("ADMIN");
  const settings = await getSettings(user);
  return jsonOk({ settings });
});

export const PATCH = apiHandler(async (request: Request) => {
  const user = await requireRole("ADMIN");
  const body = await parseBody(
    request,
    z.record(z.string().max(120), z.string().max(5000)),
  );
  await updateSettings(user, body);
  return jsonOk({ success: true });
});
