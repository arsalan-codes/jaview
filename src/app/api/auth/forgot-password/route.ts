import { apiHandler, jsonOk, parseBody, rateLimitKey } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requestPasswordReset } from "@/services/auth.service";
import { forgotPasswordSchema } from "@/validations/auth";

export const POST = apiHandler(async (request: Request) => {
  // Every request may trigger an email, so all of them count.
  await enforceRateLimit(rateLimitKey("forgot", request), 5, 60_000);
  const input = await parseBody(request, forgotPasswordSchema);
  const result = await requestPasswordReset(input);

  // Always the same message — we never confirm whether an
  // account exists for this email. In development we also
  // expose the reset URL since no SMTP server is configured.
  return jsonOk({
    message:
      "در صورت ثبت این ایمیل، لینک بازیابی رمز برای شما ارسال شد.",
    ...(process.env.NODE_ENV !== "production" && result
      ? { resetUrl: result.resetUrl }
      : {}),
  });
});
