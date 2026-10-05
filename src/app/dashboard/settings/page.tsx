import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { ChangePasswordForm } from "@/components/dashboard/change-password-form";

export const metadata: Metadata = {
  title: "تنظیمات",
};

/**
 * /dashboard/settings
 */
export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) return null;

  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
          تنظیمات
        </h1>
        <p className="mt-1 text-sm text-muted">
          امنیت حساب کاربری شما
        </p>
      </div>

      <Card className="p-5 shadow-card">
        <h2 className="mb-1 text-sm font-bold text-foreground">
          تغییر رمز عبور
        </h2>
        <p className="mb-4 text-[11px] text-muted">
          پس از تغییر، تمام جلس‌های فعال بسته می‌شود.
        </p>
        <ChangePasswordForm />
      </Card>
    </div>
  );
}
