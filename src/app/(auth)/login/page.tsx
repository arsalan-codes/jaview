import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

// Auth pages are closed to search engines with `noindex` metadata —
// not robots.txt disallow, which would hide the directive itself.
export const metadata: Metadata = {
  title: "ورود به حساب",
  robots: { index: false, follow: true },
};

/**
 * /login — redirects authenticated users to the dashboard.
 */
export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  return (
    <AuthShell
      title="ورود به حساب"
      subtitle="برای دسترسی به آگهی‌ها و داشبورد وارد شوید"
    >
      <LoginForm />
    </AuthShell>
  );
}
