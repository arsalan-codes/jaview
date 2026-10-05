import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requestPasswordReset } from "@/services/auth.service";
import { forgotPasswordSchema } from "@/validations/auth";

export const POST = apiHandler(async (request: Request) => {
  const ipHeader = request.headers.get("x-forwarded-for") ?? "local";
  enforceRateLimit(`forgot:${ipHeader.split(",")[0].trim()}`, 5, 60_000);
  const input = await parseBody(request, forgotPasswordSchema);
  await requestPasswordReset(input);

  // Always the same message — we never confirm whether an
  // account exists for this email.
  return jsonOk({
    message:
      "در صورت ثبت این ایمیل، لینک بازیابی رمز برای شما ارسال شد.",
  });
});
