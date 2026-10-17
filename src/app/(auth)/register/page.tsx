import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

// Auth pages are closed to search engines with `noindex` metadata —
// not robots.txt disallow, which would hide the directive itself.
export const metadata: Metadata = {
  title: "ثبت‌نام",
  robots: { index: false, follow: true },
};

/**
 * /register.
 */
export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  return (
    <AuthShell
      title="ثبت‌نام"
      subtitle="یک حساب کاربری بسازید و آگهی خود را ثبت کنید"
    >
      <RegisterForm />
    </AuthShell>
  );
}
