import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

// Auth pages are closed to search engines with `noindex` metadata —
// not robots.txt disallow, which would hide the directive itself.
export const metadata: Metadata = {
  title: "تغییر رمز عبور",
  robots: { index: false, follow: true },
};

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
