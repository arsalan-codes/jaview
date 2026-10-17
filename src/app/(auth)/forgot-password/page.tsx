import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

// Auth pages are closed to search engines with `noindex` metadata —
// not robots.txt disallow, which would hide the directive itself.
export const metadata: Metadata = {
  title: "فراموشی رمز عبور",
  robots: { index: false, follow: true },
};

/**
 * /forgot-password.
 */
export default async function ForgotPasswordPage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  return (
    <AuthShell
      title="فراموشی رمز عبور"
      subtitle="ایمیل خود را وارد کنید تا لینک بازیابی برایتان ارسال شود"
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
