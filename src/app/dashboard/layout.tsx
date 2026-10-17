import { redirect } from "next/navigation";

import { getSessionUser } from "@/lib/auth";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardMobileNav } from "@/components/dashboard/dashboard-mobile-nav";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";

/**
 * Dashboard shell — auth-guarded (spec §32, §33, §59).
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <div className="flex min-h-full flex-col bg-background">
      <DashboardHeader user={user} />
      {/* pb-24 clears the fixed mobile bottom nav (~57px + safe area);
          desktop restores the normal rhythm. */}
      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-6">
        {/* Sidebar — desktop (spec §33) */}
        <DashboardSidebar user={user} />

        {/* Content */}
        <main className="min-w-0 flex-1">{children}</main>
      </div>

      {/* Bottom navigation — mobile (spec §59), role-aware */}
      <DashboardMobileNav user={user} />
    </div>
  );
}
