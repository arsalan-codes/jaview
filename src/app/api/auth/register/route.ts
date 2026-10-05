import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/api";
import { createSession } from "@/lib/auth";
import { register } from "@/services/auth.service";
import { registerSchema } from "@/validations/auth";

export const POST = apiHandler(async (request: Request) => {
  enforceRateLimit(`register:${getClientIp(request)}`, 5, 60_000);
  const input = await parseBody(request, registerSchema);
  const user = await register(input);

  await createSession(user.id, {
    userAgent: request.headers.get("user-agent"),
    ip: getClientIp(request),
  });

  return jsonOk({ user }, 201);
});
