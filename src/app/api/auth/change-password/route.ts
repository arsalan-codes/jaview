import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { changePassword } from "@/services/auth.service";
import { changePasswordSchema } from "@/validations/auth";

export const POST = apiHandler(async (request: Request) => {
  const user = await requireUser();
  const input = await parseBody(request, changePasswordSchema);
  await changePassword(user.id, input);
  return jsonOk({ message: "رمز عبور با موفقیت تغییر کرد." });
});
