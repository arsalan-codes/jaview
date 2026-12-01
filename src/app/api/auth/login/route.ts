import {
  apiHandler,
  getClientIp,
  jsonOk,
  parseBody,
  rateLimitKey,
} from "@/lib/api";
import { checkRateLimit, clearRateLimit, recordRateLimitFailure } from "@/lib/rate-limit";
import { createSession } from "@/lib/auth";
import { login } from "@/services/auth.service";
import { loginSchema } from "@/validations/auth";

/**
 * Failed logins allowed per client inside the window.
 *
 * Only *failures* are counted (see below), so this is a genuine brute-force
 * budget rather than a cap on how often people may sign in. Ten wrong
 * passwords in five minutes is already far more generous than any human
 * needs and far less than a guessing script does.
 */
const LOGIN_LIMIT = 10;
const LOGIN_WINDOW_MS = 5 * 60_000;

export const POST = apiHandler(async (request: Request) => {
  const key = rateLimitKey("login", request);

  // Reject an exhausted bucket *before* paying for a bcrypt comparison.
  await checkRateLimit(key, LOGIN_LIMIT, LOGIN_WINDOW_MS);

  const input = await parseBody(request, loginSchema);

  let user;
  try {
    user = await login(input);
  } catch (error) {
    // Only failures count. Counting every request — the previous behaviour —
    // meant successful sign-ins burned the budget, so a handful of ordinary
    // logins from one shared (NAT/office) address could lock every user
    // behind it out of the site.
    await recordRateLimitFailure(key, LOGIN_LIMIT, LOGIN_WINDOW_MS);
    throw error;
  }

  // A valid credential proves this client is who it claims to be.
  await clearRateLimit(key);

  await createSession(user.id, {
    userAgent: request.headers.get("user-agent"),
    ip: getClientIp(request),
  });

  return jsonOk({ user });
});
