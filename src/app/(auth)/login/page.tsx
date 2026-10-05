import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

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
