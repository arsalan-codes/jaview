import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { destroySession, requireUser } from "@/lib/auth";
import { changePassword } from "@/services/auth.service";
import { changePasswordSchema } from "@/validations/auth";

export const POST = apiHandler(async (request: Request) => {
  const user = await requireUser();
  const input = await parseBody(request, changePasswordSchema);
  await changePassword(user.id, input);

  // changePassword() revokes every session of the account — this device
  // included. Drop the cookie as well: a JWT that no longer maps to a DB
  // session is exactly the mismatch that used to send /dashboard and
  // /login into a redirect loop.
  await destroySession();

  return jsonOk({ message: "رمز عبور با موفقیت تغییر کرد." });
});
