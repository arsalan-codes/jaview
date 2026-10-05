import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

/**
 * /reset-password?token=...
 */
export default async function ResetPasswordPage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  return (
    <AuthShell
      title="تغییر رمز عبور"
      subtitle="رمز عبور جدید خود را وارد کنید"
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}
