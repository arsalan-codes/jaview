import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { ProfileForm } from "@/components/dashboard/profile-form";
import { SessionProvider } from "@/hooks/use-session";

export const metadata: Metadata = {
  title: "ویرایش پروفایل",
};

/**
 * /dashboard/profile (spec §34).
 */
export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) return null;

  return (
    <SessionProvider>
      <div className="max-w-2xl space-y-4">
        <div>
          <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
            ویرایش پروفایل
          </h1>
          <p className="mt-1 text-sm text-muted">
            اطلاعات عمومی حساب کاربری شما
          </p>
        </div>

        <Card className="p-5 shadow-card">
          <ProfileForm
            initial={{
              name: user.name,
              phone: user.phone,
              bio: null,
            }}
          />
        </Card>
      </div>
    </SessionProvider>
  );
}
