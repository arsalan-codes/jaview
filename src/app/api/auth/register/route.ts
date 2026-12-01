import { apiHandler, getClientIp, jsonOk, parseBody, rateLimitKey } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createSession } from "@/lib/auth";
import { register } from "@/services/auth.service";
import { registerSchema } from "@/validations/auth";

/**
 * Registrations allowed per client inside the window.
 *
 * Unlike login, *every* request counts here: creating accounts is the
 * resource being metered, so successful sign-ups must consume the budget
 * too or mass registration would be unlimited. The window is five minutes
 * rather than one so that a household or office behind a single NAT address
 * is not locked out by a few people signing up in the same minute.
 */
const REGISTER_LIMIT = 10;
const REGISTER_WINDOW_MS = 5 * 60_000;

export const POST = apiHandler(async (request: Request) => {
  await enforceRateLimit(rateLimitKey("register", request), REGISTER_LIMIT, REGISTER_WINDOW_MS);

  const input = await parseBody(request, registerSchema);
  const user = await register(input);

  await createSession(user.id, {
    userAgent: request.headers.get("user-agent"),
    ip: getClientIp(request),
  });

  return jsonOk({ user }, 201);
});
