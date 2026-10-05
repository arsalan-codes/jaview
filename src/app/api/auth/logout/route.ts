import { apiHandler, jsonOk } from "@/lib/api";
import { destroySession } from "@/lib/auth";

export const POST = apiHandler(async () => {
  await destroySession();
  return jsonOk({ success: true });
});
