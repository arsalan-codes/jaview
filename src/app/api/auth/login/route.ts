import { getClientIp, apiHandler, jsonOk, parseBody } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createSession } from "@/lib/auth";
import { login } from "@/services/auth.service";
import { loginSchema } from "@/validations/auth";

export const POST = apiHandler(async (request: Request) => {
  enforceRateLimit(`login:${getClientIp(request)}`, 10, 60_000);
  const input = await parseBody(request, loginSchema);
  const user = await login(input);

  await createSession(user.id, {
    userAgent: request.headers.get("user-agent"),
    ip: getClientIp(request),
  });

  return jsonOk({ user });
});
