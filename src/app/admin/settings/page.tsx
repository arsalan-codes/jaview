import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { getSettings } from "@/services/admin.service";
import { Card } from "@/components/ui/card";
import { SettingsForm } from "@/components/admin/settings-form";

export const metadata: Metadata = {
  title: "تنظیمات سیستم",
};

/**
 * /admin/settings (spec §50).
 */
export default async function AdminSettingsPage() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return null;

  const settings = await getSettings(user);

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
          تنظیمات سیستم
        </h1>
        <p className="mt-1 text-sm text-muted">
          تنظیمات کلی پلتفرم
        </p>
      </div>

      <Card className="p-5 shadow-card">
        <SettingsForm settings={settings} />
      </Card>
    </div>
  );
}
