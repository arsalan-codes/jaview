import { apiHandler, jsonOk, parseBody, rateLimitKey } from "@/lib/api";
import { destroySession } from "@/lib/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token";
import { resetPassword } from "@/services/auth.service";
import { resetPasswordSchema } from "@/validations/auth";
import { cookies } from "next/headers";

export const POST = apiHandler(async (request: Request) => {
  // Every request spends a token comparison, so all of them count.
  await enforceRateLimit(rateLimitKey("reset", request), 10, 60_000);
  const input = await parseBody(request, resetPasswordSchema);
  const userId = await resetPassword(input);

  // The reset revoked every session of that account. If the caller is
  // holding that account's cookie, clear it here — otherwise the browser
  // keeps presenting a JWT with no backing session.
  const store = await cookies();
  const jwt = store.get(SESSION_COOKIE)?.value;
  if (jwt) {
    const claims = await verifySessionToken(jwt);
    if (claims?.userId === userId) await destroySession();
  }

  return jsonOk({ message: "رمز عبور با موفقیت تغییر کرد." });
});
