import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { resetPassword } from "@/services/auth.service";
import { resetPasswordSchema } from "@/validations/auth";

export const POST = apiHandler(async (request: Request) => {
  const ipHeader = request.headers.get("x-forwarded-for") ?? "local";
  enforceRateLimit(`reset:${ipHeader.split(",")[0].trim()}`, 10, 60_000);
  const input = await parseBody(request, resetPasswordSchema);
  await resetPassword(input);
  return jsonOk({ message: "رمز عبور با موفقیت تغییر کرد." });
});
